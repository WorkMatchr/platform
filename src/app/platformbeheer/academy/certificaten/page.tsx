import { isLearningRuntimeEnabled } from '@/lib/learning/learning-runtime-policy'
import Link from 'next/link'
import type { Metadata } from 'next'
import { requirePlatformOperator } from '@/lib/platform-admin/platform-admin-authorization'
import { AdminPageHeader } from '@/components/platform-admin/platform-admin-ui'
import { listAcademyCertificateCourses, listAcademyCertificates } from '@/lib/learning/academy-certificate-admin-service'
import { AcademyCertificateList } from '@/components/learning/academy-certificate-list'

export const metadata: Metadata = { title: 'Academy — Bewijs van deelname', robots: { index: false, follow: false, nocache: true } }
export const dynamic = 'force-dynamic'
export default async function AcademyCertificatesPage() {
  await requirePlatformOperator('/platformbeheer/academy/certificaten')
  const [courses, initial] = await Promise.all([listAcademyCertificateCourses(), listAcademyCertificates({})])
  return <div className="min-w-0">
    <AdminPageHeader eyebrow="Academy" title="Bewijs van deelname" description="Bekijk bewijzen van deelname en historische certificaten. De oorspronkelijke betekenis van historische documenten blijft behouden." />
    <p><Link className="inline-flex min-h-11 items-center underline" href="/platformbeheer/academy/certificaten/sjablonen">Sjablonen bekijken</Link></p>
    {!isLearningRuntimeEnabled() && <p>Alleen bekijken. Downloads van uitgegeven documenten zijn nog niet vrijgegeven. Sjabloonvoorbeelden zijn wel beschikbaar.</p>}
    <AcademyCertificateList courses={courses} initial={initial} readOnly={!isLearningRuntimeEnabled()} />
  </div>
}
