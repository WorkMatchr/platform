import Link from 'next/link'
import { randomUUID } from 'node:crypto'
import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/authorization'
import { scopeFoundationDashboard } from '@/lib/marketplace/scope-foundation'
import { scopeReference } from '@/lib/marketplace/assignment-scope'
import { MarketplaceServiceError } from '@/lib/marketplace/marketplace-errors'
import { Section } from '@/components/layout/section'
import { Card } from '@/components/ui/card'
import { FoundationForm } from './form'

export const metadata = { title: 'Canonieke scopegrondslag | WorkMatchr' }
export default async function FoundationPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const user = await requireUser('/beheer/marktplaats/scopeconfiguraties/grondslag')
  const data = await scopeFoundationDashboard(user.id).catch(error => {
    if (error instanceof MarketplaceServiceError && error.code === 'ACCESS_DENIED') notFound()
    throw error
  })
  const { result } = await searchParams
  const published = data.versions.some(v => v.status === 'PUBLISHED')
  return <Section spacing="compact">
    <Link href="/beheer/marktplaats/scopeconfiguraties">Terug naar scopeconfiguraties</Link>
    <h1 className="text-2xl font-semibold">Canonieke scopegrondslag</h1>
    {result === 'opgeslagen' && <p role="status">Uw handeling is vastgelegd. Hieronder staat de actuele publicatiestatus.</p>}
    <Card>
      <h2 className="text-xl font-semibold">{scopeReference}</h2>
      <p>Inhoudelijk vastgesteld door de Product Owner op 4 december 2026. Catalogus: QUALIFICATION. Code: STANDARD_SERVICE_SCOPE.</p>
      <p>Deze grondslag geldt uitsluitend voor afzonderlijk gekoppelde, gepubliceerde diensten. Gevraagde en verplichte deskundigheden blijven gelden. Zelfverklaring is toegestaan zonder een afzonderlijk verplicht individueel kwalificatiedossier of aanvullende individuele geldigheids- of beroepsaansprakelijkheidseisen vanuit deze grondslag.</p>
      <p>Alle overige wettelijke, contractuele, organisatorische en veiligheidscontroles blijven gelden. Onduidelijke opdrachten vereisen bevoegde scopebeoordeling. Deze publicatie keurt geen opdracht of organisatie goed en start geen matching.</p>
      <p>Voorbereiden en beoordelen vereisen beoordelaarsrechten. Een andere bevoegde persoon beoordeelt het concept. Publiceren is een afzonderlijke handeling met publicatierechten; de voorbereider mag niet publiceren.</p>
      {published ? <p>Er bestaat al een gepubliceerde kwalificatiecatalogus. Deze beperkte route vervangt geen bestaande versie. Controleer de grondslag bij scopeconfiguraties.</p> : data.canReview ? <FoundationForm mode="prepare" requestId={randomUUID()}/> : <p>Voor een nieuw concept zijn beoordelaarsrechten nodig. Vraag een bevoegde platformbeheerder.</p>}
    </Card>
    <h2 className="text-xl font-semibold">Versies en besluiten</h2>
    {data.versions.map(v => {
      const events = data.events.filter(e => e.entityId === v.id)
      const prepared = events.find(e => e.action === 'SCOPE_FOUNDATION_PREPARED')
      const reviewed = events.find(e => e.action === 'SCOPE_FOUNDATION_REVIEWED')
      const approved = (reviewed?.metadata as { approved?: boolean } | undefined)?.approved === true
      const independent = prepared && prepared.actorUserId !== user.id
      return <Card key={v.id}>
        <h3>Versie {v.version} — {v.status === 'PUBLISHED' ? 'Gepubliceerd' : v.status === 'RETIRED' ? 'Historisch' : reviewed ? approved ? 'Goedgekeurd, nog niet gepubliceerd' : 'Afgewezen' : 'Ter beoordeling'}</h3>
        <ul>{v.terms.map(t => <li key={t.id}>{t.label}</li>)}</ul>
        <details><summary>Integriteitsbewijs en audit</summary><p className="break-all">SHA-256: {v.checksum ?? 'Ontbreekt'}</p><ul>{events.map(e => <li key={e.id}>{e.createdAt.toISOString()} · {e.action} · Actor {e.actorUserId} · {e.reason}</li>)}</ul></details>
        {v.status === 'DRAFT' && independent && v.checksum && !published && (!reviewed && data.canReview ? <FoundationForm mode="review" id={v.id} checksum={v.checksum}/> : approved && data.canPublish ? <FoundationForm mode="publish" id={v.id} checksum={v.checksum}/> : null)}
      </Card>
    })}
  </Section>
}
