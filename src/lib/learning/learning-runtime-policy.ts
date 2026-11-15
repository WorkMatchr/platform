import { isPreviewInfrastructureAccepted } from '@/lib/maintenance/preview-isolation'

// Server-owned release gate. Missing or malformed configuration is disabled.
export function isLearningRuntimeEnabled() {
  return isPreviewInfrastructureAccepted() && process.env.LEARNING_RUNTIME_ENABLED === 'true'
}

// Separate operator read access; never enables student or authoring actions.
export function isAcademyAdminReadEnabled() {
  return isLearningRuntimeEnabled() || (isPreviewInfrastructureAccepted() && process.env.ACADEMY_ADMIN_READ_ENABLED === 'true')
}
