'use client'

import { useSearchParams } from 'next/navigation'
import { matchesPlatformAdminLocation } from '@/lib/platform-admin/platform-admin-navigation-v02'
import { AccordionNavigation } from '@/components/layout/accordion-navigation'
import { getPlatformAdminNavigationGroups } from '@/lib/platform-admin/platform-admin-navigation'
import type { PlatformMembershipRole } from '@/lib/platform-admin/platform-admin-policy'

export function isPlatformAdminRouteActive(pathname: string, href: string) {
  return matchesPlatformAdminLocation(pathname, '', href)
}

export function PlatformAdminNavigationMenu({ membershipRole }: { membershipRole: PlatformMembershipRole }) {
  const search = useSearchParams().toString()
  const navigationGroups = getPlatformAdminNavigationGroups(membershipRole)
  return (
    <AccordionNavigation
      ariaLabel="Platformbeheer"
      isRouteActive={(pathname, href) => matchesPlatformAdminLocation(pathname, search, href)}
      groups={navigationGroups.map((group) => ({
        key: group.key,
        label: group.label,
        links: group.items,
      }))}
    />
  )
}
