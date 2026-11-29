"use server"
import { requireProviderDossierContext } from '@/lib/providers/provider-onboarding-context'
import { requireProviderManager } from '@/lib/providers/provider-authorization'
import { refreshOrganizationAdmission } from '@/lib/providers/organization-admission-projection'
import { getPrisma } from '@/lib/prisma'
export async function refreshOwnOrganizationAdmission() {
  const context = await requireProviderDossierContext('/organisatie')
  if (!context.canManage) return { eligible: false, reasons: ['MANAGER_REQUIRED'] }
  return getPrisma().$transaction(async tx => {
    await requireProviderManager(tx, context.user.id, context.providerProfileId)
    return refreshOrganizationAdmission(tx, context.providerProfileId, context.user.id)
  }, { isolationLevel: 'Serializable', timeout: 20000 })
}
