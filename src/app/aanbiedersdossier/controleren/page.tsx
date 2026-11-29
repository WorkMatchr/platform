import { redirect } from 'next/navigation'
import { requireProviderDossierContext } from '@/lib/providers/provider-onboarding-context'
export default async function Page() { await requireProviderDossierContext(); redirect('/organisatie') }
