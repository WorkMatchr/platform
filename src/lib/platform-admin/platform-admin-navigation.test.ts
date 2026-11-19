import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getPlatformAdminNavigationGroups, platformAdminNavigation, platformAdminNavigationGroups } from './platform-admin-navigation'

describe('platformbeheernavigatie', () => {
  it('groepeert alle afgesproken hoofdonderdelen in vaste volgorde', () => {
    expect(platformAdminNavigationGroups.map(group => group.label)).toEqual([
      'Dashboard', 'Opdrachtgevers & opdrachten', 'Professionals', 'Financiën',
      'Academy', 'Wijzers & kennis', 'Platforminstellingen', 'Beveiliging & audit',
    ])
    expect(platformAdminNavigationGroups[1].items.map(item => item.label)).toEqual([
      'Opdrachtgevers', 'Organisaties en accounts', 'Opdrachten', 'Matching en uitnodigingen', 'Offertes en gunningen',
    ])
  })

  it('verwijst uitsluitend naar bestaande beveiligde pagina’s', () => {
    for (const item of platformAdminNavigation) {
      const pathname = item.href.split('?')[0]
      const relative = pathname === '/platformbeheer' ? 'src/app/platformbeheer/page.tsx' : `src/app${pathname}/page.tsx`
      expect(existsSync(join(process.cwd(), relative)), relative).toBe(true)
    }
    const layout = readFileSync(join(process.cwd(), 'src/app/platformbeheer/layout.tsx'), 'utf8')
    expect(layout).toContain('requirePlatformAuditor')
  })

  it('beperkt de navigatie voor een platformauditor tot audit', () => {
    expect(getPlatformAdminNavigationGroups('MEMBER')).toEqual([
      { key: 'audit', label: 'Beveiliging & audit', tone: 'reviews', items: [{ href: '/platformbeheer/auditor', label: 'Audit' }] },
    ])
    expect(getPlatformAdminNavigationGroups('ADMIN')).toEqual(platformAdminNavigationGroups)
    expect(getPlatformAdminNavigationGroups('OWNER')).toEqual(platformAdminNavigationGroups)
  })

  it('behoudt een logische mobiele en toetsenbordvolgorde met native links', () => {
    const menu = readFileSync(join(process.cwd(), 'src/components/platform-admin/platform-admin-navigation-menu.tsx'), 'utf8')
    const accordion = readFileSync(join(process.cwd(), 'src/components/layout/accordion-navigation.tsx'), 'utf8')
    expect(accordion).toContain('<nav')
    expect(accordion).toContain('<details')
    expect(accordion).toContain('<summary')
    expect(accordion).toContain('aria-current')
    expect(menu).not.toContain('tabIndex={-1}')
  })

  it('houdt de platformmatcher binnen de clientgrens', () => {
    const menu = readFileSync(join(process.cwd(), 'src/components/platform-admin/platform-admin-navigation-menu.tsx'), 'utf8')
    const shell = readFileSync(join(process.cwd(), 'src/components/platform-admin/platform-admin-shell.tsx'), 'utf8')

    expect(menu.trimStart().startsWith("'use client'")).toBe(true)
    expect(menu).toContain('matchesPlatformAdminLocation(pathname, search, href)')
    expect(shell).not.toContain('isRouteActive=')
    expect(shell).toContain('<PlatformAdminNavigationMenu membershipRole={membershipRole} />')
  })

  it('biedt gebruikersbeheer vanuit iedere organisatiecontext aan', () => {
    const route = join(process.cwd(), 'src/app/platformbeheer/organisaties/[organizationId]/gebruikers/page.tsx')
    expect(existsSync(route)).toBe(true)
    expect(readFileSync(route, 'utf8')).toContain('PlatformOrganizationUsers')
  })
})

it.each(['OWNER', 'ADMIN', 'MEMBER'] as const)('has stable unique navigation keys for %s', role => {
  const groups = getPlatformAdminNavigationGroups(role)
  expect(new Set(groups.map(group => group.key)).size).toBe(groups.length)
  expect(groups.every(group => group.key.length > 0)).toBe(true)
})
