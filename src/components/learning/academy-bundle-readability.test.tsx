// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AcademyBundleEditor } from './academy-bundle-editor'
import { validateAcademyBundle } from '@/lib/learning/academy-content-standard'
import manifest from '@/lib/learning/academy-review-transfer-manifest.json'
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock('@/app/platformbeheer/academy/cursussen/actions', () => ({ saveCourse: vi.fn(), prepareCourseRevision: vi.fn() }))
afterEach(cleanup)

it.each(manifest.files)('keeps all existing $file content readable without enabling editing', ({ file }) => {
  const bundle = validateAcademyBundle(JSON.parse(readFileSync(file, 'utf8')))
  render(<AcademyBundleEditor initial={bundle} readOnly />)
  expect(screen.getByText('10 hoofdstukken · 50 eindtoetsvragen · 100 kennisbehoudvragen')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Conceptversie opslaan' })).toBeNull()
  expect(screen.getByText(/(?:Academy-certificaat van afronding|Certificaat RI&E in de praktijk)/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Onderdeel'), { target: { value: 'blocks' } })
  expect(screen.getByRole('group', { name: 'Geselecteerde cursusinhoud' }).querySelector('textarea')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))
  expect(screen.getByText(`Lessen en praktijkopdrachten: 2 van ${bundle.chapters[0].blocks.length}`)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Hoofdstuk'), { target: { value: '9' } })
  expect(screen.getByText(`Lessen en praktijkopdrachten: 1 van ${bundle.chapters[9].blocks.length}`)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Onderdeel'), { target: { value: 'exam' } })
  fireEvent.change(screen.getByLabelText('Hoofdstuk'), { target: { value: '9' } })
  fireEvent.click(screen.getByRole('button', { name: (name) => name.includes(bundle.examQuestions[49].questionText) }))
  expect(screen.getAllByText(bundle.examQuestions[49].questionText).length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: (name) => name.includes(bundle.examQuestions[49].questionText) }).getAttribute('aria-current')).toBe('true')
  fireEvent.change(screen.getByLabelText('Onderdeel'), { target: { value: 'questions' } })
  fireEvent.change(screen.getByLabelText('Hoofdstuk'), { target: { value: '9' } })
  expect(screen.getAllByText(bundle.chapters[9].questions[0].questionText).length).toBeGreaterThan(0)
})
