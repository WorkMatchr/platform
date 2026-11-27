"use server"
import { revalidatePath } from 'next/cache'
import { requirePlatformOperator } from '@/lib/platform-admin/platform-admin-authorization'
import { saveAcademyPromotion } from '@/lib/learning/academy-pricing-service'
import { academyAmsterdamDateToIso } from '@/lib/learning/academy-pricing-policy'
export type PricingAdminState = { ok?: boolean; message?: string }
function optional(form: FormData, key: string) { const v = String(form.get(key) ?? '').trim(); return v || null }
function optionalNumber(form: FormData, key: string) { const v = optional(form, key); return v === null ? null : Number(v) }
function safeError(error: unknown) {
 const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
 return ({ ACADEMY_PROMOTION_STALE: 'Deze korting is intussen gewijzigd. Open de pagina opnieuw.', ACADEMY_PROMOTION_LIMIT_BELOW_USAGE: 'De gebruikslimiet ligt onder het bestaande gebruik.', ACADEMY_PROMOTION_IDENTITY_IMMUTABLE: 'Maak een nieuwe korting voor een andere code, account of organisatie.', ACADEMY_PROMOTIONS_DISABLED: 'Kortingsbeheer is nog niet vrijgegeven.', ACADEMY_INDIVIDUAL_ONLY: 'De huidige Academy ondersteunt uitsluitend individuele inschrijvingen.' } as Record<string,string>)[code] ?? 'Opslaan is niet gelukt. Controleer de invoer, geldigheid en eventuele dubbele actiecode.'
}
export async function savePromotionAction(_:PricingAdminState,form:FormData):Promise<PricingAdminState>{
 const actor=await requirePlatformOperator('/platformbeheer/academy/prijzen')
 try{const id=optional(form,'id');await saveAcademyPromotion(actor.id,{...(id?{id,expectedRevision:Number(form.get('expectedRevision'))}:{}),creationKey:form.get('creationKey'),kind:form.get('kind'),label:form.get('label'),code:optional(form,'code'),userId:optional(form,'userId'),organizationId:optional(form,'organizationId'),percentage:Number(form.get('percentage')),courseIds:form.getAll('courseId').map(String),active:form.get('active')==='yes',validFrom:academyAmsterdamDateToIso(optional(form,'validFrom')),validUntil:academyAmsterdamDateToIso(optional(form,'validUntil')),maximumUses:optionalNumber(form,'maximumUses'),maximumPerAccount:optionalNumber(form,'maximumPerAccount'),quantity:optionalNumber(form,'quantity')});revalidatePath('/platformbeheer/academy/prijzen');revalidatePath('/platformbeheer/financien/kortingen');return {ok:true,message:'De korting is opgeslagen. Bestaande bestellingen blijven gelijk.'}}
 catch(error){return {ok:false,message:safeError(error)}}
}


export async function savePriceAction(_state: PricingAdminState, _form: FormData): Promise<PricingAdminState> { void _state; void _form; return { ok: false, message: 'Prijswijzigingen vallen buiten dit kortingsbeheer.' } }
export async function previewPriceAction(_state: PricingAdminState, _form: FormData): Promise<PricingAdminState> { void _state; void _form; return { ok: false, message: 'Gebruik de bestaande cursusprijs. Verkoop blijft gesloten.' } }
