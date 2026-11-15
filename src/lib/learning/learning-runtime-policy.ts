import { isPreviewInfrastructureAccepted } from '@/lib/maintenance/preview-isolation'

// Server-owned release gate. Missing or malformed configuration is disabled.
export function isLearningRuntimeEnabled() {
  return isPreviewInfrastructureAccepted() && process.env.LEARNING_RUNTIME_ENABLED === 'true'
}

// Separate operator read access; never enables student or authoring actions.
export function isAcademyAdminReadEnabled() {
  return isLearningRuntimeEnabled() || (isPreviewInfrastructureAccepted() && process.env.ACADEMY_ADMIN_READ_ENABLED === 'true')
}

// Draft template editing never enables course publication, binding or issuance.
export function isAcademyCertificateDesignEnabled() {
  return isLearningRuntimeEnabled() || (isAcademyAdminReadEnabled() && process.env.ACADEMY_CERTIFICATE_DESIGN_ENABLED === 'true')
}

// Existing course content may be copied into drafts without releasing learning.
export function isAcademyCourseDraftEnabled() {
  return isLearningRuntimeEnabled() || (isAcademyAdminReadEnabled() && process.env.ACADEMY_COURSE_DRAFT_ENABLED === 'true')
}
