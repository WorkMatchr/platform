// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CertificateDesigner } from './certificate-designer'
const actions = vi.hoisted(() => ({ save: vi.fn(), push: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: actions.push, refresh: actions.refresh }) }))
vi.mock('@/app/platformbeheer/academy/certificaten/sjablonen/actions', () => ({ saveDesign: actions.save, duplicateDesign: vi.fn(), changeDesignState: vi.fn(), selectDesign: vi.fn() }))
afterEach(() => { cleanup(); vi.clearAllMocks() })
it('lets an authorized operator change text and save only a draft with publication still hidden', async () => {
  actions.save.mockResolvedValue({ok:true,id:'synthetic-design'})
  render(<CertificateDesigner data={{designs:[],courses:[],bindings:[]}} readOnly={false} allowPublication={false}/>)
  fireEvent.change(screen.getByLabelText('Sjabloonnaam'), {target:{value:'Aangepast proefsjabloon'}})
  fireEvent.change(screen.getByLabelText('Blok bewerken'), {target:{value:'title'}})
  fireEvent.change(screen.getByLabelText('Tekst',{exact:true}), {target:{value:'CERTIFICAAT VAN AFRONDING'}})
  fireEvent.click(screen.getByRole('button',{name:'Concept opslaan'}))
  await waitFor(() => expect(actions.save).toHaveBeenCalledTimes(1))
  expect(actions.save.mock.calls[0][0]).toMatchObject({name:'Aangepast proefsjabloon'})
  expect(actions.save.mock.calls[0][0].definition.elements.find((e:{id:string})=>e.id==='title').text).toBe('CERTIFICAAT VAN AFRONDING')
  expect(screen.queryByText('Review en publicatie')).toBeNull()
  expect(screen.getByLabelText('Standaard — Alle e-learnings').hasAttribute('disabled')).toBe(true)
})
it('retains the non-editable preview before the separate edit permission is activated', () => {
  render(<CertificateDesigner data={{designs:[],courses:[],bindings:[]}} readOnly allowPublication={false}/>)
  expect(screen.getByRole('group',{name:/Ontwerpinstellingen/}).hasAttribute('disabled')).toBe(true)
  expect(screen.getByText('U kunt dit sjabloon alleen bekijken. Bewerken is nog niet vrijgegeven.')).toBeTruthy()
})
