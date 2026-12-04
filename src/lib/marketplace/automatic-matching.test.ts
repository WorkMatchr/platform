import { beforeEach, it, expect, vi } from 'vitest'
const m = vi.hoisted(() => ({ match: vi.fn(), access: vi.fn(), scope: vi.fn(), record: vi.fn(), event: vi.fn(), queue: vi.fn(), request: vi.fn() }))
vi.mock('./matching-service', () => ({ runMarketplaceMatching: m.match }))
vi.mock('./marketplace-authorization', () => ({ requireClientMarketplaceManager: m.access }))
vi.mock('./assignment-scope-service', () => ({ readAssignmentScope: m.scope }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ $queryRaw: m.queue, marketplaceAuditEvent: { create: m.record }, $transaction: async (run: (tx: unknown) => unknown) => run({ marketplaceAuditEvent: { findUniqueOrThrow: m.event, upsert: m.request }, assignment: { findUniqueOrThrow: async () => ({requestId:'request'}) } }) }) }))
import { processAutomaticMatching, automaticMatchingConsent } from './automatic-matching'
beforeEach(() => {
 vi.resetAllMocks(); m.queue.mockResolvedValue([{id:'authorization'}]); m.record.mockResolvedValue({});
 m.event.mockResolvedValue({id:'authorization',entityId:'assignment',actorUserId:'publisher',organizationId:'org',correlationKey:'key',metadata:{service:'SAFETY_ADVICE',consentVersion:1,assignmentVersion:1,publishedVersion:1}});
 m.scope.mockResolvedValue({state:'BINNEN_SCOPE',organizationId:'org',revision:1,reviewable:false});
})
it('dispatches only using the recorded publisher, version and consent',async()=>{await processAutomaticMatching();expect(m.match).toHaveBeenCalledWith(expect.objectContaining({actorUserId:'publisher',automaticAuthorizationId:'authorization',expectedAssignmentVersion:1,idempotencyKey:'key:run'}))})
it('registers review instead of approving unclear work',async()=>{m.scope.mockResolvedValue({state:'BEOORDELING_NODIG',organizationId:'org',revision:1,reviewable:true,digest:'digest',service:'SAFETY_ADVICE'});await processAutomaticMatching();expect(m.request).toHaveBeenCalledOnce();expect(m.match).not.toHaveBeenCalled()})
it('never matches a rejected scope',async()=>{m.scope.mockResolvedValue({state:'BUITEN_SCOPE',organizationId:'org',revision:1});await processAutomaticMatching();expect(m.match).not.toHaveBeenCalled()})
it('does not cross tenants',async()=>{m.scope.mockResolvedValue({state:'BINNEN_SCOPE',organizationId:'other',revision:1});await processAutomaticMatching();expect(m.match).not.toHaveBeenCalled()})
it('rejects changed publication versions',async()=>{m.scope.mockResolvedValue({state:'BINNEN_SCOPE',organizationId:'org',revision:2});await processAutomaticMatching();expect(m.match).not.toHaveBeenCalled()})
it('checks current authority and continues past a blocked intent',async()=>{m.queue.mockResolvedValue([{id:'one'},{id:'two'}]);m.access.mockRejectedValueOnce(Error('revoked'));await processAutomaticMatching();expect(m.match).toHaveBeenCalledOnce();expect(m.record).toHaveBeenCalledTimes(2)})
it('records a failed execution for retry without inventing success',async()=>{m.match.mockRejectedValueOnce(Error('interrupted'));await processAutomaticMatching();expect(m.record).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({nextState:'RETRY_REQUIRED'})}))})
it('refuses unknown services and unversioned consent',()=>{expect(automaticMatchingConsent.safeParse({service:'EMERGENCY_RESPONSE',consentVersion:1}).success).toBe(false);expect(automaticMatchingConsent.safeParse({service:'SAFETY_ADVICE'}).success).toBe(false)})

it('waits for every service, not just the first approval',async()=>{m.event.mockResolvedValue({id:'authorization',entityId:'assignment',actorUserId:'publisher',organizationId:'org',correlationKey:'key',metadata:{services:['SAFETY_ADVICE','INCIDENT_INVESTIGATION'],consentVersion:2,assignmentVersion:1,publishedVersion:1}});m.scope.mockResolvedValueOnce({state:'BINNEN_SCOPE',organizationId:'org',revision:1}).mockResolvedValueOnce({state:'BEOORDELING_NODIG',configurationRequired:true,organizationId:'org',revision:1,digest:'incident'});await processAutomaticMatching();expect(m.match).not.toHaveBeenCalled();expect(m.request).toHaveBeenCalledOnce()})
it('combines approved services in exactly one matching call',async()=>{m.event.mockResolvedValue({id:'authorization',entityId:'assignment',actorUserId:'publisher',organizationId:'org',correlationKey:'key',metadata:{services:['SAFETY_ADVICE','INCIDENT_INVESTIGATION'],consentVersion:2,assignmentVersion:1,publishedVersion:1}});await processAutomaticMatching();expect(m.match).toHaveBeenCalledOnce();expect(m.match).toHaveBeenCalledWith(expect.objectContaining({scopeServices:['SAFETY_ADVICE','INCIDENT_INVESTIGATION']}))})
