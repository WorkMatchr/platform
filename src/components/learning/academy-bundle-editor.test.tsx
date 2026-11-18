// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { File as NodeFile } from 'node:buffer'
import { isExamAnswerCorrect, sanitizeExamQuestion, scoreExam } from '@/lib/learning/learning-exam-policy'
import { AcademyBundleEditor, AcademyBundleImport } from './academy-bundle-editor'
import { validateAcademyBundle } from '@/lib/learning/academy-content-standard'
const actions=vi.hoisted(()=>({save:vi.fn(),prepare:vi.fn(),push:vi.fn(),refresh:vi.fn()}))
vi.mock('next/navigation',()=>({useRouter:()=>({push:actions.push,refresh:actions.refresh})}))
vi.mock('@/app/platformbeheer/academy/cursussen/actions',()=>({saveCourse:actions.save,prepareCourseRevision:actions.prepare}))
vi.mock('./academy-media-upload',()=>({AcademyMediaUpload:()=> <span>Afbeelding uploaden</span>}))
afterEach(()=>{cleanup();vi.resetAllMocks()})
const files=['WL-001_COURSE_1.2_DRAFT.json','WL-002_COURSE_1.3_DRAFT.json','WL-003_COURSE_1.1_DRAFT.json']
describe('closed course administration: explicit new drafts', () => {
 it('hides lifecycle decisions while edited content is not saved', () => {
  const original = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-003_COURSE_1.1-r07_DRAFT.json', 'utf8')))
  render(<AcademyBundleEditor initial={original} id="draft" revision={1} workingDraft allowMediaUpload={false} versionActions={<button>Versiebesluit</button>} />)
  expect(screen.getByRole('button', { name: 'Versiebesluit' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Titel', { exact: true }), { target: { value: 'Nog niet opgeslagen' } })
  expect(screen.queryByRole('button', { name: 'Versiebesluit' })).toBeNull()
  expect(screen.getByText('Sla uw wijzigingen op voordat u een versie beheert.')).toBeTruthy()
 })
 it('keeps the confirmation and direct link, and saves further text changes on the same working draft', async () => {
  const original = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-003_COURSE_1.1-r07_DRAFT.json', 'utf8')))
  actions.save.mockResolvedValueOnce({ ok: true, id: 'working-draft', revision: 2 }).mockResolvedValueOnce({ ok: true, id: 'working-draft', revision: 3 })
  const view = render(<AcademyBundleEditor initial={original} id="working-draft" revision={1} workingDraft allowMediaUpload={false} />)
  fireEvent.change(screen.getByLabelText('Titel', { exact: true }), { target: { value: 'Synthetische gewijzigde cursustitel' } })
  expect((screen.getByRole('button', { name: 'Nieuwe conceptversie maken' }) as HTMLButtonElement).disabled).toBe(true)
  const saveButton = screen.getByRole('button', { name: 'Conceptversie opslaan' })
  fireEvent.click(saveButton)
  fireEvent.click(saveButton)
  await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Conceptversie opgeslagen'))
  expect(actions.save).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('link', { name: 'Bekijk opgeslagen concept' }).getAttribute('href')).toBe('/platformbeheer/academy/cursussen/working-draft')
  expect(actions.push).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Onderdeel', { exact: true }), { target: { value: 'chapter' } })
  fireEvent.change(screen.getByLabelText('Titel', { exact: true }), { target: { value: 'Synthetisch aangepast hoofdstuk' } })
  fireEvent.click(screen.getByRole('button', { name: 'Conceptversie opslaan' }))
  await waitFor(() => expect(actions.save).toHaveBeenCalledTimes(2))
  expect(actions.save.mock.calls[1].slice(1)).toEqual(['working-draft', 2])
  const content = actions.save.mock.calls[1][0]
  expect(content.definition.title).toBe('Synthetische gewijzigde cursustitel')
  expect(content.chapters[0].title).toBe('Synthetisch aangepast hoofdstuk')
  view.unmount()
  render(<AcademyBundleEditor initial={content} id="working-draft" revision={3} workingDraft />)
  expect((screen.getByLabelText('Titel', { exact: true }) as HTMLTextAreaElement).value).toBe(content.definition.title)
  expect(screen.getByLabelText('Titel', { exact: true }).matches(':disabled')).toBe(false)
 })
 it('explains the version field; typing tester alone cannot save or change the source', () => {
  const original = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-001_COURSE_1.2-r07_DRAFT.json', 'utf8')))
  render(<AcademyBundleEditor initial={original} id="source" allowMediaUpload={false} />)
  expect(screen.getByText(/Dit is de versienaam, niet de cursustitel/)).toBeDefined()
  fireEvent.change(screen.getByLabelText('Nieuwe conceptversie'), { target: { value: '1.2-edit1tester' } })
  fireEvent.click(screen.getByRole('button', { name: 'Conceptversie opslaan' }))
  expect(screen.getByLabelText('Titel', { exact: true }).matches(':disabled')).toBe(true)
  expect(actions.prepare).not.toHaveBeenCalled()
  expect(actions.save).not.toHaveBeenCalled()
 })
 it('focuses a failed preparation above the content, preserves input and permits a retry', async () => {
  const original = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-001_COURSE_1.2-r07_DRAFT.json', 'utf8')))
  actions.prepare.mockResolvedValueOnce({ ok: false, message: 'Nieuwe versie is niet voorbereid. Kies een andere versienaam en controleer uw bevoegdheid.' })
  render(<AcademyBundleEditor initial={original} id="source" allowMediaUpload={false} />)
  fireEvent.change(screen.getByLabelText('Nieuwe conceptversie'), { target: { value: '1.2-edit1 tester' } })
  fireEvent.click(screen.getByRole('button', { name: 'Nieuwe conceptversie maken' }))
  const status = screen.getByRole('status')
  await waitFor(() => expect(document.activeElement).toBe(status))
  expect(status.textContent).toContain('Nieuwe versie is niet voorbereid')
  expect(status.compareDocumentPosition(screen.getByLabelText('Titel', { exact: true })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect((screen.getByLabelText('Nieuwe conceptversie') as HTMLInputElement).value).toBe('1.2-edit1 tester')
  expect(screen.getByLabelText('Titel', { exact: true }).matches(':disabled')).toBe(true)
  expect(actions.save).not.toHaveBeenCalled()
  actions.prepare.mockResolvedValueOnce({ ok: true, bundle: { ...original, courseVersion: '1.2-edit1tester' } })
  fireEvent.change(screen.getByLabelText('Nieuwe conceptversie'), { target: { value: '1.2-edit1tester' } })
  fireEvent.click(screen.getByRole('button', { name: 'Nieuwe conceptversie maken' }))
  await waitFor(() => expect(status.textContent).toContain('nog niet opgeslagen'))
  expect(screen.getByLabelText('Titel', { exact: true }).matches(':disabled')).toBe(false)
  expect(actions.save).not.toHaveBeenCalled()
 })
 it('reports unavailable preparation without unlocking or writing the course', async () => {
  const original = validateAcademyBundle(JSON.parse(readFileSync('content/academy/release-07/WL-001_COURSE_1.2-r07_DRAFT.json', 'utf8')))
  actions.prepare.mockRejectedValue(Error('synthetic network failure'))
  render(<AcademyBundleEditor initial={original} id="source" />)
  fireEvent.click(screen.getByRole('button', { name: 'Nieuwe conceptversie maken' }))
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('status')))
  expect(screen.getByRole('status').textContent).toBe('De voorbereiding is niet gelukt. Er is niets opgeslagen.')
  expect(screen.getByLabelText('Titel', { exact: true }).matches(':disabled')).toBe(true)
  expect(actions.save).not.toHaveBeenCalled()
 })
 for (const file of files) {
  it(`${file}: preserves all other content and can reopen the saved draft for a successor`, async () => {
   const original = validateAcademyBundle(JSON.parse(readFileSync(`content/academy/release-07/${file.replace('_DRAFT', '-r07_DRAFT')}`, 'utf8')))
   const prepared = { ...structuredClone(original), courseVersion: original.courseVersion.replace('-r07', '-edit1') }
   actions.prepare.mockResolvedValue({ ok: true, bundle: prepared })
   actions.save.mockResolvedValue({ ok: true, id: 'draft-id', revision: 1 })
   const view = render(<AcademyBundleEditor initial={original} id="source-id" allowMediaUpload={false} />)
   fireEvent.change(screen.getByLabelText('Onderdeel', { exact: true }), { target: { value: 'chapter' } })
   expect(screen.getByLabelText('Titel', { exact: true }).matches(':disabled')).toBe(true)
   fireEvent.click(screen.getByRole('button', { name: 'Nieuwe conceptversie maken' }))
   await waitFor(() => expect(screen.getByLabelText('Titel', { exact: true }).matches(':disabled')).toBe(false))
   fireEvent.change(screen.getByLabelText('Titel', { exact: true }), { target: { value: 'Gewijzigde hoofdstuktitel' } })
   fireEvent.change(screen.getByLabelText('Studieduur (minuten)'), { target: { value: '31' } })
   fireEvent.change(screen.getByLabelText('Leerdoelen 1', { exact: true }), { target: { value: 'Een verduidelijkt leerdoel voor de synthetische acceptatie.' } })
   fireEvent.click(screen.getByRole('button', { name: 'Conceptversie opslaan' }))
   await waitFor(() => expect(actions.save).toHaveBeenCalledOnce())
   const expected = structuredClone(prepared)
   expected.chapters[0].title = 'Gewijzigde hoofdstuktitel'
   expected.chapters[0].estimatedMinutes = 31
   expected.chapters[0].objectives[0] = 'Een verduidelijkt leerdoel voor de synthetische acceptatie.'
   expect(actions.save).toHaveBeenCalledWith(expected, 'source-id', 0)
   view.unmount()
   render(<AcademyBundleEditor initial={expected} id="draft-id" revision={1} allowMediaUpload={false} />)
   expect((screen.getByLabelText('Nieuwe conceptversie') as HTMLInputElement).value).toBe(expected.courseVersion.replace('-edit1', '-edit2'))
   fireEvent.change(screen.getByLabelText('Onderdeel', { exact: true }), { target: { value: 'chapter' } })
   expect((screen.getByLabelText('Titel', { exact: true }) as HTMLTextAreaElement).value).toBe('Gewijzigde hoofdstuktitel')
   fireEvent.change(screen.getByLabelText('Onderdeel', { exact: true }), { target: { value: 'blocks' } })
   expect(screen.queryByText('Afbeelding uploaden')).toBeNull()
  })
 }
})
describe('complete course editor roundtrips',()=>{
 for(const file of files){
  const bundle=validateAcademyBundle(JSON.parse(readFileSync(`content/academy/${file}`,'utf8')))
  it(`${bundle.definition.courseCode}: retains every unseen field while changing text, questions, exam and retention`,async()=>{
   actions.save.mockResolvedValue({ok:true,id:'new-version',revision:1})
   render(<AcademyBundleEditor initial={bundle}/>)
   fireEvent.change(screen.getByLabelText('Onderdeel',{exact:true}),{target:{value:'chapter'}})
   fireEvent.change(screen.getByLabelText('Titel',{exact:true}),{target:{value:'Gewijzigd hoofdstuk voor synthetische acceptatie'}})
   fireEvent.change(screen.getByLabelText('Onderdeel',{exact:true}),{target:{value:'questions'}})
   fireEvent.change(screen.getByLabelText('Feedback en uitleg',{exact:true}),{target:{value:'Gewijzigde uitleg die voldoende context bevat voor deze synthetische test.'}})
   fireEvent.change(screen.getByLabelText('Onderdeel',{exact:true}),{target:{value:'settings'}})
   fireEvent.change(screen.getByLabelText('Benodigde juiste antwoorden',{exact:true}),{target:{value:'41'}})
   fireEvent.change(screen.getByLabelText('Maximum pogingen',{exact:true}),{target:{value:'2'}})
   fireEvent.change(screen.getByLabelText('Onderdeel',{exact:true}),{target:{value:'retention'}})
   fireEvent.change(screen.getByLabelText('Feedback en uitleg',{exact:true}),{target:{value:'Gewijzigde kennisbehoudfeedback voor uitsluitend deze synthetische test.'}})
   fireEvent.click(screen.getByRole('button',{name:'Vraag opslaan'}))
   await waitFor(()=>expect(actions.save).toHaveBeenCalledOnce())
   const saved=actions.save.mock.calls[0][0]
   expect(saved.chapters[0].title).toBe('Gewijzigd hoofdstuk voor synthetische acceptatie')
   expect(saved.chapters[0].blocks).toEqual(bundle.chapters[0].blocks)
   expect(saved.chapters.slice(1)).toEqual(bundle.chapters.slice(1))
   expect(saved.examQuestions).toEqual(bundle.examQuestions)
   expect(saved.retentionQuestions.slice(1)).toEqual(bundle.retentionQuestions.slice(1))
   expect(saved.sources).toEqual(bundle.sources)
   expect(saved.examSettings.attemptLimit).toBe(2)
   expect(saved.definition.exam).toMatchObject({questionCount:50,passingScore:41,passingPercentage:82})
   expect(screen.getByRole('link', { name: 'Bekijk opgeslagen concept' }).getAttribute('href')).toBe('/platformbeheer/academy/cursussen/new-version')
  })
 }
 it('opens existing content read-only and requires an explicit new revision',async()=>{
  const bundle=validateAcademyBundle(JSON.parse(readFileSync(`content/academy/${files[0]}`,'utf8')))
  actions.prepare.mockResolvedValue({ok:true,bundle:{...bundle,courseVersion:'new.1'}})
  render(<AcademyBundleEditor initial={bundle} id="source" revision={3}/>)
  expect(screen.getByLabelText('Titel',{exact:true}).matches(':disabled')).toBe(true)
  expect((screen.getByRole('button',{name:'Conceptversie opslaan'}) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button',{name:'Nieuwe conceptversie maken'}))
  await waitFor(()=>expect((screen.getByRole('button',{name:'Conceptversie opslaan'}) as HTMLButtonElement).disabled).toBe(false))
  expect(actions.prepare).toHaveBeenCalledWith('source',bundle.courseVersion + '-edit1')
 })
 it('retains invalid input, announces validation and makes no server write',async()=>{
  const bundle=validateAcademyBundle(JSON.parse(readFileSync(`content/academy/${files[0]}`,'utf8')))
  render(<AcademyBundleEditor initial={bundle}/>)
  fireEvent.change(screen.getByLabelText('Beschrijving',{exact:true}),{target:{value:'Te kort'}})
  fireEvent.click(screen.getByRole('button',{name:'Conceptversie opslaan'}))
  await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('description'))
  expect((screen.getByLabelText('Beschrijving',{exact:true}) as HTMLTextAreaElement).value).toBe('Te kort')
  expect(actions.save).not.toHaveBeenCalled()
 })
})

describe('RELEASE-07: concepten ter vakinhoudelijke beoordeling', () => {
  const revisions = [
    { file: files[0], version: '1.2-r07', items: [26, 33, 45, 47, 48] },
    { file: files[1], version: '1.3-r07', items: [2, 3, 12, 31, 40] },
    { file: files[2], version: '1.1-r07', items: [1, 3, 10, 16, 22, 24, 40, 43, 49] },
  ]

  for (const { file, version, items } of revisions) {
    it(`importeert ${version} en controleert alle herziene eindvragen, keuzes en feedback`, async () => {
      const original = validateAcademyBundle(JSON.parse(readFileSync(`content/academy/${file}`, 'utf8')))
      const filename = file.replace('_DRAFT', '-r07_DRAFT')
      const bytes = readFileSync(`content/academy/release-07/${filename}`, 'utf8')
      const draft = validateAcademyBundle(JSON.parse(bytes))
      expect(draft.courseVersion).toBe(version)
      expect(draft.definition.exam).toEqual(original.definition.exam)
      expect(draft.contentStatus).toBe('DRAFT')
      expect(draft.definition.reviewStage).toBe('REVIEW_REQUIRED')
      expect(draft.reviewFlags).toEqual(original.reviewFlags)

      render(<AcademyBundleImport />)
      fireEvent.change(screen.getByLabelText('Cursusbestand'), {
        target: { files: [new NodeFile([bytes], filename, { type: 'application/json' })] },
      })
      fireEvent.change(await screen.findByLabelText('Onderdeel', { exact: true }), { target: { value: 'exam' } })
      for (const number of items) {
        const question = draft.examQuestions[number - 1]
        const prior = original.examQuestions[number - 1]
        expect(question.learningObjective).toBe(prior.learningObjective)
        expect(question.knowledgeAreas).toEqual(prior.knowledgeAreas)
        expect(question.correctAnswer).toEqual(prior.correctAnswer)
        expect(question.options.map(o => [o.value, o.isCorrect])).toEqual(prior.options.map(o => [o.value, o.isCorrect]))
        fireEvent.change(screen.getByLabelText('Hoofdstuk'), { target: { value: String(question.chapterNumber - 1) } })
        fireEvent.click(screen.getByRole('button', { name: new RegExp(question.questionText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }))
        expect((screen.getByLabelText('Vraagtekst', { exact: true }) as HTMLTextAreaElement).value).toBe(question.questionText)
        expect((screen.getByLabelText('Feedback en uitleg') as HTMLTextAreaElement).value).toBe(question.explanation)
        expect(screen.getAllByLabelText(/^Antwoord \d+$/).map(el => (el as HTMLTextAreaElement).value))
          .toEqual(question.options.map(o => o.text))

        const values = question.options.map(o => o.value)
        if (question.type === 'SINGLE_CHOICE') {
          for (const value of values) expect(isExamAnswerCorrect(question.type, value, question.correctAnswer))
            .toBe(prior.correctAnswer.includes(value))
        } else {
          const sets = values.reduce<string[][]>((subsets, value) => [
            ...subsets, ...subsets.map(subset => [...subset, value]),
          ], [[]])
          for (const set of sets) {
            const expected = set.length === prior.correctAnswer.length && set.every(value => prior.correctAnswer.includes(value))
            expect(isExamAnswerCorrect(question.type, set, question.correctAnswer)).toBe(expected)
            expect(isExamAnswerCorrect(question.type, [...set].reverse(), question.correctAnswer)).toBe(expected)
          }
          expect(isExamAnswerCorrect(question.type, [...question.correctAnswer, question.correctAnswer[0]], question.correctAnswer)).toBe(false)
        }
        const studentQuestion = sanitizeExamQuestion(question)
        expect(studentQuestion).not.toHaveProperty('explanation')
        expect(studentQuestion).not.toHaveProperty('correctAnswer')
        expect(studentQuestion.options.every(o => !('isCorrect' in o))).toBe(true)
      }
      for (const score of [39, 40]) {
        const answers = draft.examQuestions.map((q, index) => ({
          type: q.type, correctAnswer: q.correctAnswer,
          answer: index >= score ? null : q.type === 'SINGLE_CHOICE' ? q.correctAnswer[0] : q.correctAnswer,
        }))
        expect(scoreExam(answers, draft.definition.exam.passingScore)).toMatchObject({ score, maxScore: 50, passed: score === 40 })
      }
      expect(actions.save).not.toHaveBeenCalled()
    })
  }
})

 it('allows content navigation but no revision or save in the operator read-only view', () => {
  const bundle=validateAcademyBundle(JSON.parse(readFileSync(`content/academy/${files[0]}`,'utf8')))
  render(<AcademyBundleEditor initial={bundle} id="source" readOnly />)
  expect(screen.queryByRole('button',{name:'Nieuwe conceptversie maken'})).toBeNull()
  expect(screen.queryByRole('button',{name:'Conceptversie opslaan'})).toBeNull()
  fireEvent.change(screen.getByLabelText('Onderdeel',{exact:true}),{target:{value:'exam'}})
  expect(screen.getByRole('navigation', { name: 'Vragen per hoofdstuk' })).toBeDefined()
  expect(actions.save).not.toHaveBeenCalled()
  expect(actions.prepare).not.toHaveBeenCalled()
 })
