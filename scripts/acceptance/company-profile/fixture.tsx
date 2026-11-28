import { LogoManager } from '../../../src/components/organizations/logo-manager'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ProviderOfferingForm } from '../../../src/components/providers/provider-offering-form'
import { catalogRow, type Offering } from '../../../src/lib/providers/provider-offering'
import '../../../src/app/globals.css'
const services = [{ id: 'service', label: 'Veiligheidsadvies' }]
const areas = [{ id: 'utrecht', label: 'Utrecht', code: 'UTRECHT' }, { id: 'gelderland', label: 'Gelderland', code: 'GELDERLAND' }, { id: 'national', label: 'Heel Nederland', code: 'NATIONWIDE' }]
const sectors = [{ id: 'industry', label: 'Industrie' }]
const empty: Offering = { profileId: 'synthetic', version: 1, services, sectors, areas, specialisms: [{ id: 'machine', label: 'Machineveiligheid' }, { id: 'fire', label: 'Brandveiligheid' }], editArea: true, editServices: true, editSectors: true, rows: [...services.map(x => catalogRow('service', x)), ...areas.map(x => catalogRow('area', x)), ...sectors.map(x => catalogRow('sector', x))] }
const initial: Offering = JSON.parse(localStorage.getItem('synthetic-profile') ?? 'null') ?? empty
const readonly = new URLSearchParams(location.search).has('readonly')
createRoot(document.getElementById('root')!).render(<main className="mx-auto max-w-5xl p-4"><h1>Bedrijfsprofiel</h1><ProviderOfferingForm initial={readonly ? { ...initial, editArea: false, editServices: false, editSectors: false } : initial} save={async (_profile, raw) => {
 const input = raw as { changes: Array<Offering['rows'][number]> }
 const data: Offering = JSON.parse(localStorage.getItem('synthetic-profile') ?? 'null') ?? empty
 for (const change of input.changes) {
  const row = data.rows.find(row => change.recordId ? row.recordId === change.recordId : row.termId === change.termId && row.specialismId === change.specialismId)
  if (row) Object.assign(row, change, { recordId: row.recordId ?? `saved-${data.version++}` })
  else data.rows.push({ ...change, key: `saved-${data.version++}`, recordId: `id-${data.version}`, label: services[0].label })
 }
 localStorage.setItem('synthetic-profile', JSON.stringify(data))
 return { data }
}} /><LogoManager uploadEnabled organization={{id:"synthetic",name:"Testorganisatie",logoStorageKey:null,logoWidth:null,logoHeight:null}} /></main>)
