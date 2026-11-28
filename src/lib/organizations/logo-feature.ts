export const LOGO_UPLOAD_DISABLED_MESSAGE = 'Logo-upload is tijdelijk niet beschikbaar. U kunt uw bedrijfsprofiel zonder logo invullen en bewaren.'

export function isOrganizationLogoUploadEnabled(): boolean {
  return process.env.ORGANIZATION_LOGO_UPLOAD_ENABLED === 'true'
}
