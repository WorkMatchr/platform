import Link from 'next/link'
import { assessOrganizationAdmission } from '@/lib/providers/organization-admission'
import { getPrisma } from '@/lib/prisma'
import { OrganizationAdmissionStatus } from './organization-admission-status'
import { OrganizationOnboardingSteps } from './organization-onboarding-steps'
export async function OrganizationOnboarding({ profileId, canManage }: { profileId: string; canManage: boolean }) {
 const assessment = await getPrisma().$transaction(tx => assessOrganizationAdmission(tx, profileId), { isolationLevel: 'RepeatableRead' })
 return <div className="space-y-6">
  <h1 className="text-2xl font-bold">Uw organisatie</h1>
  <p>Vul vier onderdelen in om in aanmerking te komen voor passende opdrachten. Uw organisatie bepaalt zelf wie zij inzet.</p>
  {!canManage && <p>U kunt het profiel bekijken. Vraag uw eigenaar of beheerder om wijzigingen.</p>}
  <OrganizationOnboardingSteps organizationExists />
  <OrganizationAdmissionStatus initial={{ eligible: assessment.reasons.length === 0, reasons: assessment.reasons }} canManage={canManage} />
  <Link href="/aanbiedersdossier/profiel" className="inline-block underline">Bedrijfspresentatie (optioneel)</Link>
 </div>
}
