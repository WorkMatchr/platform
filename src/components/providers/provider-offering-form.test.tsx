// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ProviderOfferingForm } from './provider-offering-form'
import { catalogRow, type Offering } from '@/lib/providers/provider-offering'
afterEach(cleanup)
const service = { id: 'service', label: 'Veiligheidsadvies' }
const initial: Offering = { profileId: 'profile', version: 1, services: [service], specialisms: [{ id: 'one', label: 'Machineveiligheid' }, { id: 'two', label: 'Brandveiligheid' }], sectors: [], areas: [], editArea: true, editSectors: true, editServices: true, rows: [catalogRow('service', service)] }
it('zoekt en bewaart meerdere specialismen zonder dubbele selectie of leveringsvormen', async () => {
  const save = vi.fn().mockResolvedValue({ data: initial })
  render(<ProviderOfferingForm initial={initial} save={save} />)
  expect(screen.queryByText(/Leveringsvormen/)).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Machineveiligheid' }))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Brand' } })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Brandveiligheid' }))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
  const selected = screen.getByRole('checkbox', { name: 'Machineveiligheid' })
  fireEvent.click(selected); fireEvent.click(selected)
  fireEvent.click(screen.getByRole('button', { name: 'Wijzigingen opslaan' }))
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
  const changes = save.mock.calls[0][1].changes
  expect(changes).toHaveLength(2)
  expect(changes.map((row: { specialismId: string }) => row.specialismId).sort()).toEqual(['one', 'two'])
  expect(changes.every((row: { modes: string[] }) => row.modes.length === 0)).toBe(true)
})
it('bewaart historische leveringsvormen bij een andere wijziging', async () => {
  const saved = { ...initial, rows: [{ ...initial.rows[0], recordId: 'existing', selected: true, modes: ['REMOTE' as const] }] }
  const save = vi.fn().mockResolvedValue({ data: saved })
  render(<ProviderOfferingForm initial={saved} save={save} />)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Veiligheidsadvies' }))
  fireEvent.click(screen.getByRole('button', { name: 'Wijzigingen opslaan' }))
  await waitFor(() => expect(save).toHaveBeenCalled())
  expect(save.mock.calls[0][1].changes[0]).toMatchObject({ selected: false, recordId: 'existing', modes: ['REMOTE'] })
})
it('biedt een lid geen bewerkbare selecties aan', () => {
  render(<ProviderOfferingForm initial={{ ...initial, editServices: false, editArea: false, editSectors: false }} save={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Wijzigingen opslaan' })).toBeNull()
  expect(screen.getByRole('searchbox').closest('fieldset')?.disabled).toBe(true)
})

it('verbergt jaren en afstanden zonder historische waarden te verwijderen', async () => {
 const sector = { id: 'sector', label: 'Zorg' }, area = { id: 'region', code: 'DRENTHE', label: 'Drenthe' }
 const data = { ...initial, sectors: [sector], areas: [area], rows: [{ ...catalogRow('sector', sector), recordId: 'historic-sector', selected: true, years: 12 }, { ...catalogRow('area', area), recordId: 'historic-area', selected: true, years: 45 }] }
 const save = vi.fn().mockResolvedValue({ data })
 render(<ProviderOfferingForm initial={data} save={save} />)
 expect(screen.queryByRole('spinbutton')).toBeNull()
 fireEvent.click(screen.getByRole('checkbox', { name: 'Zorg' }))
 fireEvent.click(screen.getByRole('checkbox', { name: 'Drenthe' }))
 fireEvent.click(screen.getByRole('button', { name: 'Wijzigingen opslaan' }))
 await waitFor(() => expect(save).toHaveBeenCalledOnce())
 expect(save.mock.calls[0][1].changes.map((row: { years: number }) => row.years)).toEqual([12,45])
})
