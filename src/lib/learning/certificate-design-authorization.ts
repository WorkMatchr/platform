import 'server-only'
import { requireAcademyReader } from './academy-authoring-service'
import { isAcademyCertificateDesignEnabled } from './learning-runtime-policy'

export async function requireCertificateDesigner() {
  if (!isAcademyCertificateDesignEnabled()) throw new Error('CERTIFICATE_DESIGN_DISABLED')
  return requireAcademyReader()
}
