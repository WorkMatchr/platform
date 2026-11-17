// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AcademyVersionActions } from './academy-version-actions'
const actions = vi.hoisted(() => ({ remove: vi.fn(), review: vi.fn(), refresh: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: actions.refresh, push: actions.push }) }))
vi.mock('@/app/platformbeheer/academy/cursussen/lifecycle-actions', () => ({ removeCourseDraft: actions.remove, reviewCourseInternally: actions.review }))
afterEach(() => { cleanup(); vi.resetAllMocks() })
const props = { id: 'synthetic', revision: 2, state: 'DRAFT', title: 'Synthetisch concept 1.1' }

it('requires explicit confirmation, supports cancel, and submits a double click only once', async () => {
  actions.remove.mockResolvedValue({ ok: true })
  render(<AcademyVersionActions {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Concept verwijderen' }))
  expect(actions.remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Annuleren' }))
  expect(screen.queryByRole('button', { name: 'Ja, concept verwijderen' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Concept verwijderen' }))
  const button = screen.getByRole('button', { name: 'Ja, concept verwijderen' })
  fireEvent.click(button); fireEvent.click(button)
  await waitFor(() => expect(actions.remove).toHaveBeenCalledTimes(1))
  expect(actions.remove).toHaveBeenCalledWith('synthetic', 2, true)
  expect(actions.push).toHaveBeenCalledWith('/platformbeheer/academy/cursussen')
})
it('keeps approval disabled while a discipline is open, rejected, or not explicitly confirmed', async () => {
  actions.review.mockResolvedValue({ ok: true })
  render(<AcademyVersionActions {...props} state="REVIEW" />)
  const button = screen.getByRole('button', { name: 'Vrijgeven als nieuwe versie' }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Onderbouwing van uw besluit'), { target: { value: 'Uitsluitend synthetische goedkeuring.' } })
  for (const discipline of ['Vakinhoudelijk', 'Juridisch', 'Toetskundig']) {
    const group = within(screen.getByRole('group', { name: `${discipline} oordeel` }))
    fireEvent.change(group.getByLabelText(`${discipline}: naam bevoegde beoordelaar`), { target: { value: 'Synthetische beoordelaar' } })
    fireEvent.change(group.getByLabelText(`${discipline}: datum`), { target: { value: '2026-11-01' } })
    fireEvent.change(group.getByLabelText(`${discipline}: dossierverwijzing`), { target: { value: 'TEST ONLY — aftekening voor synthetische proef' } })
    fireEvent.change(group.getByLabelText(`${discipline}: besluit`), { target: { value: 'AKKOORD' } })
  }
  expect(button.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox'))
  expect(button.disabled).toBe(false)
  const legal = within(screen.getByRole('group', { name: 'Juridisch oordeel' })).getByLabelText('Juridisch: besluit')
  fireEvent.change(legal, { target: { value: 'HERZIEN' } })
  expect(button.disabled).toBe(true)
  fireEvent.change(legal, { target: { value: 'AKKOORD' } })
  fireEvent.click(button)
  await waitFor(() => expect(actions.review).toHaveBeenCalledOnce())
  expect(actions.review.mock.calls[0].slice(0, 3)).toEqual(['synthetic', 2, 'APPROVED'])
  expect(actions.review.mock.calls[0][4]).toMatchObject({ confirmed: true, legal: { decision: 'AKKOORD' } })
})
it('never offers delete, undo or publication for an internally released version', () => {
  render(<AcademyVersionActions {...props} state="APPROVED" />)
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.getByText(/Deze versie is intern vastgesteld/)).toBeTruthy()
})
