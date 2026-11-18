'use client'
import { useId } from 'react'
import { Button } from '@/components/ui/button'
import { fieldClassName } from '@/components/auth/auth-shell'
import type { AcademyCourseBundle } from '@/lib/learning/academy-content-standard'
type Question = AcademyCourseBundle['examQuestions'][number]

export function AcademyQuestionEditor({ question: q, sources, onChange }: { question: Question; sources: AcademyCourseBundle['sources']; onChange: (q: Question) => void }) {
  const group = useId()
  const update = (patch: Partial<Question>) => {
    const next = { ...q, ...patch }
    onChange({ ...next, correctAnswer: next.options.filter(o => o.isCorrect).map(o => o.value) })
  }
  return <div className="min-w-0 space-y-4">
    <label className="block">Vraagtekst<textarea className={fieldClassName} rows={3} value={q.questionText} onChange={e => update({ questionText: e.target.value })} /></label>
    <label className="block">Vraagtype<select className={fieldClassName} value={q.type} onChange={e => update({ type: e.target.value as Question['type'], options: q.options.map((o, i) => ({ ...o, isCorrect: e.target.value === 'SINGLE_CHOICE' ? i === q.options.findIndex(a => a.isCorrect) : o.isCorrect })) })}><option value="SINGLE_CHOICE">Eén juist antwoord</option><option value="MULTI_CHOICE">Meerdere juiste antwoorden</option></select></label>
    <fieldset className="space-y-2"><legend className="font-semibold">Antwoordmogelijkheden</legend>
      <p className="text-sm">{q.type === 'SINGLE_CHOICE' ? 'Markeer precies één juist antwoord.' : 'Markeer minstens twee juiste antwoorden, maar niet alle antwoorden.'} Gebruik drie tot vijf verschillende antwoordmogelijkheden.</p>
      {q.options.map((o, i) => <div key={o.value} className="flex flex-wrap items-center gap-2 rounded-card border border-border p-2">
        <input aria-label={`Antwoord ${i + 1} is juist`} type={q.type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'} name={group} checked={o.isCorrect} onChange={e => update({ options: q.options.map((a, at) => ({ ...a, isCorrect: at === i ? e.target.checked : q.type === 'SINGLE_CHOICE' ? false : a.isCorrect })) })} />
        <label className="min-w-0 flex-1 basis-48"><span className="sr-only">Antwoord {i + 1}</span><textarea className={fieldClassName} rows={2} value={o.text} onChange={e => update({ options: q.options.map((a, at) => at === i ? { ...a, text: e.target.value } : a) })} /></label>
        <Button type="button" variant="outline" disabled={q.options.length <= 3} aria-label={`Verwijder antwoord ${i + 1}`} onClick={() => update({ options: q.options.filter((_, at) => at !== i) })}>Verwijderen</Button>
      </div>)}
      <Button type="button" variant="outline" disabled={q.options.length >= 5} onClick={() => { let n = 1; while (q.options.some(o => o.value === `OPT${n}`)) n++; update({ options: [...q.options, { value: `OPT${n}`, text: '', isCorrect: false }] }) }}>Antwoord toevoegen</Button>
    </fieldset>
    <label className="block">Feedback en uitleg<textarea className={fieldClassName} rows={3} value={q.explanation} onChange={e => update({ explanation: e.target.value })} /></label>
    <details className="space-y-3 rounded-card border border-border p-3"><summary className="min-h-11 cursor-pointer font-semibold">Didactische gegevens</summary>
      <label className="block">Leerdoel<textarea className={fieldClassName} maxLength={240} value={q.learningObjective} onChange={e => update({ learningObjective: e.target.value })} /></label>
      <label className="block">Kennisthema’s (één per regel)<textarea className={fieldClassName} value={q.knowledgeAreas.join('\n')} onChange={e => update({ knowledgeAreas: e.target.value.split('\n') })} /></label>
      <label className="block">BTA-niveau<select className={fieldClassName} value={q.cognitiveLevel} onChange={e => update({ cognitiveLevel: e.target.value as Question['cognitiveLevel'] })}><option value="B">Begrijpen</option><option value="T">Toepassen</option><option value="A">Analyseren</option></select></label>
      <label className="block">Moeilijkheidsgraad<select className={fieldClassName} value={q.difficulty} onChange={e => update({ difficulty: Number(e.target.value) as Question['difficulty'] })}>{[1, 2, 3].map(n => <option key={n}>{n}</option>)}</select></label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={q.criticalConcept} onChange={e => update({ criticalConcept: e.target.checked })} />Kritiek onderwerp</label>
    </details>
    <details className="space-y-3 rounded-card border border-border p-3"><summary className="min-h-11 cursor-pointer font-semibold">Bronnen en inhoudscontrole</summary>
      <label className="block">Broncodes (één per regel)<textarea className={fieldClassName} value={q.sourceIds.join('\n')} onChange={e => update({ sourceIds: e.target.value.split('\n') })} /></label>
      <ul>{sources.filter(s => q.sourceIds.includes(s.id)).map(s => <li key={s.id} className="break-words">{s.id} · {s.title} · {s.url}</li>)}</ul>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={q.legalReviewRequired} onChange={e => update({ legalReviewRequired: e.target.checked })} />Juridisch inhoudelijk aandachtspunt</label>
      <p className="text-sm">Beoordeel toepasselijke wettelijke informatie bij de interne kwaliteitscontrole. Broncodes worden bij opslaan gecontroleerd.</p>
    </details>
    <details className="rounded-card border border-border p-3"><summary className="min-h-11 cursor-pointer font-semibold">Technische informatie</summary><dl className="break-words"><dt>Interne vraagcode</dt><dd>{q.code}</dd><dt>Vraagversie</dt><dd>{q.version}</dd><dt>Hoofdstuknummer</dt><dd>{q.chapterNumber}</dd><dt>Antwoordcodes</dt><dd>{q.options.map(o => o.value).join(', ')}</dd></dl></details>
  </div>
}
