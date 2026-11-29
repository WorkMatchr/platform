import { OrganizationOnboardingSteps } from '@/components/providers/organization-onboarding-steps'
import type { Metadata } from 'next'
import { createOrganizationAction } from '@/app/organisatie/actions'
import { OrganizationForm } from '@/components/organizations/organization-form'
import { Card } from '@/components/ui/card'
import { Heading } from '@/components/ui/heading'
import { Text } from '@/components/ui/text'
import { Section } from '@/components/layout/section'
import { requireUser } from '@/lib/authorization'
import { redirect } from 'next/navigation'
import { organizationTypeForAccountType } from '@/lib/account-types/account-type-policy'
import { getOrganizationSectorOptions } from '@/lib/organizations/organization-sector-options'

export const metadata: Metadata = { title: 'Organisatie aanmaken | WorkMatchr' }

export default async function NewOrganizationPage() {
  const user = await requireUser()
  if (!user.accountType) redirect('/account')
  const sectors = await getOrganizationSectorOptions()
  const professional = user.accountType === 'PROFESSIONAL'
  return <Section spacing="compact" containerSize="narrow"><div className="mb-8"><Heading as="h1" size="h2">{professional ? 'Uw organisatie' : 'Vertel ons over uw organisatie'}</Heading><Text className="mt-3 max-w-2xl text-text-secondary">{professional ? 'Vier onderdelen maken uw bedrijfsprofiel compleet. Begin met uw bedrijfsgegevens; daarna kiest u sectoren, diensten en werkgebieden.' : 'Met deze gegevens richten wij uw WorkMatchr-omgeving in. Verplichte velden zijn gemarkeerd met een ster.'}</Text></div>{professional && <div className="mb-6"><OrganizationOnboardingSteps organizationExists={false} /></div>}<Card id="bedrijfsgegevens"><OrganizationForm action={createOrganizationAction} fixedOrganizationType={organizationTypeForAccountType(user.accountType)} mode="create" sectors={sectors} /></Card></Section>
}
