import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { assignmentMatchingStatus } from '@/lib/marketplace/automatic-matching-client'
import { confirmAssignmentMatchingAction } from '@/app/marktplaats/actions'
import { Section } from '@/components/layout/section'
import { ActionForm, SubmitButton } from '@/components/ui/action-form'
import { Card } from '@/components/ui/card'
import { Heading } from '@/components/ui/heading'
import { getAssignmentSelectionView } from '@/lib/marketplace/dashboard-query-service'
import { requireOrganizationMembership } from '@/lib/organizations/organization-authorization'
export const metadata: Metadata = { title: 'Passende professionals | WorkMatchr' }
export default async function AssignmentSelectionPage({params}:{params:Promise<{assignmentId:string}>}) {
 const {assignmentId}=await params
 const {user,activeMembership}=await requireOrganizationMembership(undefined,`/opdrachten/${assignmentId}/selectie`)
 const result=await getAssignmentSelectionView(user.id,activeMembership.organization.id,assignmentId).catch(()=>null)
 if(!result) notFound()
 const state=await assignmentMatchingStatus(user.id,activeMembership.organization.id,assignmentId)
 const run=result.assignment.marketplaceMatchRuns[0]
 return <Section spacing="compact"><Heading as="h1" size="h2">Passende professionals</Heading>
 <p className="mt-3">{result.assignment.title}</p><Card className="mt-8"><p role="status">{state.message}</p>
 <p className="mt-3">We gebruiken uw opdrachtomschrijving en gekozen deskundigheden. U ontvangt maximaal drie offertes en beslist zelf aan wie u de opdracht gunt.</p>
 {run&&<p className="mt-3">Bij de laatste selectie zijn {run.candidates.length} professionals geselecteerd.</p>}
 {state.canConfirm&&<ActionForm action={confirmAssignmentMatchingAction}>
 <input type="hidden" name="assignmentId" value={assignmentId}/><input type="hidden" name="version" value={result.assignment.version}/>
 <label className="my-4 flex gap-2"><input type="checkbox" name="consent" value="yes" required/>Ik geef WorkMatchr toestemming om na een geldige beoordeling passende professionals te selecteren en uit te nodigen.</label>
 <SubmitButton type="submit">Zoek passende professionals</SubmitButton></ActionForm>}
 </Card></Section>
}
