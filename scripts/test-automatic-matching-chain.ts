import { standardTasks } from '../src/lib/marketplace/assignment-scope'
import { syntheticSafetyScope } from './fixtures/launch-scope-policy'
import type { PrismaClient } from '../src/generated/prisma/client'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { Client } from 'pg'

import { configureSyntheticRoles } from './fixtures/database-role-policy'

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === 'next/headers') return { url: 'data:text/javascript,export async function headers(){return new Headers()}', shortCircuit: true }
  if (specifier === 'server-only') return { url: 'data:text/javascript,export default {}', shortCircuit: true }
  return nextResolve(specifier, context)
} })

// This suite never loads .env: require an explicit local database connection.
const source = new URL(process.env.DATABASE_URL ?? '')
if (!['localhost', '127.0.0.1', '::1'].includes(source.hostname)) throw new Error('LOCAL_DATABASE_REQUIRED')
if (!['postgres:', 'postgresql:'].includes(source.protocol) || [...source.searchParams.keys()].some(key => key !== 'schema') || (source.searchParams.has('schema') && source.searchParams.get('schema') !== 'public')) throw new Error('LOCAL_DATABASE_WITHOUT_OVERRIDES_REQUIRED')
assert.ok(!process.env.RESEND_API_KEY && !process.env.MOLLIE_API_KEY && !process.env.JORTT_CLIENT_SECRET)
globalThis.fetch = async () => { throw new Error('EXTERNAL_TRANSPORT_DISABLED_IN_WP16') }
const databaseName = `workmatchr_notifications_test_${process.pid}_${Date.now()}`
const roleSuffix = `${process.pid}_${Date.now()}`
const runtimeRole = `wp17_runtime_${roleSuffix}`
const diagnosticRole = `wp17_diagnostic_${roleSuffix}`
const createdRoles: string[] = []
const adminUrl = new URL(source); adminUrl.pathname = '/postgres'; adminUrl.search = ''
const testUrl = new URL(source); testUrl.pathname = `/${databaseName}`
const admin = new Client({ connectionString: adminUrl.href })
await admin.connect()
let db: PrismaClient | undefined
try {
  await admin.query(`CREATE DATABASE "${databaseName}"`)
  process.env.DATABASE_URL = testUrl.href
  process.env.BETTER_AUTH_URL = 'http://127.0.0.1:3011'
  for (const script of ['db:deploy', 'db:seed']) {
    const result = spawnSync(process.execPath, [process.env.npm_execpath!, 'run', script], { cwd: process.cwd(), env: process.env, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(`${script}: ${result.stdout} ${result.stderr}`)
  }
  // Schema/seed owner is separate from the role used by the actual service chain.
  for (const role of [runtimeRole, diagnosticRole]) {
    await admin.query(`CREATE ROLE "${role}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`)
    createdRoles.push(role)
  }
  const provisioning = new Client({ connectionString: testUrl.href })
  try {
    await provisioning.connect()
    await configureSyntheticRoles(provisioning, runtimeRole, diagnosticRole)
  } finally { await provisioning.end() }
  testUrl.searchParams.set('options', `-c role=${runtimeRole}`)
  process.env.DATABASE_URL = testUrl.href
  const { getPrisma } = await import('../src/lib/prisma')
  const { acceptProviderInvitation } = await import('../src/lib/marketplace/participation-service')
  const { deliverAssignmentEmails } = await import('../src/lib/marketplace/assignment-email-worker')
  db = getPrisma()
  const effectiveRole = await db.$queryRaw<Array<{ role: string }>>`SELECT current_user::text AS role`
  assert.equal(effectiveRole[0].role, runtimeRole)
  const clientOrg = await db.organization.create({ data: { name: 'TEST Notification Client', organizationType: 'CLIENT', status: 'ACTIVE' } })
  const providerOrg = await db.organization.create({ data: { name: 'TEST Notification Provider', organizationType: 'PROVIDER', status: 'ACTIVE' } })
  // Actual registration and verification; no real breach check or email transport.
  const blockedFetch=globalThis.fetch
  globalThis.fetch=async input=>{const url=String(input instanceof Request?input.url:input);assert.ok(url.startsWith('https://api.pwnedpasswords.com/range/'));return new Response('00000000000000000000000000000000000:0')}
  const {auth}=await import('../src/lib/auth')
  let verifyUrl=''
  auth.options.emailVerification!.sendVerificationEmail=async({url})=>{verifyUrl=url}
  const email=randomUUID()+'@example.invalid',password='Synthetic chain password only! 672983'
  const response=await auth.handler(new Request('http://127.0.0.1:3011/api/auth/sign-up/email',{method:'POST',headers:{origin:'http://127.0.0.1:3011','content-type':'application/json'},body:JSON.stringify({name:'Synthetische opdrachtgever',email,password,passwordConfirmation:password,acceptedTerms:true,accountType:'CLIENT'})}))
  assert.equal(response.status,200,'real client registration')
  assert.ok(verifyUrl.startsWith('http://127.0.0.1:3011/api/auth/verify-email?'))
  const verified=await auth.handler(new Request(verifyUrl));assert.ok([200,302].includes(verified.status));verifyUrl=''
  globalThis.fetch=blockedFetch
  const client=await db.user.findUniqueOrThrow({where:{email}})
  assert.equal(client.emailVerified,true)
  await db.organizationMembership.create({data:{organizationId:clientOrg.id,userId:client.id,status:'ACTIVE',role:'OWNER'}})

  const user = await db.user.create({ data: { email: `${randomUUID()}@example.invalid`, status: 'ACTIVE', accountType: 'PROFESSIONAL', emailVerified: true, memberships: { create: { organizationId: providerOrg.id, status: 'ACTIVE', role: 'OWNER' } } } })
  const profile = await db.providerProfile.create({ data: { organizationId: providerOrg.id, lifecycleStatus: 'QUALIFIED', readinessStatus: 'READY', platformQualificationStatus: 'QUALIFIED', selectabilityStatus: 'SELECTABLE' } })
  const policy=await syntheticSafetyScope(db)
  const profileVersion = await (await import('./fixtures/reviewed-marketplace-provider')).prepareReviewedSupplier(db, profile.id, providerOrg.id,policy)
    const readiness = await db.providerReadinessAssessment.create({ data: { providerProfileId: profile.id, status: 'READY', reasonCodes: [], sourceVersion: profileVersion, checksum: 'a'.repeat(64) } })
  const selectability = await db.providerSelectabilityAssessment.create({ data: { providerProfileId: profile.id, readinessAssessmentId: readiness.id, status: 'SELECTABLE', reasonCodes: [], sourceVersion: profileVersion, checksum: 'b'.repeat(64) } })
  await db.trustedProviderProjection.create({ data: { providerProfileId: profile.id, readinessAssessmentId: readiness.id, selectabilityAssessmentId: selectability.id, schemaVersion: 2, canonicalizationVersion: 'WORKMATCHR-CJ-1', sourceVersion: profileVersion, payload: { capabilities: [{ serviceCode: 'SAFETY_ADVICE', specialismCode: 'hogere-veiligheidskundige', deliveryModes: ['ON_SITE', 'REMOTE'] }], sectors: [], workAreas: [{ regionCode: 'NATIONWIDE' }] }, sha256: 'c'.repeat(64), validFrom: new Date(Date.now() - 60_000), validUntil: new Date(Date.now() + 7 * 86_400_000) } })
  const ruleData = { participationPriceCredits: 25, minimumParticipationPrice: 5, expertiseAdjustments: { 'hogere-veiligheidskundige': 2 }, changeReason: 'Isolated acceptance pricing', status: 'PUBLISHED' as const, createdByUserId: client.id }
  await db.marketplaceRuleSet.create({ data: { ...ruleData, version: 'test.notifications.1', validFrom: new Date(Date.now() - 60_000) } })

  const { publishSimpleAdviceRequest } = await import('../src/lib/requests/simple-advice-service')
  const { processAutomaticMatching, revokeAutomaticMatching } = await import('../src/lib/marketplace/automatic-matching')
  const { reviewScope } = await import('../src/lib/marketplace/assignment-scope-workflow')
  const viewer = { userId: client.id, organizationId: clientOrg.id, organizationRole: 'OWNER' as const }
  const basic = { routeChoice: 'KNOWS_EXPERTISE', requestedExpertise: 'HVK', additionalExpertises: [], requestTitle: standardTasks.SAFETY_ADVICE.title, requestDescription: standardTasks.SAFETY_ADVICE.task, desiredOutcome: 'ADVICE', workLocationMode: 'REMOTE', desiredStartMode: 'WITHIN_ONE_MONTH', automaticMatching: {service:'SAFETY_ADVICE',consentVersion:1} }
  const otherService=await db.providerTaxonomyTerm.findFirstOrThrow({where:{code:'EMERGENCY_RESPONSE',version:{status:'PUBLISHED',taxonomy:{kind:'SERVICE'}}}})
  const specialistOrg=await db.organization.create({data:{name:'Synthetische specialismenroute',organizationType:'PROVIDER',status:'ACTIVE'}})
  const specialistUser=await db.user.create({data:{email:randomUUID()+'@example.invalid',status:'ACTIVE',emailVerified:true,accountType:'PROFESSIONAL',memberships:{create:{organizationId:specialistOrg.id,status:'ACTIVE',role:'OWNER'}}}})
  const specialistProfile=await db.providerProfile.create({data:{organizationId:specialistOrg.id}})
  await (await import('./fixtures/reviewed-marketplace-provider')).prepareReviewedSupplier(db,specialistProfile.id,specialistOrg.id,{...policy,serviceTermId:otherService.id})
  const {refreshOrganizationAdmission}=await import('../src/lib/providers/organization-admission-projection')
  await db.$transaction(tx=>refreshOrganizationAdmission(tx,specialistProfile.id,specialistUser.id),{isolationLevel:'Serializable'})
  const unsuitableOrg=await db.organization.create({data:{name:'Synthetische ongeschikte organisatie',organizationType:'PROVIDER',status:'ACTIVE',providerProfile:{create:{}}}})
  const dossierId = randomUUID()
  const published = await publishSimpleAdviceRequest(viewer, dossierId, basic)
  assert.equal((await publishSimpleAdviceRequest(viewer,dossierId,basic)).id,published.id)
  const handoff = await db.requestAssignmentHandoff.findUniqueOrThrow({where:{requestId:published.id}})
  assert.equal(await db.marketplaceAuditEvent.count({where:{action:'AUTOMATIC_MATCHING_AUTHORIZED',entityId:handoff.assignmentId}}),1)
  await processAutomaticMatching()
  const attempts = await db.marketplaceAuditEvent.findMany({where:{action:'AUTOMATIC_MATCHING_ATTEMPTED'},select:{nextState:true,metadata:true}})
  console.log('AUTOMATIC_ATTEMPTS',JSON.stringify(attempts))
  const matched = await db.marketplaceMatchRun.findFirstOrThrow({where:{assignmentId:handoff.assignmentId},include:{invitations:true}})
  assert.equal(matched.invitations.length,2)
  assert.equal(matched.invitations.filter(i=>i.providerOrganizationId===providerOrg.id).length,1)
  assert.equal(matched.invitations.filter(i=>i.providerOrganizationId===specialistOrg.id).length,1)
  assert.equal(matched.invitations.filter(i=>i.providerOrganizationId===unsuitableOrg.id).length,0)
  await processAutomaticMatching()
  assert.equal(await db.providerInvitation.count({where:{assignmentId:handoff.assignmentId}}),2)
  const invitation = matched.invitations.find(i=>i.providerOrganizationId===providerOrg.id)!
  let deliveries=0
  await deliverAssignmentEmails({send:async()=>{deliveries++;return {accepted:true,status:'ACCEPTED',transport:'RESEND',messageId:randomUUID()}}})
  assert.equal(deliveries,2)
  const { grantMarketplaceCredits } = await import('../src/lib/marketplace/credit-service')
  const platform=await db.organization.findUniqueOrThrow({where:{systemKey:'WORKMATCHR_PLATFORM'}})
  const reviewer=await db.user.create({data:{email:randomUUID()+'@example.invalid',status:'ACTIVE',platformRole:'ADMIN',memberships:{create:{organizationId:platform.id,status:'ACTIVE',role:'ADMIN'}}}})
  await grantMarketplaceCredits({actorUserId:reviewer.id,providerOrganizationId:providerOrg.id,amount:100,reason:'Synthetische ketentest beginsaldo.',idempotencyKey:randomUUID()})
  const input={actorUserId:user.id,providerOrganizationId:providerOrg.id,invitationId:invitation.id,idempotencyKey:randomUUID()}
  const participation=await acceptProviderInvitation(input)
  assert.equal((await acceptProviderInvitation(input)).id,participation.id)
  const {saveQuoteDraft,submitQuote}=await import('../src/lib/marketplace/quote-service')
  const {awardMarketplaceQuote}=await import('../src/lib/marketplace/award-service')
  const quote=await saveQuoteDraft({actorUserId:user.id,providerOrganizationId:providerOrg.id,participationId:participation.id,expectedQuoteVersion:0,content:{priceCents:25000,priceExplanation:'Synthetische offerteprijs.',approach:'Een concrete synthetische aanpak voor deze opdracht.',planning:'Binnen vier weken.'}})
  const submit={actorUserId:user.id,providerOrganizationId:providerOrg.id,quoteId:quote.id,expectedQuoteVersion:1,idempotencyKey:randomUUID()}
  await submitQuote(submit);await submitQuote(submit)
  const award={actorUserId:client.id,clientOrganizationId:clientOrg.id,assignmentId:published.id,quoteId:quote.id,motivation:'Synthetische acceptatie van deze offerte.',idempotencyKey:randomUUID()}
  await awardMarketplaceQuote(award);await awardMarketplaceQuote(award)
  assert.equal((await db.quote.findUniqueOrThrow({where:{id:quote.id}})).status,'AWARDED')
  assert.equal(await db.creditTransaction.count({where:{referenceId:participation.id,type:'PARTICIPATION_PAYMENT'}}),1)
  const free=await publishSimpleAdviceRequest(viewer,randomUUID(),{...basic,requestDescription:'Adviseer over veilige werkprocedures in ons magazijn met aandacht voor interne transportbewegingen.'})
  await processAutomaticMatching()
  const freeAssignment=await db.assignment.findUniqueOrThrow({where:{requestId:free.id}})
  const request=await db.marketplaceAuditEvent.findFirstOrThrow({where:{action:'ASSIGNMENT_SCOPE_REQUESTED',entityId:freeAssignment.id}})
  const digest=(request.metadata as {digest:string}).digest
  await assert.rejects(reviewScope(client.id,freeAssignment.id,'SAFETY_ADVICE',digest,true,'Synthetische onbevoegde beslissing.'))
  await reviewScope(reviewer.id,freeAssignment.id,'SAFETY_ADVICE',digest,true,'Praktisch veiligheidsadvies binnen de geldige dienstomschrijving.')
  await processAutomaticMatching()
  assert.equal(await db.marketplaceMatchRun.count({where:{assignmentId:freeAssignment.id}}),1)
  const rejected=await publishSimpleAdviceRequest(viewer,randomUUID(),{...basic,requestDescription:'Maak een praktisch advies over onze veiligheidsprocedures en documenteer verbeterpunten.'})
  await processAutomaticMatching()
  const rejectedAssignment=await db.assignment.findUniqueOrThrow({where:{requestId:rejected.id}})
  const rejectedRequest=await db.marketplaceAuditEvent.findFirstOrThrow({where:{action:'ASSIGNMENT_SCOPE_REQUESTED',entityId:rejectedAssignment.id}})
  await reviewScope(reviewer.id,rejectedAssignment.id,'SAFETY_ADVICE',(rejectedRequest.metadata as {digest:string}).digest,false,'De gevraagde werkzaamheden passen niet binnen deze vastgelegde scope.')
  await processAutomaticMatching()
  assert.equal(await db.marketplaceMatchRun.count({where:{assignmentId:rejectedAssignment.id}}),0)
  const revoked=await publishSimpleAdviceRequest(viewer,randomUUID(),basic)
  const revokedAssignment=await db.assignment.findUniqueOrThrow({where:{requestId:revoked.id}})
  const authorization=await db.marketplaceAuditEvent.findFirstOrThrow({where:{action:'AUTOMATIC_MATCHING_AUTHORIZED',entityId:revokedAssignment.id}})
  await revokeAutomaticMatching(client.id,clientOrg.id,authorization.id)
  await processAutomaticMatching()
  assert.equal(await db.marketplaceMatchRun.count({where:{assignmentId:revokedAssignment.id}}),0)
  assert.equal(await db.providerInvitation.count({where:{assignmentId:revokedAssignment.id}}),0)
  const interrupted=await publishSimpleAdviceRequest(viewer,randomUUID(),basic)
  const interruptedAssignment=await db.assignment.findUniqueOrThrow({where:{requestId:interrupted.id}})
  const faultUrl=new URL(adminUrl);faultUrl.pathname='/'+databaseName
  const fault=new Client({connectionString:faultUrl.href})
  await fault.connect()
  try {
    await fault.query(`CREATE FUNCTION synthetic_matching_interruption() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'SYNTHETIC_MATCHING_INTERRUPTION'; END $$;
      CREATE TRIGGER synthetic_matching_interruption BEFORE INSERT ON "MarketplaceAuditEvent" FOR EACH ROW WHEN (NEW.action='MATCH_COMPLETED') EXECUTE FUNCTION synthetic_matching_interruption()`)
    const creditsBefore=await db.creditTransaction.count()
    await processAutomaticMatching()
    assert.equal(await db.marketplaceMatchRun.count({where:{assignmentId:interruptedAssignment.id}}),0)
    assert.equal(await db.providerInvitation.count({where:{assignmentId:interruptedAssignment.id}}),0)
    assert.equal(await db.creditTransaction.count(),creditsBefore)
    await fault.query('DROP TRIGGER synthetic_matching_interruption ON "MarketplaceAuditEvent"; DROP FUNCTION synthetic_matching_interruption()')
    await processAutomaticMatching()
    assert.equal(await db.marketplaceMatchRun.count({where:{assignmentId:interruptedAssignment.id}}),1)
    assert.equal(await db.providerInvitation.count({where:{assignmentId:interruptedAssignment.id}}),2)
    await processAutomaticMatching()
    assert.equal(await db.providerInvitation.count({where:{assignmentId:interruptedAssignment.id}}),2)
    assert.equal(await db.creditTransaction.count(),creditsBefore)
  } finally { await fault.end() }

  // New consent flow: historical publication is unchanged until an explicit, tenant-authorized confirmation.
  const {confirmAssignmentMatching,assignmentMatchingStatus}=await import('../src/lib/marketplace/automatic-matching-client')
  const historical=await publishSimpleAdviceRequest(viewer,randomUUID(),{...basic,automaticMatching:undefined})
  const historicalAssignment=await db.assignment.findUniqueOrThrow({where:{requestId:historical.id}})
  assert.equal((await assignmentMatchingStatus(client.id,clientOrg.id,historical.id)).canConfirm,true)
  await assert.rejects(confirmAssignmentMatching(client.id,unsuitableOrg.id,historical.id,historicalAssignment.version))
  await confirmAssignmentMatching(client.id,clientOrg.id,historical.id,historicalAssignment.version)
  await confirmAssignmentMatching(client.id,clientOrg.id,historical.id,historicalAssignment.version)
  assert.equal(await db.marketplaceAuditEvent.count({where:{entityId:historicalAssignment.id,action:'AUTOMATIC_MATCHING_AUTHORIZED'}}),1)
  await processAutomaticMatching()
  assert.equal(await db.marketplaceMatchRun.count({where:{assignmentId:historicalAssignment.id}}),1)
  // The missing incident policy must not be hidden by an approved safety route.
  const multi=await publishSimpleAdviceRequest(viewer,randomUUID(),{...basic,additionalExpertises:['MVK','INCIDENTONDERZOEK'],requestDescription:'Onderzoek het incident en geef veiligheidsadvies over de oorzaken.',automaticMatching:{consentVersion:2}})
  const multiAssignment=await db.assignment.findUniqueOrThrow({where:{requestId:multi.id}})
  await processAutomaticMatching()
  assert.equal(await db.marketplaceMatchRun.count({where:{assignmentId:multiAssignment.id}}),0)
  const {readAssignmentScope}=await import('../src/lib/marketplace/assignment-scope-service')
  const missing=await db.$transaction(tx=>readAssignmentScope(tx,multiAssignment.id,'INCIDENT_INVESTIGATION',new Date()))
  assert.equal(missing.configurationRequired,true)
  assert.equal(missing.reviewable,false)
  // Canonical data is fixture-only. All new configurations use the actual management services.
  const {prepareScopeConfiguration,reviewScopeConfiguration,publishScopeConfiguration}=await import('../src/lib/marketplace/scope-configuration')
  const prior=await db.providerCapabilityQualificationRequirement.findFirstOrThrow({where:{configId:policy.configId}})
  const preparer=await db.user.create({data:{email:randomUUID()+'@example.invalid',status:'ACTIVE',platformRole:'ADMIN',memberships:{create:{organizationId:platform.id,status:'ACTIVE',role:'ADMIN'}}}})
  for(const [actor,permission] of [[preparer.id,'PROVIDER_REVIEWER'],[reviewer.id,'PROVIDER_REVIEWER'],[reviewer.id,'PROVIDER_APPROVER']] as const)
    await db.providerPlatformPermissionGrant.create({data:{userId:actor,permission,validFrom:new Date(Date.now()-1000),grantedByUserId:reviewer.id,reasonCode:'SYNTHETIC_CONFIG_TEST'}})
  const services=await db.providerTaxonomyTerm.findMany({where:{code:{in:['SAFETY_ADVICE','INCIDENT_INVESTIGATION']},version:{version:2,status:'PUBLISHED',taxonomy:{kind:'SERVICE'}}}})
  const draft={serviceTermIds:services.map(t=>t.id),referenceTermId:prior.requirementTermId,effectiveFrom:new Date(Date.now()-1000).toISOString(),effectiveUntil:new Date(Date.now()+86400000).toISOString(),reason:'Synthetisch besluit voor de bestaande scopevoorwaarden.',policyAcknowledged:true,requestId:randomUUID()}
  await assert.rejects(prepareScopeConfiguration(client.id,draft))
  await assert.rejects(prepareScopeConfiguration(preparer.id,{...draft,policyAcknowledged:false}))
  const rejectedId=await prepareScopeConfiguration(preparer.id,draft)
  assert.equal(await prepareScopeConfiguration(preparer.id,draft),rejectedId)
  const rejectedConfig=await db.providerCapabilityRequirementConfig.findUniqueOrThrow({where:{id:rejectedId}})
  await assert.rejects(reviewScopeConfiguration(preparer.id,rejectedId,rejectedConfig.checksum!,true,'Zelfgoedkeuring is niet toegestaan.'))
  await reviewScopeConfiguration(reviewer.id,rejectedId,rejectedConfig.checksum!,false,'Synthetische afwijzing voor deze testversie.')
  await assert.rejects(publishScopeConfiguration(reviewer.id,rejectedId,rejectedConfig.checksum!,'Mag niet publiceren na afwijzing.'))
  const nextId=await prepareScopeConfiguration(preparer.id,{...draft,requestId:randomUUID()})
  const next=await db.providerCapabilityRequirementConfig.findUniqueOrThrow({where:{id:nextId}})
  await assert.rejects(publishScopeConfiguration(reviewer.id,next.id,next.checksum!,'Goedkeuring ontbreekt nog voor deze versie.'))
  await assert.rejects(reviewScopeConfiguration(reviewer.id,next.id,'0'.repeat(64),true,'Een gewijzigde checksum wordt geweigerd.'))
  await reviewScopeConfiguration(reviewer.id,next.id,next.checksum!,true,'Beide diensten en alle voorwaarden zijn expliciet gecontroleerd.')
  await assert.rejects(publishScopeConfiguration(reviewer.id,next.id,next.checksum!,'Bestaande publicatie mag niet automatisch verdwijnen.'))
  // Retire only the synthetic legacy fixture, never through an implicit management action.
  await db.providerCapabilityRequirementConfig.update({where:{id:policy.configId},data:{status:'RETIRED'}})
  await publishScopeConfiguration(reviewer.id,next.id,next.checksum!,'Publiceer de onafhankelijk goedgekeurde synthetische versie.')
  await publishScopeConfiguration(reviewer.id,next.id,next.checksum!,'Herhaalde publicatie blijft idempotent.')
  assert.equal(await db.marketplaceAuditEvent.count({where:{entityId:next.id,action:'SCOPE_CONFIG_PUBLISHED'}}),1)
  await assert.rejects(db.providerCapabilityRequirementConfig.update({where:{id:next.id},data:{checksum:'0'.repeat(64)}}))
  assert.equal((await db.providerCapabilityRequirementConfig.findUniqueOrThrow({where:{id:rejectedId}})).status,'DRAFT')
  console.log('PASS configuration preparation, permissions, independent review, rejection, checksum, conflict, publication, retry and immutability')
  // Fair queue may inspect other prior intents first. No manual matching call is used.
  for(let n=0;n<3;n++) await processAutomaticMatching()
  for(const service of ['SAFETY_ADVICE','INCIDENT_INVESTIGATION'] as const){
    const scope: Awaited<ReturnType<typeof readAssignmentScope>>=await db.$transaction(tx=>readAssignmentScope(tx,multiAssignment.id,service,new Date()))
    assert.equal(scope.reviewable,true)
    await assert.rejects(reviewScope(client.id,multiAssignment.id,service,scope.digest,true,'Onbevoegde synthetische beoordeling.'))
    await reviewScope(reviewer.id,multiAssignment.id,service,scope.digest,true,'De volledige opdracht en alle deskundigheden passen binnen deze dienst.')
  }
  const beforeMulti=await db.creditTransaction.count()
  for(let n=0;n<3;n++) await processAutomaticMatching()
  const multiRun=await db.marketplaceMatchRun.findFirstOrThrow({where:{assignmentId:multiAssignment.id},include:{invitations:true}})
  assert.ok(multiRun.invitations.length>0&&multiRun.invitations.length<=3)
  assert.equal(new Set(multiRun.invitations.map(i=>i.providerOrganizationId)).size,multiRun.invitations.length)
  assert.ok(!multiRun.invitations.some(i=>i.providerOrganizationId===unsuitableOrg.id))
  assert.equal(await db.creditTransaction.count(),beforeMulti)
  const snap=multiRun.assignmentSnapshot as {scopeServices:string[]}
  assert.deepEqual(snap.scopeServices,['SAFETY_ADVICE','INCIDENT_INVESTIGATION'])
  const multiInvitation=multiRun.invitations.find(i=>i.providerOrganizationId===providerOrg.id)!
  const multiInput={...input,invitationId:multiInvitation.id,idempotencyKey:randomUUID()}
  const multiParticipation=await acceptProviderInvitation(multiInput)
  assert.equal((await acceptProviderInvitation(multiInput)).id,multiParticipation.id)
  const multiQuote=await saveQuoteDraft({actorUserId:user.id,providerOrganizationId:providerOrg.id,participationId:multiParticipation.id,expectedQuoteVersion:0,content:{priceCents:25000,priceExplanation:'Synthetische prijs voor gecombineerde dienstverlening.',approach:'Onderzoek het incident en geef veiligheidsadvies over de oorzaken.',planning:'Binnen vier weken.'}})
  await submitQuote({...submit,quoteId:multiQuote.id,idempotencyKey:randomUUID()})
  await awardMarketplaceQuote({...award,assignmentId:multi.id,quoteId:multiQuote.id,idempotencyKey:randomUUID()})
  assert.equal(await db.creditTransaction.count({where:{referenceId:multiParticipation.id,type:'PARTICIPATION_PAYMENT'}}),1)
  assert.equal((await db.quote.findUniqueOrThrow({where:{id:multiQuote.id}})).status,'AWARDED')

  console.log('PASS automatic publication, consent, retry, matching, simulated mail, quote, award, credit ledger and reviewed scope')

} finally {
 await db?.$disconnect()
 await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`)
 for(const role of createdRoles.reverse()) await admin.query(`DROP ROLE "${role}"`)
 await admin.end()
}
