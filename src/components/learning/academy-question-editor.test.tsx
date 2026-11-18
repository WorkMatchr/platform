// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { AcademyBundleEditor } from './academy-bundle-editor'
import { validateAcademyBundle } from '@/lib/learning/academy-content-standard'
const actions = vi.hoisted(() => ({ save: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/platformbeheer/academy/cursussen/actions', () => ({ saveCourse: actions.save, prepareCourseRevision: vi.fn() }))
vi.mock('./academy-media-upload', () => ({ AcademyMediaUpload: () => null }))
afterEach(() => { cleanup(); vi.resetAllMocks() })
const bundle = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-003_COURSE_1.1-r07_DRAFT.json', 'utf8')))
it('finds all chapter questions by full text and exposes collapsed metadata without discarding it', () => {
  render(<AcademyBundleEditor initial={bundle} workingDraft id="draft" revision={1} />)
  for (const part of ['questions', 'exam', 'retention']) {
    fireEvent.change(screen.getByLabelText('Onderdeel'), { target: { value: part } })
    for (let h = 0; h < 10; h++) {
      fireEvent.change(screen.getByLabelText('Hoofdstuk'), { target: { value: String(h) } })
      const questions = part === 'questions' ? bundle.chapters[h].questions : (part === 'exam' ? bundle.examQuestions : bundle.retentionQuestions).filter(q => q.chapterNumber === h + 1)
      const nav = within(screen.getByRole('navigation', { name: 'Vragen per hoofdstuk' }))
      for (const q of questions) expect(nav.getByRole('button', { name: name => name.includes(q.questionText) })).toBeTruthy()
      const q = questions.at(-1)!
      fireEvent.click(nav.getByRole('button', { name: name => name.includes(q.questionText) }))
      expect((screen.getByLabelText('Vraagtekst') as HTMLTextAreaElement).value).toBe(q.questionText)
    }
  }
  for (const label of ['Didactische gegevens', 'Bronnen en inhoudscontrole', 'Technische informatie']) {
    const summary = screen.getByText(label); const details = summary.closest('details')!
    expect(details.open).toBe(false); fireEvent.click(summary); expect(details.open).toBe(true); fireEvent.click(summary); expect(details.open).toBe(false)
  }
}, 30000)
it.each(['SINGLE_CHOICE', 'MULTI_CHOICE'])('edits %s keys/options, saves and reopens with unchanged sources and metadata', async type => {
  actions.save.mockResolvedValue({ ok: true, id: 'draft', revision: 2 })
  const view = render(<AcademyBundleEditor initial={bundle} workingDraft id="draft" revision={1} />)
  fireEvent.change(screen.getByLabelText('Onderdeel'), { target: { value: 'exam' } })
  const q = bundle.examQuestions.find(q => q.type === type)!
  fireEvent.change(screen.getByLabelText('Hoofdstuk'), { target: { value: String(q.chapterNumber - 1) } })
  fireEvent.click(screen.getByRole('button', { name: name => name.includes(q.questionText) }))
  const choices = screen.getAllByRole(type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox').filter(el => el.getAttribute('aria-label')?.startsWith('Antwoord'))
  if (type === 'SINGLE_CHOICE') fireEvent.click(choices[1])
  else for (let i = 0; i < choices.length; i++) if ((choices[i] as HTMLInputElement).checked !== (i < 2)) fireEvent.click(choices[i])
  fireEvent.change(screen.getByLabelText('Antwoord 1', { exact: true }), { target: { value: q.options[0].text + ' Synthetische aanpassing.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Antwoord toevoegen' }))
  fireEvent.change(screen.getByLabelText('Antwoord 5', { exact: true }), { target: { value: 'Synthetische extra afleider voor de acceptatie.' } })
  expect((screen.getByRole('button', { name: 'Antwoord toevoegen' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Verwijder antwoord 5' }))
  fireEvent.click(screen.getByRole('button', { name: 'Vraag opslaan' }))
  await waitFor(() => expect(actions.save).toHaveBeenCalledOnce())
  const saved = actions.save.mock.calls[0][0]
  const edited = saved.examQuestions.find((x: typeof q) => x.code === q.code)
  expect(edited.correctAnswer).toEqual(type === 'SINGLE_CHOICE' ? [q.options[1].value] : q.options.slice(0, 2).map(o => o.value))
  expect(edited.sourceIds).toEqual(q.sourceIds); expect(edited.learningObjective).toBe(q.learningObjective); expect(saved.sources).toEqual(bundle.sources)
  view.unmount(); render(<AcademyBundleEditor initial={saved} workingDraft id="draft" revision={2} />)
  fireEvent.change(screen.getByLabelText('Onderdeel'), { target: { value: 'exam' } })
  fireEvent.change(screen.getByLabelText('Hoofdstuk'), { target: { value: String(q.chapterNumber - 1) } })
  fireEvent.click(screen.getByRole('button', { name: name => name.includes(q.questionText) }))
  expect((screen.getByLabelText('Antwoord 1', { exact: true }) as HTMLTextAreaElement).value).toBe(edited.options[0].text)
})

it('keeps the lesson prompt synchronized and rejects a forged mismatching prompt', async () => {
  actions.save.mockResolvedValue({ ok:true,id:'draft',revision:2 })
  render(<AcademyBundleEditor initial={bundle} id="draft" workingDraft revision={1} />)
  fireEvent.change(screen.getByLabelText('Onderdeel'),{target:{value:'questions'}})
  const q=bundle.chapters[0].questions[0];const text=q.questionText+' Synthetische verduidelijking.'
  fireEvent.change(screen.getByLabelText('Vraagtekst'),{target:{value:text}})
  fireEvent.click(screen.getByRole('button',{name:'Vraag opslaan'}))
  await waitFor(()=>expect(actions.save).toHaveBeenCalledOnce())
  const saved=actions.save.mock.calls[0][0]
  expect(saved.chapters[0].blocks.find((b:{questionCode?:string})=>b.questionCode===q.code).data.prompt).toBe(text)
  const forged=structuredClone(saved);forged.chapters[0].questions[0].questionText+=' Niet gekoppeld.'
  expect(()=>validateAcademyBundle(forged)).toThrow('ACADEMY_BLOCK_QUESTION_TEXT_MISMATCH')
})
