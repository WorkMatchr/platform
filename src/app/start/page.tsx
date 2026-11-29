import { redirect } from 'next/navigation'
import { getActiveOrganizationContext } from '@/lib/organizations/organization-authorization'
import { getPlatformAdminLanding } from '@/lib/platform-admin/platform-admin-landing'
import { getPrisma } from '@/lib/prisma'
import { startPagePath } from '@/lib/account-start-page'
export default async function StartPage() {
  const { user, activeMembership } = await getActiveOrganizationContext('/start')
  const platform = await getPlatformAdminLanding(user.id)
  if (platform) redirect(platform)
  if (!user.accountType) redirect('/account')
  const preference = await getPrisma().user.findUniqueOrThrow({ where: { id: user.id }, select: { startPage: true } })
  redirect(startPagePath(preference.startPage, user.accountType === 'PROFESSIONAL' && Boolean(activeMembership && ['PROVIDER', 'BOTH'].includes(activeMembership.organization.organizationType)), Boolean(activeMembership)))
}
