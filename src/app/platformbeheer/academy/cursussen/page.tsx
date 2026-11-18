import { AcademyVersionStatus } from '@/components/learning/academy-version-status'
import { isLearningRuntimeEnabled, isAcademyCourseDraftEnabled } from '@/lib/learning/learning-runtime-policy'
import { AcademyBundleImport } from '@/components/learning/academy-bundle-editor'
import { AcademyCourseEditor } from '@/components/learning/academy-course-editor'
import { allowsAssignedPilot, paidPilotEnabled } from '@/lib/learning/learning-exam-runtime-version'
import { PilotForm } from './pilot-form'
import Link from 'next/link'
import { readAcademyCourseIndex } from '@/lib/learning/academy-course-results'

export default async function CoursesPage() {
  const writable = isLearningRuntimeEnabled()
  const courses = await readAcademyCourseIndex()
  const pilot=courses.flatMap(c=>c.versions.filter(v=>v.status==='PUBLISHED' && allowsAssignedPilot(c.code,v.version)).map(v=>({id:v.id,title:c.title+' · '+v.version})))
  return <section className="space-y-4">
    <h1 className="text-3xl font-bold">Academy · Cursussen</h1>
    <p>Kies een cursusversie voor deelnemers, studievoortgang, eindtoetsen en bewijzen van deelname.</p>
    <p><Link className="underline" href="/platformbeheer/academy/certificaten">Bewijzen van deelname en historische certificaten</Link></p>
    <Link className="underline" href="/platformbeheer/academy/certificaten/sjablonen">Sjablonen voor bewijs van deelname</Link>
    {writable && <p><a className="underline" href="#nieuwe-opleiding">Nieuwe opleiding</a></p>}
    {!writable && <p>{isAcademyCourseDraftEnabled() ? 'Open een cursusversie om een nieuwe conceptversie te bewerken.' : 'Alleen bekijken.'} Publicatie, inschrijvingen en betalingen zijn gesloten.</p>}
    {courses.length === 0 && <p>Er zijn nog geen cursussen.</p>}
    {courses.map(course => <section key={course.id}>
      <h2 className="text-xl font-semibold">{course.code} · {course.title}</h2>
      {!course.versions.some(v => v.currentInternal) && <p className="text-sm">Nog geen intern vastgestelde versie.</p>}
      <ul>{course.versions.map(version => <li key={version.id}>
        <Link className="inline-flex min-h-11 items-center underline" href={`/platformbeheer/academy/cursussen/${version.id}`}>{version.title} — {version.version} — {version.currentInternal ? 'Huidige intern vastgestelde versie' : version.label}</Link>
        <AcademyVersionStatus version={version} />
      </li>)}</ul>
    </section>)}
    {writable && pilot.length>0 && <PilotForm paid={paidPilotEnabled()} versions={pilot}/>}
    {writable && <>
    <AcademyBundleImport />
    <h2 id="nieuwe-opleiding" className="text-2xl font-bold">Nieuwe opleiding</h2>
    <AcademyCourseEditor />
    </>}
  </section>
}
