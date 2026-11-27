import Link from 'next/link'
import { saveProviderProfileAction } from '../actions'
import { ProviderPageHeader } from '@/components/providers/provider-page-header'
import { ProviderProfileForm } from '@/components/providers/provider-profile-form'
import { Card } from '@/components/ui/card'
import { requireProviderDossierContext } from '@/lib/providers/provider-onboarding-context'
import { getProviderProfileEditor } from '@/lib/providers/provider-decision-profile-service'
import { getProviderDossierDashboard } from '@/lib/providers/provider-dossier-query-service'

function SummaryList({ values, empty }: { values: string[]; empty: string }) {
  return values.length > 0
    ? <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-text-secondary">{Array.from(new Set(values)).map((value) => <li key={value}>{value}</li>)}</ul>
    : <p className="mt-3 text-sm text-text-secondary">{empty}</p>
}

export default async function ProviderProfilePage() {
  const context = await requireProviderDossierContext('/aanbiedersdossier/profiel')
  const dashboard = await getProviderDossierDashboard(context.user.id, context.providerProfileId)
  const profile = await getProviderProfileEditor(context.user.id, context.providerProfileId)
  const editable = context.canManage
    && dashboard.completeness.editableSections.includes('ORGANIZATION')
    && dashboard.completeness.editableSections.includes('CAPABILITIES')
  const readOnlyMessage = context.canManage
    ? 'Dit onderdeel kan tijdens de huidige beoordeling niet worden gewijzigd.'
    : 'Dit onderdeel is alleen-lezen. Een eigenaar of beheerder kan wijzigingen uitvoeren.'
  const services = profile.capabilities.flatMap(({ serviceTerm, specialismTerm }) => {
    if (!serviceTerm) return []
    return [[serviceTerm.label, specialismTerm?.label].filter(Boolean).join(' · ')]
  })
  const specialisms = profile.capabilities.map((capability) => capability.specialismTerm?.label).filter((label): label is string => Boolean(label))
  const sectorExperience = profile.sectors.map((sector) => sector.sectorTerm.label)
  const workAreas = profile.workAreas.map((area) => area.regionTerm.label)

  return <>
    <ProviderPageHeader
      title="Bedrijfspresentatie (optioneel)"
      description="Presenteer uw organisatie gestructureerd binnen een geldige opdrachtrelatie. Beschikbaarheid en planning bespreekt u pas bij een concrete reactie."
      readOnly={!editable}
      readOnlyMessage={readOnlyMessage}
    />
    <div className="min-w-0 space-y-6">
        <Card><h2 className="mb-5 text-lg font-bold">Introductie, omschrijving en werkwijze</h2>{editable ? <ProviderProfileForm action={saveProviderProfileAction} version={profile.version} shortIntroduction={profile.shortIntroduction} description={profile.description} workingMethod={profile.workingMethod} /> : <p className="text-text-secondary">Deze profielgegevens zijn nu alleen-lezen.</p>}</Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card><h2 className="font-bold">Diensten</h2><SummaryList values={services} empty="Nog geen diensten toegevoegd." /></Card>
          <Card><h2 className="font-bold">Specialismen</h2><SummaryList values={specialisms} empty="Nog geen specialismen toegevoegd." /></Card>
          <Card><h2 className="font-bold">Sectorervaring</h2><SummaryList values={sectorExperience} empty="Nog geen sectorervaring toegevoegd." /></Card>
          <Card><h2 className="font-bold">Werkgebied</h2><SummaryList values={workAreas} empty="Nog geen werkgebied toegevoegd." /></Card>
        </div>

        <Link href="/aanbiedersdossier/diensten-en-ervaring" className="inline-flex min-h-11 items-center font-semibold text-brand underline">Mijn dienstverlening bekijken en beheren</Link>

    </div>
  </>
}
