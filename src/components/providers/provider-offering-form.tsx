'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { catalogRow, offeringChanges, type Offering, type OfferingRow, type OfferingValues } from '@/lib/providers/provider-offering'

const field = 'block mt-1 w-full min-w-0 max-w-full rounded-control border border-border bg-surface p-2'
type Save = (profileId: string, input: unknown) => Promise<{ data?: Offering; error?: string }>

export function ProviderOfferingForm({ initial, save }: { initial: Offering; save: Save }) {
  const [base, setBase] = useState(initial)
  const [rows, setRows] = useState(initial.rows)
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [specialismSearch, setSpecialismSearch] = useState('')
  const [serviceId, setServiceId] = useState(initial.services[0]?.id ?? '')
  const update = (key: string, patch: Partial<OfferingValues>) => {
    setRows(current => {
      const target = current.find(row => row.key === key)
      const targetCode = base.areas?.find(area => area.id === target?.termId)?.code
      return current.map(row => {
        if (row.key === key) return { ...row, ...patch }
        if (target?.kind === 'area' && patch.selected && row.kind === 'area') {
          const code = base.areas?.find(area => area.id === row.termId)?.code
          if (row.termId === target.termId || (code && targetCode && code !== 'REMOTE' && targetCode !== 'REMOTE' &&
            (code === 'NATIONWIDE' || targetCode === 'NATIONWIDE'))) return { ...row, selected: false }
        }
        return row
      })
    })
    setError('')
    setMessage('')
  }
  const submit = () => {
    setError('')
    setMessage('')
    const changes = offeringChanges(base.rows, rows)
    if (!changes.length) { setMessage('Er zijn geen wijzigingen om op te slaan.'); return }
    if (changes.some(row => row.kind === 'service' && row.selected && !row.termId && !row.specialismId)) {
      setError('Koppel eerst een dienst voordat u het bestaande specialisme weghaalt.')
      return
    }
    startTransition(async () => {
      try {
        const result = await save(base.profileId, { version: base.version, changes })
        if (result.data) {
          setBase(result.data)
          setRows(result.data.rows)
          setMessage('Uw dienstverlening en werkgebied zijn opgeslagen.')
        } else setError(result.error ?? 'Opslaan is niet gelukt.')
      } catch {
        setError('Opslaan kon niet worden bevestigd. Controleer de laatste stand door het profiel opnieuw te openen.')
      }
    })
  }

  function renderRow(row: OfferingRow, editable: boolean) {
    const patch = (values: Partial<OfferingValues>) => update(row.key, values)
    const original = base.rows.find(item => item.key === row.key)
    return <div key={row.key} id={row.key + '-row'} className="min-w-0 rounded-control border border-border p-3">
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" checked={row.selected} onChange={event => patch({ selected: event.target.checked })} />
        <span className="break-words">{row.label}</span>
      </label>
      {row.recordId && !original?.selected && <p className="text-sm text-text-secondary">Gearchiveerd{editable ? ' · selecteer om te herstellen' : ''}</p>}
      {row.selected && <div className="mt-2 space-y-3">
        {row.kind === 'sector' || row.kind === 'area' ? <label className="block text-sm">{row.kind === 'sector' ? 'Jaren ervaring (optioneel)' : 'Maximale reisafstand in km (optioneel)'}
          <input type="number" min="0" max={row.kind === 'sector' ? 80 : 1000} step="1" className={field} value={row.years ?? ''}
            onChange={event => patch({ years: event.target.value === '' ? null : event.target.valueAsNumber })} />
        </label> : <>
          {row.recordId && !original?.termId && <label className="block text-sm">Dienst koppelen
            <select className={field} value={row.termId ?? ''} onChange={event => patch({ termId: event.target.value || null })}>
              <option value="">Nog geen dienst gekoppeld</option>
              {base.services.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>}
          {row.specialismId && <p className="text-sm">{row.specialismLabel ?? base.specialisms.find(term => term.id === row.specialismId)?.label}</p>}
        </>}
        {row.verification && <p className="text-sm text-text-secondary">Laatst opgeslagen beoordeling · {row.verification}</p>}
      </div>}
    </div>
  }

  return <form className="space-y-5" onSubmit={event => { event.preventDefault(); submit() }}>
    {(['service', 'sector', 'area'] as const).map(kind => {
      const sector = kind === 'sector'
      const title = sector ? 'Sectorervaring' : kind === 'service' ? 'Diensten en specialismen' : 'Werkgebied'
      const editable = sector ? base.editSectors : kind === 'service' ? base.editServices : Boolean(base.editArea)
      const options = sector ? base.sectors : kind === 'service' ? base.services : (base.areas ?? [])
      const visible = rows.filter(row => row.kind === kind && (editable || row.selected))
      return <Card key={kind} id={sector ? 'sectoren' : kind === 'service' ? 'diensten' : 'werkgebied'} className="min-w-0">
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-1 text-text-secondary">{sector ? 'In welke branches heeft uw organisatie ervaring?' : kind === 'service' ? 'Welke diensten en specialismen biedt uw organisatie aan?' : 'Waar wilt u opdrachten uitvoeren? Kies één of meer werkgebieden.'}</p>
        {!options.length && <p className="mt-3 text-sm">De catalogus voor {title.toLowerCase()} bevat momenteel geen beschikbare keuzes.</p>}
        {!editable && <p className="mt-2 text-sm">{visible.length ? 'Alleen-lezen.' : 'Er zijn nog geen keuzes vastgelegd.'}</p>}
        <fieldset disabled={!editable || pending} className="mt-4 min-w-0">
          <legend className="sr-only">{title}</legend>
          <div className="grid min-w-0 items-start gap-3 sm:grid-cols-2">{kind === 'service' ? <>
            {base.services.filter(service => editable || rows.some(row => row.kind === 'service' && row.termId === service.id && row.selected)).map(service => {
              const linked = rows.filter(row => row.kind === 'service' && row.termId === service.id)
              const selected = linked.some(row => row.selected)
              return <div key={service.id} className="rounded-control border border-border p-3">
                <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={selected} onChange={event => {
                  const checked = event.target.checked
                  setRows(current => {
                    if (!checked) return current.map(row => row.kind === 'service' && row.termId === service.id ? { ...row, selected: false } : row)
                    const existing = current.find(row => row.kind === 'service' && row.termId === service.id && !row.specialismId)
                    return existing ? current.map(row => row.key === existing.key ? { ...row, selected: true } : row) : [...current, { ...catalogRow('service', service), selected: true }]
                  }); setError(''); setMessage('')
                }} />{service.label}</label>
                {linked.filter(row => row.selected && row.specialismId).map(row => <p key={row.key} className="text-sm text-text-secondary">{row.specialismLabel ?? base.specialisms.find(term => term.id === row.specialismId)?.label}</p>)}
              </div>
            })}
            {visible.filter(row => !base.services.some(service => service.id === row.termId)).map(row => renderRow(row, editable))}
          </> : visible.map(row => renderRow(row, editable))}</div>
          {kind === 'service' && <div className="mt-5 space-y-3">
            <label className="block font-semibold">Dienst voor specialismen
              <select className={field} value={serviceId} onChange={event => setServiceId(event.target.value)}>
                {base.services.map(service => <option key={service.id} value={service.id}>{service.label}</option>)}
              </select>
            </label>
            <label className="block font-semibold">Specialismen zoeken
              <input type="search" className={field} value={specialismSearch} onChange={event => setSpecialismSearch(event.target.value)} />
            </label>
            <fieldset className="max-h-72 overflow-y-auto rounded-control border border-border p-3">
              <legend className="font-semibold">Specialismen (meerdere keuzes)</legend>
              {base.specialisms.filter(term => term.label.toLocaleLowerCase('nl').includes(specialismSearch.toLocaleLowerCase('nl'))).map(term => {
                const selected = rows.some(row => row.kind === 'service' && row.termId === serviceId && row.specialismId === term.id && row.selected)
                return <label key={term.id} className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" checked={selected} onChange={event => {
                    const checked = event.target.checked
                    setRows(current => {
                      const existing = current.find(row => row.kind === 'service' && row.termId === serviceId && row.specialismId === term.id)
                      if (existing) return current.map(row => row.key === existing.key ? { ...row, selected: checked } : row)
                      const service = base.services.find(item => item.id === serviceId)
                      if (!checked || !service) return current
                      return [...current, { ...catalogRow('service', service), key: `specialism-${service.id}-${term.id}`, selected: true, specialismId: term.id, specialismLabel: term.label }]
                    })
                    setError(''); setMessage('')
                  }} />{term.label}
                </label>
              })}
            </fieldset>
          </div>}

        </fieldset>
      </Card>
    })}
    {error && <p role="alert" className="font-semibold">{error}</p>}
    <p role="status" aria-live="polite" className="empty:hidden">{message}</p>
    {(base.editSectors || base.editServices || base.editArea) && <Button type="submit" loading={pending}>Wijzigingen opslaan</Button>}
  </form>
}
