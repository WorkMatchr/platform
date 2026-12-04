'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { ZodError } from 'zod'
import { requireUser } from '@/lib/authorization'
import { prepareScopeFoundation, reviewScopeFoundation, publishScopeFoundation, isFoundationWriteConflict } from '@/lib/marketplace/scope-foundation'
import { MarketplaceServiceError } from '@/lib/marketplace/marketplace-errors'
import { ProviderServiceError } from '@/lib/providers/provider-errors'

const path = '/beheer/marktplaats/scopeconfiguraties/grondslag'
export async function foundationAction(_previous: { error: string }, form: FormData): Promise<{ error: string }> {
  const user = await requireUser(path)
  try {
    const action = form.get('action')
    const reason = String(form.get('reason') ?? '')
    const id = String(form.get('id') ?? '')
    const checksum = String(form.get('checksum') ?? '')
    if (action === 'prepare') await prepareScopeFoundation(user.id, {
      decisionReference: form.get('decisionReference'), decisionDate: form.get('decisionDate'),
      acknowledged: form.get('acknowledged') === 'yes', reason, requestId: form.get('requestId'),
    })
    else if (action === 'approve' || action === 'reject') await reviewScopeFoundation(user.id, id, checksum, action === 'approve', reason)
    else if (action === 'publish') await publishScopeFoundation(user.id, id, checksum, reason)
    else return { error: 'Deze handeling is niet beschikbaar. Heropen het formulier.' }
  } catch (error) {
    if (error instanceof ZodError) return { error: 'Controleer de besluitreferentie V3.0-LAUNCH-01, de bevestiging en een motivering van 10 tot 500 tekens. Er is niets gepubliceerd.' }
    if (error instanceof MarketplaceServiceError) return { error: error.code === 'ACCESS_DENIED' ? 'U heeft geen toegang tot deze beheerhandeling. Vraag een bevoegde platformbeheerder.' : error.message }
    if (error instanceof ProviderServiceError) return { error: 'Uw actuele beoordelaars- of publicatierechten ontbreken. Vraag een bevoegde platformbeheerder.' }
    if (isFoundationWriteConflict(error)) return { error: 'Een andere beheerhandeling liep gelijktijdig. Er is niets gedeeltelijk opgeslagen. Dien dezelfde handeling opnieuw in.' }
    throw error
  }
  revalidatePath(path)
  revalidatePath('/beheer/marktplaats/scopeconfiguraties')
  redirect(path + '?result=opgeslagen')
}
