// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { validateAcademyBundle } from '@/lib/learning/academy-content-standard'
import { bundleHash } from '@/lib/learning/academy-bundle-authoring'
import CourseVersionPage from './[versionId]/page'

const state = vi.hoisted(() => ({ read: vi.fn(), push: vi.fn() }))
vi.mock('@/lib/authorization', () => ({ getCurrentUser: vi.fn(), requireUser: vi.fn() }))
vi.mock('@/components/learning/pilot-results', () => ({ PilotResults: () => <span>Pilotresultaten</span> }))
vi.mock('@/components/learning/course-discount-form', () => ({ CourseDiscountForm: () => <span>Kortingscode</span> }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: state.push, refresh: vi.fn() }) }))
vi.mock('@/lib/learning/academy-course-results', () => ({ readAcademyCourseIndex: async () => [], readAcademyCourseResults: state.read, readCourseReport: async () => [] }))
vi.mock('@/components/learning/academy-course-review', () => ({ AcademyCourseReview: () => <span>Publicatiecontrole</span> }))
vi.mock('@/components/learning/academy-media-upload', () => ({ AcademyMediaUpload: () => <span>Upload</span> }))
vi.mock('@/lib/maintenance/preview-isolation', () => ({ isPreviewInfrastructureAccepted: () => true }))
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.clearAllMocks() })

it.each([false, true])('shows only permitted draft actions when student runtime is closed (draft=%s)', async enabled => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false')
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
  vi.stubEnv('ACADEMY_COURSE_DRAFT_ENABLED', String(enabled))
  const bundle = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-001_COURSE_1.2-r07_DRAFT.json', 'utf8')))
  state.read.mockResolvedValue({ course: { code: 'WL-001', title: bundle.definition.title }, version: bundle.courseVersion,
    status: 'DRAFT', sourceMetadata: { bundle, bundleHash: bundleHash(bundle) }, chapters: [], enrollments: [], _count: { enrollments: 0 } })
  render(await CourseVersionPage({ params: Promise.resolve({ versionId: 'source' }), searchParams: Promise.resolve({}) }))
  expect(Boolean(screen.queryByRole('button', { name: 'Nieuwe conceptversie maken' }))).toBe(enabled)
  expect(Boolean(screen.queryByRole('button', { name: 'Conceptversie opslaan' }))).toBe(enabled)
  expect(screen.queryByText('Publicatiecontrole')).toBeNull()
  expect(screen.queryByText('Upload')).toBeNull()
  expect(state.read).toHaveBeenCalledWith('source', 1)
})

it.each(['DRAFT', 'REVIEW', 'APPROVED', 'REMOVED'])('shows the correct internal lifecycle at the actual course route: %s', async lifecycle => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false')
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
  vi.stubEnv('ACADEMY_COURSE_DRAFT_ENABLED', 'true')
  const bundle = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-001_COURSE_1.2-r07_DRAFT.json', 'utf8')))
  state.read.mockResolvedValue({ course: { code: 'WL-001', title: bundle.definition.title }, version: bundle.courseVersion,
    status: lifecycle === 'REMOVED' ? 'RETIRED' : 'DRAFT', sourceMetadata: { academy: bundle.definition, bundleHash: bundleHash(bundle), authoring: {
      content: bundle, hash: bundleHash(bundle), mutableDraft: true, revision: 2, state: lifecycle === 'REMOVED' ? 'RETIRED' : lifecycle,
      ...(lifecycle === 'REMOVED' ? { removedAt: '2026-11-17' } : {}),
    } }, chapters: [], enrollments: [], _count: { enrollments: 0 } })
  render(await CourseVersionPage({ params: Promise.resolve({ versionId: 'synthetic' }), searchParams: Promise.resolve({}) }))
  expect(Boolean(screen.queryByRole('button', { name: 'Concept verwijderen' }))).toBe(['DRAFT', 'REVIEW'].includes(lifecycle))
  expect(Boolean(screen.queryByRole('button', { name: 'Vrijgeven als nieuwe versie' }))).toBe(lifecycle === 'REVIEW')
  expect(Boolean(screen.queryByRole('button', { name: 'Ter beoordeling aanbieden' }))).toBe(lifecycle === 'DRAFT')
  expect(screen.queryByText('Publicatiecontrole')).toBeNull()
  expect(screen.queryByText('Kortingscode')).toBeNull()
  if (lifecycle === 'REMOVED') expect(screen.queryByRole('button', { name: 'Nieuwe conceptversie maken' })).toBeNull()
})
