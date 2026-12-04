"use server"
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { ZodError } from 'zod'
import { requireUser } from '@/lib/authorization'
import { prepareScopeConfiguration, reviewScopeConfiguration, publishScopeConfiguration } from '@/lib/marketplace/scope-configuration'
import { MarketplaceServiceError } from '@/lib/marketplace/marketplace-errors'
import { ProviderServiceError } from '@/lib/providers/provider-errors'
const path='/beheer/marktplaats/scopeconfiguraties'
export async function scopeConfigurationAction(form: FormData) {
  const user=await requireUser(path)
  try {
    const action=form.get('action')
    const reason=String(form.get('reason')??'')
    if(action==='prepare') await prepareScopeConfiguration(user.id,{
      serviceTermIds:form.getAll('serviceTermId'), referenceTermId:form.get('referenceTermId'),
      effectiveFrom:String(form.get('effectiveFrom')??''), effectiveUntil:String(form.get('effectiveUntil')??''),
      reason, policyAcknowledged:form.get('policyAcknowledged')==='yes',requestId:form.get('requestId'),
    })
    else if(action==='approve'||action==='reject') await reviewScopeConfiguration(user.id,String(form.get('id')),String(form.get('checksum')),action==='approve',reason)
    else if(action==='publish') await publishScopeConfiguration(user.id,String(form.get('id')),String(form.get('checksum')),reason)
    else throw new ZodError([])
  } catch(error) {
    if(error instanceof ZodError) redirect(path+'?result=invoer')
    if(error instanceof ProviderServiceError || error instanceof MarketplaceServiceError) {
      redirect(path+'?result='+(error.code==='ACCESS_DENIED'?'toegang':'controle'))
    }
    throw error
  }
  revalidatePath(path);revalidatePath('/beheer/marktplaats')
  redirect(path+'?result=opgeslagen')
}
