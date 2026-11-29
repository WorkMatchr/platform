// Run only in a disposable, empty PostgreSQL fixture. No application/provider credentials.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { registerHooks } from 'node:module'
import { getPrisma } from '../src/lib/prisma'
import {
  readAssignmentScope,
  scopedCapabilities,
} from '../src/lib/marketplace/assignment-scope-service'
import { clientScope, reviewScope } from '../src/lib/marketplace/assignment-scope-workflow'
import { runMarketplaceMatching } from '../src/lib/marketplace/matching-service'
import { scopeReference, standardTasks } from '../src/lib/marketplace/assignment-scope'
import { refreshOrganizationAdmission } from '../src/lib/providers/organization-admission-projection'
import { requireProviderManager } from '../src/lib/providers/provider-authorization'
import { getMarketplaceDashboard, getProviderInvitationDetail } from '../src/lib/marketplace/dashboard-query-service'
import { requestScopeCandidates } from '../src/lib/requests/request-scope-service'
async function main() {
  const u = new URL(process.env.DATABASE_URL ?? '')
  assert.equal(u.hostname, '127.0.0.1')
  assert.match(u.pathname, /^\/workmatchr_scope_[a-f0-9]{12}$/)
  const db = getPrisma(),
    now = new Date(),
    end = new Date(+now + 86400000)
  try {
    assert.equal(await db.organization.count(), 0)
    const client = await db.organization.create({
      data: { name: 'Testorganisatie', organizationType: 'CLIENT', status: 'ACTIVE' },
    })
    const platform = await db.organization.create({
      data: {
        name: 'Testbeheer',
        organizationType: 'PLATFORM_OPERATOR',
        status: 'ACTIVE',
        systemKey: 'WORKMATCHR_PLATFORM',
      },
    })
    const owner = await db.user.create({
      data: {
        email: 'scope-client@example.invalid',
        emailVerified: true,
        status: 'ACTIVE',
        accountType: 'CLIENT',
        memberships: { create: { organizationId: client.id, role: 'OWNER', status: 'ACTIVE' } },
      },
    })
    const admin = await db.user.create({
      data: {
        email: 'scope-admin@example.invalid',
        emailVerified: true,
        status: 'ACTIVE',
        platformRole: 'ADMIN',
        memberships: { create: { organizationId: platform.id, role: 'ADMIN', status: 'ACTIVE' } },
      },
    })
    async function term(kind: 'SERVICE' | 'SPECIALISM' | 'QUALIFICATION' | 'SECTOR' | 'REGION', code: string, label: string) {
      const tax = await db.providerTaxonomy.upsert({ where: { kind }, create: { kind, code: kind, name: kind }, update: {} })
      const published = await db.providerTaxonomyVersion.findFirst({ where: { taxonomyId: tax.id, status: 'PUBLISHED' } })
      if (published) return db.providerTaxonomyTerm.upsert({ where: { versionId_code: { versionId: published.id, code } }, create: { versionId: published.id, code, label, sortOrder: 1000 }, update: {} })
      const latest = await db.providerTaxonomyVersion.aggregate({ where: { taxonomyId: tax.id }, _max: { version: true } })
      const v = await db.providerTaxonomyVersion.create({
        data: { taxonomyId: tax.id, version: Math.max(2, (latest._max.version ?? 0) + 1), status: 'DRAFT' },
      })
      const t = await db.providerTaxonomyTerm.create({ data: { versionId: v.id, code, label, sortOrder: 1 } })
      if(kind==='SERVICE'){
        let order=2
        for(const key of Object.keys(standardTasks).filter(k=>k!==code))await db.providerTaxonomyTerm.create({data:{versionId:v.id,code:key,label:key,sortOrder:order++}})
      }
      await db.providerTaxonomyVersion.update({
        where: { id: v.id },
        data: { status: 'PUBLISHED', publishedAt: now, checksum: 'b'.repeat(64) },
      })
      return t
    }
    const service = await term('SERVICE', 'ERGONOMICS', 'Ergonomie'),
      neutral = await term('QUALIFICATION', 'STANDARD_SERVICE_SCOPE', scopeReference)
    const st = await term('SPECIALISM', 'ergonoom', 'Ergonoom')
    const spec = await db.specialism.upsert({ where: { slug: 'ergonoom' }, create: { name: 'Ergonoom', slug: 'ergonoom' }, update: {} })
    await db.providerSpecialismTaxonomyMap.upsert({ where: { specialismId: spec.id }, create: { specialismId: spec.id, termId: st.id }, update: { termId: st.id } })
    const cfg = await db.providerCapabilityRequirementConfig.create({
      data: { version: 1, effectiveFrom: new Date(+now - 10000), effectiveUntil: end },
    })
    await db.providerCapabilityQualificationRequirement.create({
      data: {
        configId: cfg.id,
        serviceTermId: service.id,
        requirementTermId: neutral.id,
        kind: 'QUALIFICATION',
        isRequired: false,
        minimumVerification: 'SELF_DECLARED',
        requiresValidity: false,
      },
    })
    for(const t of await db.providerTaxonomyTerm.findMany({where:{versionId:service.versionId,id:{not:service.id}}})){
      await db.providerCapabilityQualificationRequirement.create({data:{configId:cfg.id,serviceTermId:t.id,requirementTermId:neutral.id,kind:'QUALIFICATION',isRequired:false,minimumVerification:'SELF_DECLARED',requiresValidity:false}})
    }
    async function assignment(task: string, province?: string, primarySpecialismId = spec.id) {
      const fields = {
        title: task,
        description: task,
        primarySpecialismId,
        responseDeadline: end,
        locationType: province ? 'OTHER' as const : 'REMOTE' as const,
        locationProvince: province ?? null,
        locationRegion: province ?? null,
        allowsRemoteWork: !province,
      }
      const a = await db.assignment.create({
        data: { ...fields, clientOrganizationId: client.id, createdByUserId: owner.id },
      })
      await db.assignmentRevision.create({
        data: { ...fields, assignmentId: a.id, version: 1, changedByUserId: owner.id },
      })
      return db.$transaction(async tx => {
        const published = await tx.assignment.update({ where: { id: a.id }, data: { status: 'OPEN', publishedVersion: 1, publishedAt: now, publishedByUserId: owner.id } })
        await tx.assignmentStatusHistory.create({ data: { assignmentId: a.id, fromStatus: 'READY_FOR_REVIEW', toStatus: 'OPEN', changedByUserId: owner.id, createdAt: now, reason: 'Synthetische publicatie voor scope- en dashboardtest.' } })
        return published
      })
    }
    const good = await assignment(standardTasks.ERGONOMICS.task),
      bad = await assignment('Verricht een medische belastbaarheidsbeoordeling voor onze werknemers.'),
      free = await assignment('Adviseer over onze bureaustoelen en werkplekken.')
    const read = (id: string, at = now) =>
      db.$transaction((tx) => readAssignmentScope(tx, id, 'ERGONOMICS', at))
    assert.equal((await read(good.id)).state, 'BEOORDELING_NODIG')
    await db.providerCapabilityRequirementConfig.update({
      where: { id: cfg.id },
      data: { publishedAt: now, status: 'PUBLISHED', checksum: 'a'.repeat(64) },
    })
    for(const [code,text] of [['SAFETY_ADVICE','Wettelijke RI&E-toets uitvoeren'],['REINTEGRATION_FIRST_TRACK','Medische belastbaarheidsbeoordeling uitvoeren'],['REINTEGRATION_SECOND_TRACK','Formeel WIA-/UWV-oordeel afgeven'],['INCIDENT_INVESTIGATION','Particulier rechercheonderzoek uitvoeren']]){
      const a=await assignment(text)
      assert.equal((await db.$transaction(tx=>readAssignmentScope(tx,a.id,code,now))).state,'BUITEN_SCOPE')
      await assert.rejects(runMarketplaceMatching({actorUserId:owner.id,organizationId:client.id,assignmentId:a.id,expectedAssignmentVersion:1,idempotencyKey:randomUUID(),scopeService:code}),{code:'NOT_SELECTABLE'})
    }
    assert.equal(await db.marketplaceMatchCandidate.count(),0);assert.equal(await db.notificationOutbox.count(),0)
    console.log('PASS 4 regulated tasks refused by real selection; zero candidates and outbox jobs.')
    const normal = await read(good.id)
    assert.equal(normal.state, 'BINNEN_SCOPE')
    assert.equal((await read(bad.id)).state, 'BUITEN_SCOPE')
    assert.equal((await read(good.id, end)).reviewable, false)
    const initial = await read(free.id)
    assert.equal(initial.reviewable, true)
    await clientScope(owner.id, client.id, free.id, 'ERGONOMICS', true, initial.digest)
    await assert.rejects(
      reviewScope(owner.id, free.id, 'ERGONOMICS', initial.digest, true, 'Synthetische beoordeling.'),
      { code: 'ACCESS_DENIED' },
    )
    const reviews = await Promise.allSettled(
      [1, 2].map(() =>
        reviewScope(
          admin.id,
          free.id,
          'ERGONOMICS',
          initial.digest,
          true,
          'Niet-medisch advies over bureaustoelen.',
        ),
      ),
    )
    assert.equal(reviews.filter((r) => r.status === 'fulfilled').length, 1)
    assert.equal((await read(free.id)).state, 'BINNEN_SCOPE')
    const run = (id: string, key: string) =>
      runMarketplaceMatching({
        actorUserId: owner.id,
        organizationId: client.id,
        assignmentId: id,
        expectedAssignmentVersion: 1,
        idempotencyKey: key,
        scopeService: 'ERGONOMICS',
      })
    await assert.rejects(run(bad.id, randomUUID()))
    assert.equal(await db.marketplaceMatchRun.count(), 0)
    assert.deepEqual(await db.$transaction((tx) => scopedCapabilities(tx, randomUUID(), normal, now)), [])
    assert.equal((await db.$transaction((tx) => requestScopeCandidates(tx, randomUUID(), now))).size, 0)
    const key = randomUUID()
    const parallel = await Promise.allSettled([run(good.id, key), run(good.id, key)])
    assert.ok(parallel.some((r) => r.status === 'fulfilled'))
    assert.equal(await db.marketplaceMatchRun.count(), 1)
    assert.equal((await run(good.id, key)).assignmentId, good.id)
    assert.equal(await db.providerInvitation.count(), 0)
    const agency = await db.organization.create({
      data: { name: 'Synthetische Postvis', chamberOfCommerceNumber: '12345678', organizationType: 'PROVIDER', status: 'ACTIVE' },
    })
    registerHooks({ resolve(specifier, context, nextResolve) {
      if (specifier === 'next/headers') return { url: 'data:text/javascript,export async function headers(){return new Headers()}', shortCircuit: true }
      return nextResolve(specifier, context)
    } })
    Object.assign(process.env, { NODE_ENV: 'development', BETTER_AUTH_URL: 'http://127.0.0.1:3099', NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3099', BETTER_AUTH_SECRET: 'synthetic-local-onboarding-auth-only-long-secret', RESEND_API_KEY: '', MOLLIE_API_KEY: '', JORTT_CLIENT_SECRET: '' })
    // Synthetic breach-provider reply; fail closed on any other outgoing HTTP request.
    const originalFetch = globalThis.fetch
    globalThis.fetch = async input => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      assert.ok(url.startsWith('https://api.pwnedpasswords.com/range/'))
      return new Response('00000000000000000000000000000000000:0', { status: 200 })
    }
    const { auth } = await import('../src/lib/auth')
    let verificationURL = ''
    auth.options.emailVerification!.sendVerificationEmail = async ({ url }) => { verificationURL = url }
    const email = 'onboarding-new@example.invalid', password = 'Synthetic onboarding test only! 928374'
    const request = (path: string, body?: unknown) => auth.handler(new Request('http://127.0.0.1:3099/api/auth/' + path, { method: body ? 'POST' : 'GET', headers: { origin: 'http://127.0.0.1:3099', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }))
    const registration = await request('sign-up/email', { name: 'Synthetische Postvis', email, password, passwordConfirmation: password, acceptedTerms: true, accountType: 'PROFESSIONAL' })
    assert.equal(registration.status, 200, 'registration')
    assert.equal((await request('sign-in/email', { email, password })).status, 401, 'unverified login blocked')
    assert.ok(verificationURL.startsWith('http://127.0.0.1:3099/api/auth/verify-email?'))
    const verified = await auth.handler(new Request(verificationURL))
    assert.ok([200,302].includes(verified.status), 'verification')
    verificationURL = ''
    const login = await request('sign-in/email', { email, password })
    assert.equal(login.status, 200, 'verified login')
    assert.ok(login.headers.getSetCookie().length > 0)
    globalThis.fetch = originalFetch
    const providerUser = await db.user.findUniqueOrThrow({ where: { email } })
    assert.equal(providerUser.status, 'ACTIVE')
    assert.equal(providerUser.emailVerified, true)
    await db.organizationMembership.create({ data: { userId: providerUser.id, organizationId: agency.id, status: 'ACTIVE', role: 'OWNER' } })
    console.log('PASS real Better Auth registration, verification, first login; email and breach providers synthetic')
    const profile = await db.providerProfile.create({
      data: {
        organizationId: agency.id,
        lifecycleStatus: 'DRAFT',
        readinessStatus: 'READY',
        platformQualificationStatus: 'NOT_ASSESSED',
        selectabilityStatus: 'SELECTABLE',
      },
    })
    const sectorTerm = await term('SECTOR', 'ZORG', 'Zorg')
    const regionTerm = await term('REGION', 'UTRECHT', 'Utrecht')
    await db.providerCapability.create({ data: { providerProfileId: profile.id, revisions: { create: { version: 1, serviceTermId: service.id, specialismTermId: st.id, deliveryModes: [] } } } })
    await db.providerSectorExperience.create({ data: { providerProfileId: profile.id, revisions: { create: { version: 1, sectorTermId: sectorTerm.id, experienceYears: 0 } } } })
    await db.providerWorkArea.create({ data: { providerProfileId: profile.id, revisions: { create: { version: 1, regionTermId: regionTerm.id, maxTravelDistanceKm: 0 } } } })
    const refresh = () => db.$transaction(async tx => { await requireProviderManager(tx, providerUser.id, profile.id); return refreshOrganizationAdmission(tx, profile.id, providerUser.id) }, { isolationLevel: 'Serializable', timeout: 20000 })
    await db.user.update({ where: { id: providerUser.id }, data: { emailVerified: false } })
    assert.equal((await refresh()).eligible, false)
    await db.user.update({ where: { id: providerUser.id }, data: { emailVerified: true } })
    assert.equal((await refresh()).eligible, true)
    const projectionCount = await db.trustedProviderProjection.count()
    assert.equal((await refresh()).eligible, true)
    assert.equal(await db.trustedProviderProjection.count(), projectionCount)
    assert.equal(await db.providerQualificationDecision.count({ where: { providerProfileId: profile.id } }), 0)
    assert.equal(await db.providerDossierSubmission.count({ where: { providerProfileId: profile.id } }), 0)
    await assert.rejects(db.$transaction(tx => requireProviderManager(tx, owner.id, profile.id)), { code: 'ACCESS_DENIED' })
    const storedUser = await db.user.findUniqueOrThrow({ where: { id: providerUser.id } })
    assert.equal(storedUser.startPage, 'ORGANIZATION')
    await db.user.update({ where: { id: providerUser.id }, data: { startPage: 'WORK' } })
    assert.equal((await db.user.findUniqueOrThrow({ where: { id: owner.id } })).startPage, 'ORGANIZATION')
    console.log('PASS verified organization admission, no review/qualification, idempotence, tenant denial and per-user preference')
    await db.marketplaceRuleSet.create({
      data: {
        participationPriceCredits: 25,
        minimumParticipationPrice: 5,
        changeReason: 'Synthetische controle',
        status: 'PUBLISHED',
        createdByUserId: admin.id,
        version: 'scope-test',
        validFrom: now,
      },
    })
    const queued = await assignment(standardTasks.ERGONOMICS.task)
    const q = await run(queued.id, randomUUID())
    assert.equal(q.invitations.length, 1)
    assert.equal(q.candidates[0].status, 'SELECTED')
    const creditCount = await db.creditTransaction.count()
    const dashboard = await getMarketplaceDashboard(providerUser.id, agency.id)
    assert.equal(dashboard.kind, 'PROVIDER')
    if (dashboard.kind !== 'PROVIDER') throw Error('Expected provider dashboard')
    assert.equal(dashboard.canReceiveAssignments, true)
    assert.equal(dashboard.suitableAssignments.length, 1)
    assert.equal(dashboard.suitableAssignments[0].id, q.invitations[0].id)
    assert.equal(dashboard.suitableAssignments[0].preview.expertise, 'Ergonoom')
    assert.equal('fullAssignment' in dashboard.suitableAssignments[0], false)
    assert.equal('description' in dashboard.suitableAssignments[0].preview, false)
    await assert.rejects(getMarketplaceDashboard(owner.id, agency.id), { code: 'ACCESS_DENIED' })
    await assert.rejects(getProviderInvitationDetail(owner.id, client.id, q.invitations[0].id))
    await getMarketplaceDashboard(providerUser.id, agency.id)
    await run(queued.id, q.idempotencyKey)
    assert.equal(await db.providerInvitation.count({ where: { assignmentId: queued.id } }), 1)
    assert.equal(await db.creditTransaction.count(), creditCount)
    const draftOrg = await db.organization.create({ data: { name: 'Synthetisch niet toegelaten', organizationType: 'PROVIDER', status: 'ACTIVE', providerProfile: { create: {} } } })
    const draftUser = await db.user.create({ data: { email: 'scope-draft@example.invalid', accountType: 'PROFESSIONAL', status: 'ACTIVE', memberships: { create: { organizationId: draftOrg.id, role: 'OWNER', status: 'ACTIVE' } } } })
    const blocked = await getMarketplaceDashboard(draftUser.id, draftOrg.id)
    assert.equal(blocked.kind, 'PROVIDER')
    if (blocked.kind !== 'PROVIDER') throw Error('Expected provider dashboard')
    assert.equal(blocked.canReceiveAssignments, false)
    assert.equal(blocked.suitableAssignments.length, 0)
    await assert.rejects(getProviderInvitationDetail(draftUser.id, draftOrg.id, q.invitations[0].id))
    console.log('PASS dashboard: approved invitation, tenant denial, incomplete admission denial, safe preview, replay, no credit writes')

    await db.assignment.update({ where: { id: queued.id }, data: { status: 'CLOSED', closedAt: new Date() } })
    const closedDashboard = await getMarketplaceDashboard(providerUser.id, agency.id)
    assert.ok(closedDashboard.kind === 'PROVIDER' && closedDashboard.suitableAssignments.length === 0)
    const otherTerm = await term('SPECIALISM', 'hogere-veiligheidskundige', 'Hogere veiligheidskundige')
    const otherSpecialism = await db.specialism.upsert({ where: { slug: 'hogere-veiligheidskundige' }, create: { slug: 'hogere-veiligheidskundige', name: 'Hogere veiligheidskundige' }, update: {} })
    await db.providerSpecialismTaxonomyMap.upsert({ where: { specialismId: otherSpecialism.id }, create: { specialismId: otherSpecialism.id, termId: otherTerm.id }, update: { termId: otherTerm.id } })
    const wrongExpertise = await assignment(standardTasks.ERGONOMICS.task, undefined, otherSpecialism.id)
    await assert.rejects(run(wrongExpertise.id, randomUUID()), { code: 'NOT_SELECTABLE' })
    assert.equal(await db.providerInvitation.count({ where: { assignmentId: wrongExpertise.id } }), 0)
    const regional = await assignment(standardTasks.ERGONOMICS.task, 'Utrecht')
    const outsideRegion = await assignment(standardTasks.ERGONOMICS.task, 'Drenthe')
    const regionalRun = await run(regional.id, randomUUID())
    const outsideRun = await run(outsideRegion.id, randomUUID())
    assert.equal(regionalRun.invitations.length, 1)
    assert.equal(outsideRun.invitations.length, 0)
    assert.equal(await db.creditTransaction.count(), creditCount)
    console.log('PASS actual regional matching: Utrecht invited; Drenthe excluded; zero credit writes')
    await db.providerProfile.update({ where: { id: profile.id }, data: { selectabilityStatus: 'BLOCKED' } })
    assert.equal((await refresh()).eligible, false)
    assert.equal((await refresh()).eligible, false)
    assert.equal((await db.providerProfile.findUniqueOrThrow({ where: { id: profile.id } })).selectabilityStatus, 'BLOCKED')
    const denied = await getMarketplaceDashboard(providerUser.id, agency.id)
    assert.ok(denied.kind === 'PROVIDER' && !denied.canReceiveAssignments)
    assert.equal(await db.creditTransaction.count(), creditCount)
    console.log('PASS matching, explicit block preserved across refreshes, authorization and zero credit mutations')
  } finally {
    await db.$disconnect()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
