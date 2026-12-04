import 'server-only'
import { getPrisma } from '@/lib/prisma'
import { externalAssignmentWhere } from '@/lib/assignments/assignment-identity'
import { requireClientMarketplaceManager } from './marketplace-authorization'
import { assignmentServices, readAssignmentScope } from './assignment-scope-service'
import { MarketplaceServiceError } from './marketplace-errors'

export async function confirmAssignmentMatching(userId: string, organizationId: string, externalId: string, expectedVersion: number) {
  return getPrisma().$transaction(async tx => {
    await requireClientMarketplaceManager(tx, userId, organizationId)
    const a = await tx.assignment.findFirstOrThrow({where:{...externalAssignmentWhere(externalId),clientOrganizationId:organizationId,status:'OPEN',archivedAt:null}})
    await tx.$queryRaw`SELECT id FROM "Assignment" WHERE id=${a.id}::uuid FOR UPDATE`
    const current = await tx.assignment.findUniqueOrThrow({where:{id:a.id}})
    if (current.version !== expectedVersion || current.status !== 'OPEN' || !current.publishedVersion || !current.responseDeadline || current.responseDeadline <= new Date()) throw new MarketplaceServiceError('CONFLICT')
    const key = `automatic-matching:${a.id}:${current.publishedVersion}`
    const existing = await tx.marketplaceAuditEvent.findUnique({where:{correlationKey:key}})
    if (existing) {
      if (await tx.marketplaceAuditEvent.findUnique({where:{correlationKey:'AUTOMATIC_MATCHING_REVOKED:'+existing.id}})) throw new MarketplaceServiceError('ACCESS_DENIED')
      return
    }
    await tx.marketplaceAuditEvent.create({data:{entityType:'Assignment',entityId:a.id,organizationId,actorUserId:userId,actorRole:'CLIENT_MANAGER',action:'AUTOMATIC_MATCHING_AUTHORIZED',correlationKey:key,
      metadata:{consentVersion:2,services:await assignmentServices(tx,a.id),assignmentVersion:current.version,publishedVersion:current.publishedVersion}}})
  },{isolationLevel:'Serializable'})
}

export async function assignmentMatchingStatus(userId: string, organizationId: string, externalId: string) {
  return getPrisma().$transaction(async tx => {
    await requireClientMarketplaceManager(tx,userId,organizationId)
    const a = await tx.assignment.findFirstOrThrow({where:{...externalAssignmentWhere(externalId),clientOrganizationId:organizationId}})
    if(a.status!=='OPEN') return {message:a.status==='AWARDED'?'U heeft deze opdracht gegund.':'Deze opdracht staat niet open voor nieuwe reacties.',canConfirm:false}
    if(!a.responseDeadline||a.responseDeadline<=new Date()) return {message:'De reactietermijn is verstreken. Pas eerst de reactietermijn van uw opdracht aan.',canConfirm:false}
    const event=await tx.marketplaceAuditEvent.findUnique({where:{correlationKey:`automatic-matching:${a.id}:${a.publishedVersion}`}})
    if (!event) return {message:'Geef toestemming om passende professionals te zoeken. U hoeft uw opdracht niet opnieuw te publiceren.',canConfirm:a.status==='OPEN' && !!a.responseDeadline && a.responseDeadline>new Date()}
    if (await tx.marketplaceAuditEvent.findUnique({where:{correlationKey:'AUTOMATIC_MATCHING_REVOKED:'+event.id}})) return {message:'Uw toestemming is ingetrokken. Er worden geen nieuwe professionals gezocht.',canConfirm:false}
    const data=event.metadata as {service?:string;services?:string[];assignmentVersion?:number}
    if(data.assignmentVersion!==a.version) return {message:'Uw opdracht is gewijzigd. WorkMatchr controleert eerst de actuele versie.',canConfirm:false}
    const services=data.services??(data.service?[data.service]:[])
    const scopes=[]
    for(const service of services) scopes.push(await readAssignmentScope(tx,a.id,service,new Date(),false))
    if(scopes.some(s=>s.state==='BUITEN_SCOPE')) return {message:'Uw opdracht past niet binnen de beoordeelde werkzaamheden. Neem contact op met WorkMatchr om uw vraag te verduidelijken.',canConfirm:false}
    if(!scopes.length||scopes.some(s=>s.state!=='BINNEN_SCOPE')) return {message:'Uw opdracht wordt beoordeeld. U hoeft geen dienst te kiezen. Na een geldige beoordeling zoeken wij passende professionals.',canConfirm:false}
    return {message:'Wij zoeken passende professionals. Uitnodigingen en offertes vindt u bij uw opdracht.',canConfirm:false}
  })
}
