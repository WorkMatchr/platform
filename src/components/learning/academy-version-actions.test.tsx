// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
it('requires all six quality checks and a reason; records no client supplied reviewer', async () => {
  actions.review.mockResolvedValue({ ok: true })
  render(<AcademyVersionActions {...props} state="REVIEW" />)
  const button = screen.getByRole('button', { name: 'Vrijgeven als nieuwe versie' }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Onderbouwing van uw besluit'), { target: { value: 'Synthetische controle van alle kwaliteitscriteria.' } })
  const checks = screen.getAllByRole('checkbox'); expect(checks).toHaveLength(6)
  for (const check of checks.slice(0, 5)) fireEvent.click(check)
  expect(button.disabled).toBe(true)
  fireEvent.click(checks[5]); expect(button.disabled).toBe(false)
  fireEvent.click(checks[1]); expect(button.disabled).toBe(true)
  fireEvent.click(checks[1]); fireEvent.click(button)
  await waitFor(() => expect(actions.review).toHaveBeenCalledOnce())
  expect(actions.review.mock.calls[0].slice(0, 3)).toEqual(['synthetic', 2, 'APPROVED'])
  expect(actions.review.mock.calls[0][4]).toMatchObject({ model: 'INTERNAL_QUALITY_V1', decision: 'AKKOORD', checks: { legalCurrency: true } })
})
it('never offers delete, undo or publication for an internally released version', () => {
  render(<AcademyVersionActions {...props} state="APPROVED" />)
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.getByText(/Deze versie is intern vastgesteld/)).toBeTruthy()
})
