import type { PlatformMembershipRole } from './platform-admin-policy'
import { platformAdminChapters } from './platform-admin-navigation-v02'

// Both existing shells share the same labels and destinations.
const groupKeys = ['dashboard', 'clients-assignments', 'professionals', 'finance', 'academy', 'knowledge', 'settings', 'audit']
export const platformAdminNavigationGroups = platformAdminChapters.map((chapter, index) => ({
  ...chapter, key: groupKeys[index], tone: 'system' as const,
}))
const auditorNavigationGroups = [{ key: 'audit', label: 'Beveiliging & audit', tone: 'reviews' as const, items: [{ href: '/platformbeheer/auditor', label: 'Audit' }] }]
export function getPlatformAdminNavigationGroups(role: PlatformMembershipRole) {
  return role === 'MEMBER' ? auditorNavigationGroups : platformAdminNavigationGroups
}
export const platformAdminNavigation = platformAdminNavigationGroups.flatMap(group => group.items)
export type PlatformAdminRoute = (typeof platformAdminNavigation)[number]['href']
