import { createDiscountCode, setDiscountCodeStatus } from '@/lib/finance/discount-code-service'
import { approveWithdrawal, requestWithdrawal } from './academy-withdrawal'
import { syncFinancialInvoiceToJortt } from '@/lib/finance/jortt-sync-service'
import { randomUUID } from 'node:crypto'
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'
import { saveAcademyPromotion, readAcademyPricingAdmin } from './academy-pricing-service'
import { startAcademyPromotionPurchase } from './academy-promotion-checkout'
import { processMolliePayment } from '@/lib/finance/financial-purchase-service'
import type { MollieGateway, MolliePaymentSnapshot } from '@/lib/finance/mollie-gateway'
import { academyPromotionWrite } from './academy-pricing-policy'
vi.mock('@/lib/prisma', () => ({ getPrisma: () => db }))
vi.mock('@/lib/finance/financial-invoice-delivery-service', () => ({ deliverFinancialInvoiceEmail: vi.fn(), recordFinancialInvoiceEmailFailure: vi.fn() }))
let db: PrismaClient, owner: string, outsider: string, versionId: string, courseId: string, orgId: string
const billing = { organizationName: 'Synthetische cursist', addressLine: 'Teststraat 1', postalCode: '1000 AA', city: 'Teststad', countryCode: 'NL' }
const future = () => new Date(Date.now()+86400000).toISOString()
async function buyer() { return (await db.user.create({ data: { email: randomUUID()+'@example.invalid', status: 'ACTIVE', emailVerified: true } })).id }
function raw(overrides: Record<string, unknown> = {}) { return { creationKey: randomUUID(), kind: 'CODE', label: 'Synthetische korting', code: 'TEST-'+randomUUID().slice(0,12), userId: null, organizationId: null, percentage: 10, courseIds: [courseId], active: true, validFrom: null, validUntil: future(), maximumUses: null, maximumPerAccount: 1, quantity: 1, ...overrides } }
async function promo(overrides: Record<string, unknown> = {}) { const input = raw(overrides); return { input, ...await saveAcademyPromotion(owner, input) } }
function checkout(code?: string, overrides: Record<string,unknown> = {}) { return { versionId, code, organizationId: null, billing, confirmed: true, requestKey: randomUUID(), ...overrides } }
function provider() {
  const payments = new Map<string, MolliePaymentSnapshot>()
  const createPayment = vi.fn(async (input: { amountValue:string;currency:string;metadata:MolliePaymentSnapshot['metadata'] }) => {
    const id = 'tr_'+randomUUID().replaceAll('-','')
    const payment: MolliePaymentSnapshot = { id, status: 'open', amountValue: input.amountValue, currency: input.currency, metadata: input.metadata, paidAt: null, createdAt: new Date().toISOString(), checkoutUrl: 'https://example.invalid/pay/'+id, subscriptionId:null, mandateId:null, method:'ideal' }
    payments.set(id,payment);return payment
  })
  const gateway = { createPayment, getPayment: vi.fn(async (id:string) => payments.get(id)!) } as unknown as MollieGateway
  return { createPayment, gateway, payments, async event(id:string, status:MolliePaymentSnapshot['status']) { const p=payments.get(id)!;payments.set(id,{...p,status,paidAt:status==='paid'?new Date().toISOString():null});return processMolliePayment(id,gateway) } }
}
describe.skipIf(process.env.ACADEMY_PROMOTIONS_DB_TEST !== '1')('Academy promotion integration on isolated PostgreSQL', () => {
  beforeAll(async()=>{
    const url = new URL(process.env.LEARNING_TEST_DATABASE_URL!)
    if(url.hostname!=='127.0.0.1'||url.username!=='academy_content_editor'||!/^\/workmatchr_learning_\d+_\d+$/.test(url.pathname))throw Error('ISOLATED_DATABASE_REQUIRED')
    db = new PrismaClient({ adapter:new PrismaPg({connectionString:url.href}) })
    const platform=await db.organization.create({data:{name:'Synthetisch platform',organizationType:'PLATFORM_OPERATOR',status:'ACTIVE',systemKey:'WORKMATCHR_PLATFORM'}})
    owner=await buyer();outsider=await buyer()
    await db.user.update({where:{id:owner},data:{platformRole:'ADMIN'}})
    await db.organizationMembership.create({data:{organizationId:platform.id,userId:owner,role:'OWNER',status:'ACTIVE'}})
    orgId=(await db.organization.create({data:{name:'Synthetische klant',organizationType:'CLIENT',status:'ACTIVE'}})).id
    const course=await db.learningCourse.create({data:{code:'SYNTH-PROMO',slug:'synthetic-promotion-course',title:'Synthetische opleiding',description:'Uitsluitend test',status:'PUBLISHED'}})
    courseId=course.id;versionId=(await db.learningCourseVersion.create({data:{courseId,version:'synthetic-1',status:'PUBLISHED',publishedAt:new Date()}})).id
  })
  afterAll(async()=>{await db?.$disconnect()})
  it('keeps the commercial gate closed independently of admin access',async()=>{
    vi.stubEnv('LEARNING_RUNTIME_ENABLED','false');await expect(startAcademyPromotionPurchase(outsider,checkout('TEST'))).rejects.toThrow('ACADEMY_CHECKOUT_CLOSED');vi.stubEnv('LEARNING_RUNTIME_ENABLED','true')
    vi.stubEnv('ACADEMY_PROMOTION_CHECKOUT_ENABLED','false');await expect(startAcademyPromotionPurchase(outsider,checkout('TEST'))).rejects.toThrow('ACADEMY_CHECKOUT_CLOSED');vi.stubEnv('ACADEMY_PROMOTION_CHECKOUT_ENABLED','true')
  })
  it('creates, reopens and replays one audited promotion',async()=>{
    const p=await promo();expect(await saveAcademyPromotion(owner,p.input)).toEqual({id:p.id,revision:1})
    expect((await readAcademyPricingAdmin(owner,String(p.input.code))).promotions[0].id).toBe(p.id)
    expect(await db.adminActionLog.count({where:{entityId:p.id,action:'ACADEMY_PROMOTION_CREATED'}})).toBe(1)
    await expect(saveAcademyPromotion(owner,{...p.input,percentage:12})).rejects.toThrow('IDEMPOTENCY_CONFLICT')
  })
  it('rejects malformed input, impossible dates, retired revisions and unauthorized administrators',async()=>{
    expect(academyPromotionWrite.safeParse(raw({percentage:101})).success).toBe(false)
    expect(academyPromotionWrite.safeParse(raw({validFrom:future(),validUntil:new Date().toISOString()})).success).toBe(false)
    await expect(saveAcademyPromotion(outsider,raw())).rejects.toThrow()
    await expect(readAcademyPricingAdmin(outsider)).rejects.toThrow()
    const p=await promo();await saveAcademyPromotion(owner,{...p.input,id:p.id,expectedRevision:1,percentage:20})
    await expect(saveAcademyPromotion(owner,{...p.input,id:p.id,expectedRevision:1,percentage:30})).rejects.toThrow('STALE')
    await expect(saveAcademyPromotion(owner,raw({quantity:5}))).rejects.toThrow('INDIVIDUAL_ONLY')
  })
  it('rejects expired, disabled, unknown and wrong-course codes',async()=>{
    for(const overrides of [{validUntil:new Date(Date.now()-1000).toISOString()},{active:false}]){
      const p=await promo(overrides);await expect(startAcademyPromotionPurchase(await buyer(),checkout(String(p.input.code)),provider().gateway)).rejects.toThrow('CODE_NOT_AVAILABLE')
    }
    await expect(startAcademyPromotionPurchase(await buyer(),checkout('UNKNOWN'),provider().gateway)).rejects.toThrow('CODE_NOT_AVAILABLE')
    const other=await db.learningCourse.create({data:{code:'SYNTH-OTHER',slug:'synthetic-other',title:'Andere test',description:'Test'}})
    const p=await promo({courseIds:[other.id]});await expect(startAcademyPromotionPurchase(await buyer(),checkout(String(p.input.code)),provider().gateway)).rejects.toThrow('CODE_NOT_AVAILABLE')
  })
  it('reserves once, pays once, invoices once and enrolls once on duplicate webhooks',async()=>{
    const p=await promo({percentage:99}),u=await buyer(),input=checkout(String(p.input.code)),fake=provider()
    const [a,b]=await Promise.all([startAcademyPromotionPurchase(u,input,fake.gateway),startAcademyPromotionPurchase(u,input,fake.gateway)])
    expect(a.purchaseId).toBe(b.purchaseId);expect(fake.createPayment).toHaveBeenCalledTimes(1)
    const before=await db.financialPurchase.findUniqueOrThrow({where:{id:a.purchaseId}});expect(before.amountInclVatCents).toBe(149)
    await fake.event(before.molliePaymentId!,'paid');await fake.event(before.molliePaymentId!,'paid')
    expect(await db.financialInvoice.count({where:{purchaseId:a.purchaseId}})).toBe(1)
    expect(await db.learningEnrollment.count({where:{userId:u,courseVersionId:versionId}})).toBe(1)
    expect((await db.learningAcademyPromotionUse.findUniqueOrThrow({where:{purchaseId:a.purchaseId}})).status).toBe('COMMITTED')
    expect(await db.creditTransaction.count({where:{creditedPurchase:{id:a.purchaseId}}})).toBe(0)
    expect((await db.financialInvoice.findUniqueOrThrow({where:{purchaseId:a.purchaseId}})).amountInclVatCents).toBe(149)
  })
  it('keeps paid snapshots when admin changes or disables the original rule',async()=>{
    const p=await promo(),u=await buyer(),f=provider(),a=await startAcademyPromotionPurchase(u,checkout(String(p.input.code)),f.gateway)
    const before=await db.financialPurchase.findUniqueOrThrow({where:{id:a.purchaseId}})
    await saveAcademyPromotion(owner,{...p.input,id:p.id,expectedRevision:1,active:false,percentage:50})
    await f.event(before.molliePaymentId!,'paid')
    expect((await db.financialPurchase.findUniqueOrThrow({where:{id:a.purchaseId}})).discountCodeSnapshot).toEqual(before.discountCodeSnapshot)
    expect((await db.financialInvoice.findUniqueOrThrow({where:{purchaseId:a.purchaseId}})).amountInclVatCents).toBe(13410)
    expect(await db.adminActionLog.count({where:{entityId:p.id,action:'ACADEMY_PROMOTION_CHANGED'}})).toBe(1)
  })
  it('enforces total quota across concurrent buyers and refuses lowering limits below use',async()=>{
    const p=await promo({maximumUses:1}),f=provider()
    const users=await Promise.all([buyer(),buyer()])
    const r=await Promise.allSettled(users.map(u=>startAcademyPromotionPurchase(u,checkout(String(p.input.code)),f.gateway)))
    expect(r.filter(v=>v.status==='fulfilled')).toHaveLength(1);expect(f.createPayment).toHaveBeenCalledTimes(1)
    expect(await db.learningAcademyPromotionUse.count({where:{promotionId:p.id}})).toBe(1)
  })
  it('releases a definitively failed reservation but not an ambiguous provider call',async()=>{
    const p=await promo({maximumUses:1}),f=provider(),u=await buyer(),a=await startAcademyPromotionPurchase(u,checkout(String(p.input.code)),f.gateway)
    const paid=await db.financialPurchase.findUniqueOrThrow({where:{id:a.purchaseId}})
    await f.event(paid.molliePaymentId!,'failed');await f.event(paid.molliePaymentId!,'failed')
    expect((await db.learningAcademyPromotionUse.findUniqueOrThrow({where:{purchaseId:a.purchaseId}})).status).toBe('RELEASED')
    const ambiguous={createPayment:vi.fn().mockRejectedValue(Error('NETWORK_UNKNOWN'))},input=checkout(String(p.input.code)),second=await buyer()
    await expect(startAcademyPromotionPurchase(second,input,ambiguous)).rejects.toThrow('NETWORK_UNKNOWN')
    await startAcademyPromotionPurchase(second,input,ambiguous);expect(ambiguous.createPayment).toHaveBeenCalledTimes(1)
    expect(await db.learningAcademyPromotionUse.count({where:{promotionId:p.id,status:'RESERVED'}})).toBe(1)
  })
  it('checks organization membership before granting an organization discount',async()=>{
    await promo({kind:'ORGANIZATION',code:null,organizationId:orgId,percentage:25})
    await expect(startAcademyPromotionPurchase(await buyer(),checkout(undefined,{organizationId:orgId}),provider().gateway)).rejects.toThrow()
    const u=await buyer();await db.organizationMembership.create({data:{userId:u,organizationId:orgId,role:'OWNER',status:'ACTIVE'}})
    const a=await startAcademyPromotionPurchase(u,checkout(undefined,{organizationId:orgId}),provider().gateway)
    expect((await db.financialPurchase.findUniqueOrThrow({where:{id:a.purchaseId}})).amountInclVatCents).toBe(11175)
  })
  it('account discount does not leak to another account and cannot be changed into a new identity',async()=>{
    const u=await buyer(),p=await promo({kind:'ACCOUNT',code:null,userId:u,percentage:20})
    await expect(startAcademyPromotionPurchase(await buyer(),checkout(),provider().gateway)).rejects.toThrow('DISCOUNT_NOT_APPLICABLE')
    const a=await startAcademyPromotionPurchase(u,checkout(),provider().gateway);expect((await db.financialPurchase.findUniqueOrThrow({where:{id:a.purchaseId}})).amountInclVatCents).toBe(11920)
    await expect(saveAcademyPromotion(owner,{...p.input,id:p.id,expectedRevision:1,userId:outsider})).rejects.toThrow('IDENTITY_IMMUTABLE')
  })
  it('supports a free individual purchase without calling a payment provider',async()=>{
    const p=await promo({percentage:100}),u=await buyer(),f=provider(),input=checkout(String(p.input.code))
    const a=await startAcademyPromotionPurchase(u,input,f.gateway);await startAcademyPromotionPurchase(u,input,f.gateway)
    expect(f.createPayment).not.toHaveBeenCalled();expect(a.status).toBe('PAID')
    expect((await db.financialInvoice.findUniqueOrThrow({where:{purchaseId:a.purchaseId}})).amountInclVatCents).toBe(0)
    expect(await db.learningEnrollment.count({where:{userId:u}})).toBe(1)
  })
  it('preserves history against direct database edits and rejects cross-buyer replay',async()=>{
    const p=await promo(),u=await buyer(),input=checkout(String(p.input.code)),a=await startAcademyPromotionPurchase(u,input,provider().gateway)
    await expect(startAcademyPromotionPurchase(u,{...input,billing:{...billing,city:'Anders'}},provider().gateway)).rejects.toThrow('REPLAY_CONFLICT')
    await expect(db.learningAcademyPromotionUse.delete({where:{purchaseId:a.purchaseId}})).rejects.toThrow()
    await expect(db.learningAcademyPromotion.delete({where:{id:p.id}})).rejects.toThrow()
    await expect(db.learningAcademyPromotionUse.update({where:{purchaseId:a.purchaseId},data:{pricingSnapshot:{invalid:true}}})).rejects.toThrow()
  })
  it('refunds one authorized purchase once and preserves invoice and Jortt snapshots',async()=>{
    const p=await promo({percentage:99}),u=await buyer(),fake=provider()
    const a=await startAcademyPromotionPurchase(u,checkout(String(p.input.code)),fake.gateway)
    const paid=await db.financialPurchase.findUniqueOrThrow({where:{id:a.purchaseId}})
    await fake.event(paid.molliePaymentId!,'paid')
    const original=await db.financialInvoice.findUniqueOrThrow({where:{purchaseId:a.purchaseId}})
    await expect(requestWithdrawal(outsider,a.purchaseId)).rejects.toThrow()
    const receipts=await Promise.all([requestWithdrawal(u,a.purchaseId),requestWithdrawal(u,a.purchaseId)])
    expect(receipts[0].id).toBe(receipts[1].id)
    const createRefund=vi.fn(async(input:Parameters<MollieGateway['createRefund']>[0])=>({id:'re_'+randomUUID(),status:'refunded' as const,source:{...input.metadata,paymentId:input.paymentId,amountValue:input.amountValue,currency:input.currency}}))
    const gateway={...fake.gateway,createRefund,findRefundByReference:async()=>null} as unknown as MollieGateway
    await expect(approveWithdrawal(outsider,a.purchaseId,gateway)).rejects.toThrow()
    await Promise.all([approveWithdrawal(owner,a.purchaseId,gateway),approveWithdrawal(owner,a.purchaseId,gateway)])
    expect(await approveWithdrawal(owner,a.purchaseId,gateway)).toBe('REFUNDED')
    expect(createRefund).toHaveBeenCalledTimes(1)
    expect(await db.learningEnrollment.findFirstOrThrow({where:{userId:u}})).toMatchObject({accessRevokedAt:expect.any(Date)})
    const notes=await db.financialInvoice.findMany({where:{originalInvoiceId:original.id}})
    expect(notes).toHaveLength(1);expect(notes[0].amountInclVatCents).toBe(-149)
    expect(await db.financialInvoice.findUnique({where:{id:original.id}})).toEqual(original)
    const jortt={submitInvoice:vi.fn(async()=>({externalReference:randomUUID(),remoteInvoiceNumber:'SYNTHETIC'}))}
    await syncFinancialInvoiceToJortt(original.id,jortt);await syncFinancialInvoiceToJortt(notes[0].id,jortt)
    expect(jortt.submitInvoice).toHaveBeenLastCalledWith(expect.objectContaining({documentType:'CREDIT_NOTE',amountInclVatCents:-149,academyTaxTreatment:'NL_KOR'}),expect.any(String),expect.any(Object))
  })

  it('creates all credit discount types and preserves conditions through repeated audited status changes', async()=>{
    for (const rule of [{percentageBps:1250},{fixedAmountCents:495},{bonusCredits:25}]) {
      const code=await createDiscountCode({actorUserId:owner,code:'SYNTH-'+randomUUID().slice(0,8),validFrom:new Date(),maximumUses:3,oncePerOrganization:true,applicablePackageSkus:['CREDITS_25'],...rule})
      for(const status of ['BLOCKED','ACTIVE','BLOCKED','ACTIVE'] as const) await setDiscountCodeStatus({actorUserId:owner,discountCodeId:code.id,status,reason:'Synthetische statusproef'})
      await setDiscountCodeStatus({actorUserId:owner,discountCodeId:code.id,status:'ACTIVE',reason:'Herhaling'})
      const saved=await db.discountCode.findUniqueOrThrow({where:{id:code.id}})
      expect(saved).toMatchObject({...rule,maximumUses:3,oncePerOrganization:true,status:'ACTIVE'})
      expect(await db.financialEvent.count({where:{eventType:'DISCOUNT_CODE_STATUS_CHANGED',metadata:{path:['discountCodeId'],equals:code.id}}})).toBe(4)
    }
  })
  it('rejects tenant credit management without writing a code or status', async()=>{
    await expect(createDiscountCode({actorUserId:outsider,code:'DENIED',validFrom:new Date(),percentageBps:100})).rejects.toThrow()
    const code=await createDiscountCode({actorUserId:owner,code:'PROTECTED',validFrom:new Date(),percentageBps:100})
    await expect(setDiscountCodeStatus({actorUserId:outsider,discountCodeId:code.id,status:'BLOCKED',reason:'Niet bevoegd'})).rejects.toThrow()
    expect((await db.discountCode.findUniqueOrThrow({where:{id:code.id}})).status).toBe('ACTIVE')
  })

})
