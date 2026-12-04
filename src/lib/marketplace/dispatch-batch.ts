import { processAutomaticMatching } from './automatic-matching'
import { deliverContactEmails } from '@/lib/contact/contact-email-worker'
import { deliverAssignmentEmails } from '@/lib/marketplace/assignment-email-worker'

export async function dispatchBatch() {
  // Matching has its own durable intent and retries; a blocked intent must not stop mail delivery.
  try { await processAutomaticMatching() } catch {
    console.error(JSON.stringify({ event: 'automatic_matching_failed', code: 'AUTOMATIC_MATCHING_RETRY_REQUIRED' }))
  }
  const [assignment, contact] = await Promise.allSettled([
    deliverAssignmentEmails({ limit: 10 }), deliverContactEmails({ limit: 5 }),
  ])
  if (assignment.status === 'rejected' || contact.status === 'rejected') throw Error('NOTIFICATION_DISPATCH_INCOMPLETE')
  return { ...assignment.value, contact: contact.value }
}
