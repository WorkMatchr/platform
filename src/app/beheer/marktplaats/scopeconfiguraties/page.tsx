import Link from 'next/link'
import { randomUUID } from 'node:crypto'
import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/authorization'
import { scopeConfigurationDashboard } from '@/lib/marketplace/scope-configuration'
import { MarketplaceServiceError } from '@/lib/marketplace/marketplace-errors'
import { scopeReference } from '@/lib/marketplace/assignment-scope'
import { Section } from '@/components/layout/section'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { scopeConfigurationAction } from './actions'
export const metadata={title:'Scopeconfiguraties | WorkMatchr'}
const messages:Record<string,string>={opgeslagen:'Uw besluit is vastgelegd.',invoer:'Controleer de diensten, grondslag, toestemming en geldigheidsdatums (met tijdzone).',toegang:'Voor deze handeling zijn de actuele beoordelaars- of publicatierechten vereist.',controle:'Deze versie kan niet worden verwerkt. Controleer de geldigheid, canonieke referenties, onafhankelijke beoordeling en bestaande publicatie. Maak bij gewijzigde of afgewezen inhoud een nieuw concept.'}
export default async function ScopeConfigurationsPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
  const user=await requireUser('/beheer/marktplaats/scopeconfiguraties')
  const data=await scopeConfigurationDashboard(user.id).catch(error=>{if(error instanceof MarketplaceServiceError&&error.code==='ACCESS_DENIED')notFound();throw error})
  const {result}=await searchParams
  const available=data.services.length>0&&data.references.length>0
  return <Section spacing="compact">
    <Link href="/beheer/marktplaats">Terug naar Marktplaatsbeheer</Link>
    <h1 className="text-2xl font-semibold">Scopeconfiguraties</h1>
    <Link href="/beheer/marktplaats/scopeconfiguraties/grondslag">Canonieke grondslag voorbereiden, beoordelen en publiceren</Link>
    <p>Leg vast voor welke diensten de bestaande scopevoorwaarden gelden. Een configuratie keurt geen afzonderlijke opdracht goed. Onduidelijke opdrachten blijven beoordeeld worden.</p>
    {result&&messages[result]&&<p role="status">{messages[result]}</p>}
    <Card><h2 className="text-xl font-semibold">Nieuw concept voorbereiden</h2>
      <p>Voorbereiden en beoordelen vereisen beoordelaarsrechten. Publiceren vereist publicatierechten. De voorbereider mag niet zelf goedkeuren of publiceren.</p>
      <p>Deze route ondersteunt uitsluitend de bestaande standaardgrondslag: {scopeReference}. Geen verplicht individueel kwalificatiedossier, zelfverklaring, geen afzonderlijke geldigheids- of beroepsaansprakelijkheidseis vanuit deze configuratie. Andere bestaande zakelijke en veiligheidscontroles blijven gelden.</p>
      {!available?<p role="status">Gepubliceerde canonieke diensten of de scopegrondslag ontbreken. Laat deze eerst via de bevoegde catalogusprocedure vaststellen. Hier worden geen referenties aangemaakt.</p>:<form action={scopeConfigurationAction} className="grid gap-4">
        <input type="hidden" name="action" value="prepare"/><input type="hidden" name="requestId" value={randomUUID()}/>
        <fieldset><legend>Diensten waarop dit besluit van toepassing is</legend>{data.services.map(t=><label key={t.id} className="block"><input type="checkbox" name="serviceTermId" value={t.id}/> {t.label}</label>)}</fieldset>
        <label>Gepubliceerde grondslag<select name="referenceTermId" required defaultValue=""><option value="">Kies de vastgestelde grondslag</option>{data.references.map(t=><option key={t.id} value={t.id}>{t.label} (versie {t.version.version})</option>)}</select></label>
        <label>Geldig vanaf (inclusief tijdzone)<input name="effectiveFrom" required placeholder="2026-12-10T09:00:00+01:00"/></label>
        <label>Geldig tot (inclusief tijdzone)<input name="effectiveUntil" required placeholder="2027-12-10T09:00:00+01:00"/></label>
        <label>Motivering en verwijzing naar het beleidsbesluit<textarea name="reason" required minLength={10} maxLength={500}/></label>
        <label><input type="checkbox" name="policyAcknowledged" value="yes" required/> Ik heb de genoemde voorwaarden voor deze diensten gecontroleerd en leg ze expliciet ter onafhankelijke beoordeling voor.</label>
        <Button type="submit">Concept vastleggen</Button>
      </form>}
    </Card>
    <h2 className="text-xl font-semibold">Versies en besluiten</h2>
    {!data.configs.length&&<p>Er zijn nog geen configuraties. Matching blijft geblokkeerd totdat een geldige configuratie is gepubliceerd.</p>}
    {data.configs.map(c=>{
      const events=data.events.filter(e=>e.entityId===c.id)
      const reviewed=events.find(e=>e.action==='SCOPE_CONFIG_REVIEWED')
      const approved=(reviewed?.metadata as {approved?:boolean}|undefined)?.approved
      return <Card key={c.id}><h3>Versie {c.version} — {c.status==='PUBLISHED'?'Gepubliceerd':c.status==='RETIRED'?'Historisch':reviewed?(approved?'Goedgekeurd, nog niet gepubliceerd':'Afgewezen'):'Ter beoordeling'}</h3>
        <p>Geldigheid: {c.effectiveFrom?.toISOString()??'Ontbreekt'} tot {c.effectiveUntil?.toISOString()??'Ontbreekt'}</p>
        <ul>{c.requirements.map(r=><li key={r.id}>{r.serviceTerm.label} — {r.requirementTerm.label}</li>)}</ul>
        <details><summary>Integriteitsbewijs en besluitregistratie</summary><p className="break-all">SHA-256: {c.checksum??'Ontbreekt'}</p><ul>{events.map(e=><li key={e.id}>{e.createdAt.toISOString()} · {e.action} · Actor {e.actorUserId} · {e.reason}</li>)}</ul></details>
        {c.status==='DRAFT'&&c.checksum&&(!reviewed||approved)&&<form action={scopeConfigurationAction} className="grid gap-3">
          <input type="hidden" name="id" value={c.id}/><input type="hidden" name="checksum" value={c.checksum}/>
          <label>Motivering besluit<textarea name="reason" required minLength={10} maxLength={500}/></label>
          {reviewed?<Button name="action" value="publish" type="submit">Goedgekeurde versie publiceren</Button>:<div><Button name="action" value="approve" type="submit">Goedkeuren</Button><Button name="action" value="reject" type="submit">Afwijzen</Button></div>}
        </form>}
      </Card>
    })}
  </Section>
}
