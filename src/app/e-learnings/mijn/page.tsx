import { learningDocumentLabel } from '@/lib/learning/participation-document'
import { startLearningCourseAction } from '@/app/e-learnings/actions'
import { academyAccessExpired } from '@/lib/learning/academy-access-policy'
import { pilotAreaAvailable } from '@/lib/learning/learning-exam-runtime-version'
import Link from 'next/link'
import { Container } from '@/components/layout/container'
import { Card } from '@/components/ui/card'
import { requireLearningUser } from '@/lib/learning/learning-authorization'
import { getMyLearningEnrollments } from '@/lib/learning/learning-query-service'
import { getFinalExamOverview } from '@/lib/learning/learning-final-exam-service'
import { getMyLearningCertificate } from '@/lib/learning/learning-certificate-service'
import { getMyRetentionOverview } from '@/lib/learning/learning-retention-service'

function statusLabel(status: string) {
  if (status === 'COMPLETED') return 'Hoofdstuk afgerond'
  if (status === 'IN_PROGRESS') return 'Bezig'
  if (status === 'NOT_STARTED') return 'Nog niet gestart'
  return 'Gestart'
}

export default async function MyLearningPage() {
  const user = await requireLearningUser('/e-learnings/mijn')
  const enrollments = await getMyLearningEnrollments(user.id)
  const details = await Promise.all(enrollments.map(async (enrollment) => {
    const course = enrollment.courseVersion.course
    const [examOverview, retentionOverview, certificate] = await Promise.all([
      getFinalExamOverview(user.id, course.slug, enrollment.courseVersionId),
      course.code === 'WL-001' && enrollment.courseVersion.version === 'prototype-0.17' ? getMyRetentionOverview(user.id) : null,
      getMyLearningCertificate(user.id, course.code, enrollment.courseVersionId),
    ])
    return { examOverview, retentionOverview, certificate }
  }))
  return <Container className="py-10 sm:py-14">
    <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-brand-primary">E-learnings</p>
    <h1 className="text-3xl font-bold text-brand-dark sm:text-4xl">Mijn e-learnings</h1>
    <p className="mt-4 max-w-2xl text-lg leading-8 text-text-secondary">U kunt hier verdergaan met uw opleidingen en afgeronde hoofdstukken terugvinden.</p>
    <Link className="block underline" href="/account/academy-aankopen">Mijn particuliere aankopen en herroeping</Link>
    {pilotAreaAvailable() && <Link href="/e-learnings/pilot">Mijn pilotuitnodigingen</Link>}
    <div className="mt-8 space-y-5">
      {enrollments.map((enrollment, index) => {
        const { examOverview, retentionOverview, certificate } = details[index]
        const course = enrollment.courseVersion.course
        if (enrollment.accessRevokedAt || academyAccessExpired(enrollment)) return <Card key={enrollment.id} className="space-y-4">
          <h2 className="text-xl font-bold">{course.title}</h2>
          <p>Uw toegang tot de lesstof is verlopen. Uw eerdere resultaten blijven bewaard.</p>
          {certificate && <div className="space-y-2"><p>{learningDocumentLabel(certificate.templateVersion)} · {certificate.certificateNumber}</p><a className="inline-flex min-h-11 items-center underline" href={`/api/learning/certificates/${certificate.id}/pdf`}>{learningDocumentLabel(certificate.templateVersion)} downloaden</a></div>}
          {retentionOverview?.eligible && <Link className="inline-flex min-h-11 items-center underline" href={`/e-learnings/${course.slug}/kennisbehoud`}>Kennisbehoud en jaarcheck bekijken</Link>}
        </Card>
        const chapters = enrollment.courseVersion.chapters
        const chapter = chapters.find((item) => item.progress[0]?.status === 'IN_PROGRESS')
          ?? chapters.find((item) => item.progress[0]?.status !== 'COMPLETED')
          ?? chapters.at(-1)
        const progress = chapter?.progress[0]
        const versionQuery = `version=${encodeURIComponent(enrollment.courseVersion.version)}`
        const resumeHref = chapter
          ? `/e-learnings/${course.slug}/leren/${chapter.slug}?${versionQuery}${progress?.status === 'COMPLETED' ? '&opnieuw=1' : ''}`
          : `/e-learnings/${course.slug}`
        return <Card key={enrollment.id} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div>
            <p className="text-sm font-semibold text-brand-primary">{course.code} · {enrollment.courseVersion.version}</p>
            <h2 className="mt-1 text-xl font-bold text-brand-dark">{course.title}</h2>
            <p className="mt-2 text-sm text-text-secondary">{chapter ? `Hoofdstuk ${chapter.position} · ` : ''}{statusLabel(progress?.status ?? 'NOT_STARTED')} · {progress?.progressPercentage ?? 0}% hoofdstukvoortgang</p>
            {enrollment.status === 'COMPLETED' && <p className="mt-2 text-sm text-text-secondary">Deze cursusversie is afgerond.</p>}
            {examOverview?.enrollment?.id === enrollment.id && <section className="mt-4 rounded-card border border-brand-primary/20 bg-brand-primary/5 p-4" aria-label="Eindtoetsstatus">
              <p className="font-semibold text-brand-dark">Eindtoets — {course.title}</p>
              {!examOverview.eligible && <p className="mt-1 text-sm text-text-secondary">Beschikbaar na afronding van alle hoofdstukken ({examOverview.completedChapters}/{examOverview.chapterCount} afgerond).</p>}
              {examOverview.eligible && !examOverview.attempts.some((attempt) => attempt.passed) && <p className="mt-1 text-sm text-text-secondary">Na cursusafronding en de kenniscontrole is een bewijs van deelname beschikbaar. De eindtoets is geen bewijs van beroepsbekwaamheid.</p>}
              {examOverview.eligible && examOverview.attempts.some((attempt) => attempt.passed) && <p className="mt-1 text-sm text-text-secondary">Behaald — beste geslaagde score {Math.max(...examOverview.attempts.filter((attempt) => attempt.passed).map((attempt) => attempt.percentage ?? 0))}%.</p>}
              {certificate && <div className="mt-3 space-y-3 rounded-card border border-border p-4">
                <div>
                  <p className="font-semibold text-brand-dark">{learningDocumentLabel(certificate.templateVersion)}</p>
                  <p className="text-sm text-text-secondary">{certificate.courseTitle} · behaald op {new Intl.DateTimeFormat('nl-NL', { dateStyle: 'long', timeZone: 'Europe/Amsterdam' }).format(certificate.issuedAt)}</p>
                  <p className="mt-1 text-sm text-text-secondary">Documentreferentie <span className="font-mono">{certificate.certificateNumber}</span></p>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  <a className="inline-flex min-h-11 items-center rounded-control bg-brand-primary px-4 font-semibold text-text-on-dark" href={`/api/learning/certificates/${certificate.id}/pdf`}>{learningDocumentLabel(certificate.templateVersion)} downloaden</a>
                  <Link className="inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline" href={`/certificaat/${encodeURIComponent(certificate.certificateNumber)}`}>{learningDocumentLabel(certificate.templateVersion)} verifiëren</Link>
                </div>
              </div>}
              {retentionOverview?.eligible && <div className="mt-4 rounded-card border border-border p-4">
                <p className="font-semibold text-brand-dark">Kennisbehoud</p>
                <p className="mt-1 text-sm text-text-secondary">{retentionOverview.participation ? retentionOverview.participation.status === 'STOPPED' ? 'Gestopt' : retentionOverview.participation.status === 'COMPLETED' ? 'Afgerond' : 'Actief' : retentionOverview.programAvailable ? 'Vrijwillige deelname beschikbaar' : 'Vrijwillig 12-weeks programma — nog niet beschikbaar'}</p>
                <Link className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand-primary underline" href={`/e-learnings/${course.slug}/kennisbehoud`}>{retentionOverview.participation ? 'Kennisbehoud bekijken' : 'Kennisbehoud'}</Link>
              </div>}
              {examOverview.eligible && !examOverview.attempts.some((attempt) => attempt.passed) && examOverview.attempts.at(-1) && <p className="mt-1 text-sm text-text-secondary">Laatste poging {examOverview.attempts.at(-1)?.percentage}% — herkansing mogelijk.</p>}
              {examOverview.eligible && <Link className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline" href={examOverview.activeAttempt ? `/e-learnings/${course.slug}/eindtoets/${examOverview.activeAttempt.id}` : `/e-learnings/${course.slug}/eindtoets`}>{examOverview.activeAttempt ? 'Hervat eindtoets' : examOverview.attempts.length ? 'Eindtoets opnieuw proberen of resultaat bekijken' : 'Start eindtoets'}</Link>}
            </section>}
            {chapters.length > 1 && <nav aria-label={`Hoofdstukken van ${course.title}`} className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">{chapters.map((item) => {
              const itemProgress = item.progress[0]
              return <Link key={item.id} className="font-semibold text-brand-primary hover:underline" href={`/e-learnings/${course.slug}/leren/${item.slug}?${versionQuery}${itemProgress?.status === 'COMPLETED' ? '&opnieuw=1' : ''}`}>Hoofdstuk {item.position}: {item.title}{itemProgress?.status === 'COMPLETED' ? ' — Afgerond' : ''}</Link>
            })}</nav>}
          </div>
          {enrollment.status === 'NOT_STARTED' ? <form action={startLearningCourseAction}><input type="hidden" name="courseSlug" value={course.slug}/><input type="hidden" name="courseVersionId" value={enrollment.courseVersionId}/><input type="hidden" name="chapterSlug" value={chapter?.slug ?? ''}/><button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand-primary px-5 font-semibold text-text-on-dark">Start deze e-learning</button></form> : <Link className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand-primary px-5 font-semibold text-text-on-dark" href={resumeHref}>{progress?.status === 'COMPLETED' ? 'Hoofdstuk opnieuw bekijken' : 'Verder waar u gebleven was'}</Link>}
        </Card>
      })}
      {enrollments.length === 0 && <Card className="space-y-4"><h2 className="text-xl font-bold text-brand-dark">U bent nog niet gestart</h2><p>Bekijk het opleidingsaanbod en kies een e-learning om te beginnen.</p><Link className="inline-flex min-h-11 items-center rounded-control bg-brand-primary px-5 font-semibold text-text-on-dark" href="/e-learnings/aanbod">Bekijk opleidingsaanbod</Link></Card>}
    </div>
  </Container>
}
