import { OrganizationOnboarding } from '@/components/providers/organization-onboarding'
import type { Metadata } from 'next'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Heading } from '@/components/ui/heading'
import { LinkButton } from '@/components/ui/link-button'
import { Section } from '@/components/layout/section'
import { OrganizationLogo } from '@/components/organizations/organization-logo'
import { requireOrganizationMembership } from '@/lib/organizations/organization-authorization'
import { canManageOrganization } from '@/lib/organizations/organization-policy'
import { organizationRoleLabels as roleLabels } from '@/lib/presentation/platform-labels'

export const metadata: Metadata = { title: 'Uw organisatie | WorkMatchr' }
const typeLabels = {
  CLIENT: 'Opdrachtgever',
  PROVIDER: 'Professional',
  BOTH: 'Opdrachtgever en professional',
  PLATFORM_OPERATOR: 'Platformorganisatie',
} as const
const statusLabels = { PENDING: 'In afwachting', ACTIVE: 'Actief', SUSPENDED: 'Geschorst', ARCHIVED: 'Gearchiveerd' } as const

export default async function OrganizationPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { activeMembership, user } = await requireOrganizationMembership()
  const organization = activeMembership.organization
  if (user.accountType === 'PROFESSIONAL' && organization.providerProfile && ['PROVIDER', 'BOTH'].includes(organization.organizationType)) return <Section spacing="compact"><OrganizationOnboarding profileId={organization.providerProfile.id} canManage={['OWNER', 'ADMIN'].includes(activeMembership.role)} /></Section>
  const location = organization.locations.find((item) => item.isPrimary) ?? organization.locations[0]
  const manageable = canManageOrganization(activeMembership.role, activeMembership.status, organization.status)
  const query = await searchParams
  const notice = query.aangemaakt === '1'
    ? 'Uw organisatie is aangemaakt.'
    : query.gewijzigd === '1'
      ? 'De organisatiegegevens zijn bijgewerkt.'
      : query.toegang === 'geen-aanbieder'
        ? 'De actieve organisatie heeft geen professionalprofiel. Kies een organisatie van professionals om het professionele profiel te openen.'
        : query.toegang === 'providerprofiel-ontbreekt'
          ? 'Voor deze organisatie ontbreekt het professionele profiel. Neem contact op met WorkMatchr voordat u professionals toevoegt.'
          : query.toegang
            ? 'Deze organisatieactie is niet toegestaan.'
            : null
  return <Section spacing="compact">
    <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-center gap-5">
        <OrganizationLogo name={organization.name} storageKey={organization.logoStorageKey} width={organization.logoWidth} height={organization.logoHeight} />
        <div><Badge variant={organization.status === 'ACTIVE' ? 'success' : 'neutral'}>{statusLabels[organization.status]}</Badge><Heading as="h1" size="h2" className="mt-3">{organization.name}</Heading>{organization.tradeName && <p className="mt-1 text-text-secondary">Handelsnaam: {organization.tradeName}</p>}</div>
      </div>
      <div className="flex flex-wrap gap-3">{manageable && <LinkButton href="/organisatie/profiel">Organisatiegegevens wijzigen</LinkButton>}{manageable && <LinkButton href="/organisatie/gebruikers" variant="outline">Gebruikers beheren</LinkButton>}</div>
    </div>
    {notice && <p role="status" className="mt-6 rounded-control bg-brand-primary-subtle p-3 text-brand-dark">{notice}</p>}
    <Card className="mt-8"><dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
      <Detail label="Type" value={typeLabels[organization.organizationType]} />
      <Detail label="Uw rol" value={roleLabels[activeMembership.role]} />
      <Detail label="KvK-nummer" value={organization.chamberOfCommerceNumber} />
      <Detail label="Website" value={organization.website} link />
      <Detail label="Telefoon" value={organization.phone} />
      <Detail label="Algemeen e-mailadres" value={organization.generalEmail} />
      <Detail label="Aantal medewerkers" value={organization.employeeCount?.toLocaleString('nl-NL')} />
      <Detail label="Locatie" value={location ? `${location.addressLine}, ${location.postalCode} ${location.city}, ${location.countryCode}` : null} />
      <Detail label="Organisatiesectoren" value={organization.sectors.map((item) => item.sector.name).join(', ')} />
      {user.accountType === 'PROFESSIONAL' && organization.providerProfile && (organization.organizationType === 'PROVIDER' || organization.organizationType === 'BOTH') && <div>
        <dt className="text-sm font-semibold text-text-secondary">Professioneel profiel</dt>
        <dd className="mt-1"><LinkButton href="/aanbiedersdossier" variant="outline">Dossier en beoordelingsstatus bekijken</LinkButton></dd>
      </div>}
    </dl></Card>
  </Section>
}

function Detail({ label, value, link = false }: { label: string; value?: string | null; link?: boolean }) {
  return <div><dt className="text-sm font-semibold text-text-secondary">{label}</dt><dd className="mt-1 font-medium">{value ? link ? <a className="text-brand-primary-hover underline underline-offset-4" href={value} target="_blank" rel="noreferrer">{value}</a> : value : 'Niet ingevuld'}</dd></div>
}
