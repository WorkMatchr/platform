import 'server-only'
import { createHash } from 'node:crypto'
import { getPrisma } from '@/lib/prisma'
import { requireMarketplacePlatformAdmin } from '@/lib/marketplace/marketplace-authorization'
import { runSerializableFinancialTransaction } from '@/lib/finance/financial-transaction'
import { commerceAssert } from './academy-commerce-policy'
import { academyPromotionWrite } from './academy-pricing-policy'
import { isAcademyAdminReadEnabled } from './learning-runtime-policy'
import { lockAcademyPromotions } from './academy-pricing-store'

export function assertAcademyPricingEnvironment() {
  commerceAssert(isAcademyAdminReadEnabled() && process.env.ACADEMY_PROMOTIONS_ADMIN_ENABLED === 'true', 'ACADEMY_PROMOTIONS_DISABLED')
}
export async function saveAcademyPromotion(actorId:string,raw:unknown) {
  assertAcademyPricingEnvironment()
  const input=academyPromotionWrite.parse(raw)
  commerceAssert(input.quantity !== 5, "ACADEMY_INDIVIDUAL_ONLY")
  return runSerializableFinancialTransaction(async tx=>{
    await requireMarketplacePlatformAdmin(tx,actorId)
    await lockAcademyPromotions(tx)
    if(input.userId) commerceAssert(await tx.user.findUnique({where:{id:input.userId}}),'ACADEMY_PROMOTION_TARGET_INVALID')
    if(input.organizationId) commerceAssert(await tx.organization.findFirst({where:{id:input.organizationId,systemKey:null}}),'ACADEMY_PROMOTION_TARGET_INVALID')
    commerceAssert(await tx.learningCourse.count({where:{id:{in:input.courseIds}}})===input.courseIds.length,'ACADEMY_PROMOTION_COURSE_INVALID')
    const {id,expectedRevision,creationKey,...rest}=input
    const values={...rest,validFrom:rest.validFrom?new Date(rest.validFrom):null,validUntil:rest.validUntil?new Date(rest.validUntil):null}
    const fingerprint=createHash('sha256').update(JSON.stringify(values)).digest('hex')
    const old=id?await tx.learningAcademyPromotion.findUnique({where:{id}}):await tx.learningAcademyPromotion.findUnique({where:{createdByUserId_creationKey:{createdByUserId:actorId,creationKey}}})
    if(!id&&old) {commerceAssert(old.creationFingerprint===fingerprint,'ACADEMY_PROMOTION_IDEMPOTENCY_CONFLICT');return {id:old.id,revision:old.revision}}
    if(id) {
      commerceAssert(old&&old.revision===expectedRevision,'ACADEMY_PROMOTION_STALE')
      commerceAssert(old.kind===values.kind&&old.code===values.code&&old.userId===values.userId&&old.organizationId===values.organizationId,'ACADEMY_PROMOTION_IDENTITY_IMMUTABLE')
      const total=await tx.learningAcademyPromotionUse.count({where:{promotionId:id,status:{in:['RESERVED','COMMITTED']}}})
      commerceAssert(input.maximumUses===null||input.maximumUses>=total,'ACADEMY_PROMOTION_LIMIT_BELOW_USAGE')
      if(input.maximumPerAccount!==null) {
        const grouped=await tx.learningAcademyPromotionUse.groupBy({by:['buyerUserId'],where:{promotionId:id,status:{in:['RESERVED','COMMITTED']}},_count:{_all:true}})
        commerceAssert(grouped.every(g=>g._count._all<=input.maximumPerAccount!),'ACADEMY_PROMOTION_LIMIT_BELOW_USAGE')
      }
    }
    const row=id?await tx.learningAcademyPromotion.update({where:{id},data:{...values,revision:old!.revision+1}}):await tx.learningAcademyPromotion.create({data:{...values,creationKey,creationFingerprint:fingerprint,createdByUserId:actorId}})
    await tx.adminActionLog.create({data:{actorUserId:actorId,action:id?'ACADEMY_PROMOTION_CHANGED':'ACADEMY_PROMOTION_CREATED',entityType:'LearningAcademyPromotion',entityId:row.id,metadata:{before:old?JSON.parse(JSON.stringify(old)):null,after:JSON.parse(JSON.stringify(row))}}})
    return {id:row.id,revision:row.revision}
  })
}
export async function readAcademyPricingAdmin(actorId: string, search = '') {
  assertAcademyPricingEnvironment()
  return getPrisma().$transaction(async tx => {
    await requireMarketplacePlatformAdmin(tx, actorId)
    const [courses, promotions, users, organizations] = await Promise.all([
      tx.learningCourse.findMany({ select: { id: true, code: true, title: true }, orderBy: { code: 'asc' } }),
      tx.learningAcademyPromotion.findMany({ where: search ? { OR: [{ code: { contains: search.trim().toUpperCase() } }, { label: { contains: search.trim(), mode: 'insensitive' } }] } : {}, include: { uses: { select: { status: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }),
      tx.user.findMany({ where: { status: 'ACTIVE', emailVerified: true }, select: { id: true, displayName: true, email: true }, orderBy: { email: 'asc' }, take: 500 }),
      tx.organization.findMany({ where: { status: 'ACTIVE', systemKey: null }, select: { id: true, name: true }, orderBy: { name: 'asc' }, take: 500 }),
    ])
    return { courses, promotions, users, organizations }
  })
}
