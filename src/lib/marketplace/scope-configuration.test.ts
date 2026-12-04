import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks=vi.hoisted(()=>({getPrisma:vi.fn(),admin:vi.fn(),permission:vi.fn()}))
vi.mock('@/lib/prisma',()=>({getPrisma:mocks.getPrisma}))
vi.mock('./marketplace-authorization',()=>({requireMarketplacePlatformAdmin:mocks.admin}))
vi.mock('@/lib/providers/provider-authorization',()=>({requireProviderPlatformPermission:mocks.permission}))
import {scopeDraftSchema,scopeConfigurationChecksum,reviewScopeConfiguration,publishScopeConfiguration} from './scope-configuration'
import {scopeReference} from './assignment-scope'
const uuid='00000000-0000-4000-8000-000000000001'
const term=(kind:string,code:string,label:string)=>({id:uuid,code,label,isActive:true,version:{version:2,status:'PUBLISHED',taxonomy:{kind}}})
function configuration(){return {id:uuid,version:1,status:'DRAFT',effectiveFrom:new Date('2026-01-01Z'),effectiveUntil:new Date('2099-01-01Z'),requirements:[{serviceTermId:uuid,requirementTermId:uuid,specialismTermId:null,kind:'QUALIFICATION',isRequired:false,minimumVerification:'SELF_DECLARED',requiresValidity:false,requiresProfessionalLiability:false,serviceTerm:term('SERVICE','SAFETY_ADVICE','Veiligheid'),requirementTerm:term('QUALIFICATION','STANDARD_SERVICE_SCOPE',scopeReference)}]}}
// Minimal synthetic Prisma response: persistence/concurrency is covered by the real PostgreSQL chain.
type ChecksumInput=Parameters<typeof scopeConfigurationChecksum>[0]
const digest=(c:ReturnType<typeof configuration>)=>scopeConfigurationChecksum(c as unknown as ChecksumInput)
const prepared=(checksum:string)=>({actorUserId:'preparer',metadata:{checksum}})
let c:ReturnType<typeof configuration>&{checksum:string}
let tx:ReturnType<typeof transaction>
function transaction(){return {$queryRaw:vi.fn(),providerCapabilityRequirementConfig:{findUniqueOrThrow:vi.fn(),findFirst:vi.fn(),update:vi.fn()},marketplaceAuditEvent:{findUnique:vi.fn(),create:vi.fn()}}}
beforeEach(()=>{
 vi.clearAllMocks();mocks.admin.mockResolvedValue({});mocks.permission.mockResolvedValue({})
 const value=configuration();c={...value,checksum:digest(value)};tx=transaction()
 tx.providerCapabilityRequirementConfig.findUniqueOrThrow.mockResolvedValue(c)
 tx.marketplaceAuditEvent.findUnique.mockImplementation(async({where}:{where:{correlationKey:string}})=>where.correlationKey.startsWith('SCOPE_CONFIG_PREPARED:')?prepared(c.checksum):null)
 mocks.getPrisma.mockReturnValue({$transaction:(fn:(t:typeof tx)=>unknown)=>fn(tx)})
})
describe('scope configuration validation',()=>{
 const input={serviceTermIds:[uuid],referenceTermId:uuid,effectiveFrom:'2026-01-01T00:00:00Z',effectiveUntil:'2027-01-01T00:00:00+01:00',reason:'Expliciet inhoudelijk beleidsbesluit.',policyAcknowledged:true,requestId:uuid}
 it('requires explicit acknowledgment',()=>expect(scopeDraftSchema.safeParse({...input,policyAcknowledged:false}).success).toBe(false))
 it('requires timezone',()=>expect(scopeDraftSchema.safeParse({...input,effectiveFrom:'2026-01-01T00:00:00'}).success).toBe(false))
 it('rejects reversed validity',()=>expect(scopeDraftSchema.safeParse({...input,effectiveUntil:input.effectiveFrom}).success).toBe(false))
 it('rejects duplicate services',()=>expect(scopeDraftSchema.safeParse({...input,serviceTermIds:[uuid,uuid]}).success).toBe(false))
 it('accepts explicit bounded policy',()=>expect(scopeDraftSchema.safeParse(input).success).toBe(true))
 it('checksum binds dates and conditions',()=>{expect(digest({...c,effectiveUntil:new Date('2098-01-01Z')})).not.toBe(c.checksum);expect(digest({...c,requirements:c.requirements.map(r=>({...r,isRequired:true}))})).not.toBe(c.checksum)})
 it('checksum ignores row order',()=>{const r={...c.requirements[0],serviceTermId:'other'};expect(digest({...c,requirements:[...c.requirements,r]})).toBe(digest({...c,requirements:[r,...c.requirements]}))})
})
describe('scope configuration guarded workflow',()=>{
 it('denies missing admin rights',async()=>{mocks.admin.mockRejectedValue(new Error('ACCESS_DENIED'));await expect(reviewScopeConfiguration('reviewer',uuid,c.checksum,true,'Synthetisch geldig besluit.')).rejects.toThrow('ACCESS_DENIED');expect(tx.$queryRaw).not.toHaveBeenCalled()})
 it('denies missing explicit reviewer permission',async()=>{mocks.permission.mockRejectedValue(new Error('ACCESS_DENIED'));await expect(reviewScopeConfiguration('reviewer',uuid,c.checksum,true,'Synthetisch geldig besluit.')).rejects.toThrow();expect(tx.marketplaceAuditEvent.create).not.toHaveBeenCalled()})
 it('denies self review',async()=>{await expect(reviewScopeConfiguration('preparer',uuid,c.checksum,true,'Synthetisch geldig besluit.')).rejects.toThrow('andere bevoegde')})
 it('rejects changed checksum',async()=>{await expect(reviewScopeConfiguration('reviewer',uuid,'0'.repeat(64),true,'Synthetisch geldig besluit.')).rejects.toThrow('gewijzigd')})
 it('rejects expired validity',async()=>{c.effectiveUntil=new Date('2000-01-01Z');c.checksum=digest(c);await expect(reviewScopeConfiguration('reviewer',uuid,c.checksum,true,'Synthetisch geldig besluit.')).rejects.toThrow('geldigheidsperiode')})
 it('rejects invalid canon',async()=>{c.requirements[0].serviceTerm.isActive=false;await expect(reviewScopeConfiguration('reviewer',uuid,c.checksum,true,'Synthetisch geldig besluit.')).rejects.toThrow('canonieke')})
 it('records rejection without publishing',async()=>{await reviewScopeConfiguration('reviewer',uuid,c.checksum,false,'Synthetisch afwijzingsbesluit.');expect(tx.marketplaceAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({metadata:expect.objectContaining({approved:false})})}));expect(tx.providerCapabilityRequirementConfig.update).not.toHaveBeenCalled()})
 it('stores the validated trimmed reason',async()=>{await reviewScopeConfiguration('reviewer',uuid,c.checksum,false,'   Synthetisch afwijzingsbesluit.   ');expect(tx.marketplaceAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({reason:'Synthetisch afwijzingsbesluit.'})}))})
 it('requires prior approval',async()=>{await expect(publishScopeConfiguration('publisher',uuid,c.checksum,'Synthetisch publicatiebesluit.')).rejects.toThrow('goedkeuring')})
 it('rejects stale reviewer rights at publication',async()=>{tx.marketplaceAuditEvent.findUnique.mockImplementation(async({where}:{where:{correlationKey:string}})=>where.correlationKey.startsWith('SCOPE_CONFIG_PREPARED:')?prepared(c.checksum):{actorUserId:'reviewer',metadata:{approved:true,checksum:c.checksum}});mocks.permission.mockImplementation(async(_tx:unknown,user:string)=>{if(user==='reviewer')throw new Error('REVOKED')});await expect(publishScopeConfiguration('publisher',uuid,c.checksum,'Synthetisch publicatiebesluit.')).rejects.toThrow('REVOKED');expect(tx.providerCapabilityRequirementConfig.update).not.toHaveBeenCalled()})
})
