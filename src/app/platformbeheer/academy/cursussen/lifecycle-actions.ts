'use server'
import { revalidatePath } from 'next/cache'
import { transitionAuthoringCourse } from '@/lib/learning/academy-authoring-service'
import { removeAcademyDraft } from '@/lib/learning/academy-version-lifecycle'

function failure(error: unknown) {
  const messages: Record<string, string> = {
    INTERNAL_APPROVALS_REQUIRED: 'Vrijgeven is niet gelukt. Leg eerst de werkelijk ontvangen vakinhoudelijke, juridische en toetskundige goedkeuringen voor deze opgeslagen inhoud vast. Open of afgekeurde beoordelingen blokkeren de vrijgave.',
    DRAFT_HAS_LINKS: 'Dit concept heeft cursistkoppelingen, toewijzingen of opvolgende versies en kan niet worden verwijderd. De gegevens zijn behouden.',
    SOURCE_OR_RELEASE_PROTECTED: 'Deze bronversie, vastgestelde versie of verwijderd concept is beschermd. Maak voor wijzigingen een nieuw concept vanuit een beschikbare versie.',
    STALE_OR_LOCKED_DRAFT: 'Het concept is ondertussen gewijzigd. Heropen de versie voordat u opnieuw beslist.',
    INVALID_TRANSITION: 'De beoordeling is ondertussen gewijzigd of deze stap is nog niet mogelijk. Heropen de versie en controleer de status.',
    DRAFT_REMOVAL_CONFIRMATION_REQUIRED: 'Bevestig eerst dat u dit ongebruikte concept wilt verwijderen.',
    REVIEW_REASON_REQUIRED: 'Vul een onderbouwing van ten minste tien tekens in.',
  }
  return { ok: false as const, message: error instanceof Error && messages[error.message] || 'De handeling is niet gelukt. De gegevens zijn behouden. Controleer uw bevoegdheid of probeer het opnieuw.' }
}
export async function removeCourseDraft(id: string, revision: number, confirmed: boolean) {
  try { await removeAcademyDraft(id, revision, confirmed); revalidatePath('/platformbeheer/academy/cursussen'); return { ok: true as const } } catch (e) { return failure(e) }
}
export async function reviewCourseInternally(id: string, revision: number, state: 'DRAFT' | 'REVIEW' | 'APPROVED', reason: string, evidence?: unknown) {
  try { await transitionAuthoringCourse(id, revision, state, reason, undefined, { evidence }); revalidatePath('/platformbeheer/academy/cursussen'); return { ok: true as const } } catch (e) { return failure(e) }
}
