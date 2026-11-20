import { describe, expect, it } from 'vitest'
import { readdirSync } from 'node:fs'
import { platformAdminNavigation } from './platform-admin-navigation'
import { getPlatformAdminActiveItem, getPlatformAdminChapters, platformAdminChapters } from './platform-admin-navigation-v02'

describe('Platformbeheer v0.2 navigation', () => {
  it('retains every v0.1 navigation destination including Academy', () => {
    const routes = platformAdminChapters.flatMap((chapter) => chapter.items.map((item) => item.href))
    expect(platformAdminChapters).toHaveLength(8)
    expect(new Set(routes).size).toBe(routes.length)
    for (const item of platformAdminNavigation) expect(routes).toContain(item.href)
  })
  it('classifies every existing page including detail screens', () => {
    const files = readdirSync('src/app/platformbeheer', { recursive: true }) as string[]
    for (const file of files.filter((file) => /(^|[\\/])page.tsx$/.test(file))) {
      const route = '/platformbeheer' + file.replaceAll('\\', '/').replace(/(^|\/)page.tsx$/, '').replace(/^(.+)$/, '/$1').replace(/\[[^\]]+\]/g, 'example-id')
      expect(getPlatformAdminActiveItem(route, 'OWNER'), route).toBeDefined()
    }
  })
  it('groups existing Academy pages and preserves auditor isolation', () => {
    for (const path of ['/academy/cursussen', '/academy/cursussen/version-id', '/academy/certificaten', '/academy/certificaten/sjablonen']) {
      expect(getPlatformAdminActiveItem('/platformbeheer' + path, 'OWNER')?.chapter.label).toBe('Academy')
      expect(getPlatformAdminActiveItem('/platformbeheer' + path, 'MEMBER')).toBeUndefined()
    }
  })
  it('keeps prices, subscriptions, payments and credits together', () => {
    for (const path of ['/financien', '/financien/facturen/123', '/marketplace/regels', '/dienstverleners/123/credits']) {
      expect(getPlatformAdminActiveItem('/platformbeheer' + path, 'ADMIN')?.chapter.label).toBe('Financiën')
    }
  })
  it('selects the most specific page and excludes prefix lookalikes', () => {
    expect(getPlatformAdminActiveItem('/platformbeheer/marketplace/betrouwbaarheid/123', 'ADMIN')?.chapter.label).toBe('Professionals')
    expect(getPlatformAdminActiveItem('/platformbeheer/financien/facturen', 'ADMIN')?.item.label).toBe('Facturen')
    expect(getPlatformAdminActiveItem('/platformbeheer/financien-extra', 'ADMIN')).toBeUndefined()
  })
  it('restricts auditor navigation to the existing audit destination', () => {
    expect(getPlatformAdminChapters('MEMBER').flatMap((entry) => entry.items.map((item) => item.href))).toEqual(['/platformbeheer/auditor'])
    expect(getPlatformAdminActiveItem('/platformbeheer/financien', 'MEMBER')).toBeUndefined()
  })
})


it.each([
  ['/platformbeheer/organisaties', 'audience=clients', 'Opdrachtgevers'],
  ['/platformbeheer/organisaties', 'audience=unknown', 'Organisaties en accounts'],
  ['/platformbeheer/gebruikers', '', 'Organisaties en accounts'],
  ['/platformbeheer/opdrachten', 'view=matching&q=test', 'Matching en uitnodigingen'],
  ['/platformbeheer/opdrachten', 'view=quotes', 'Offertes en gunningen'],
  ['/platformbeheer/opdrachten', 'view=unknown', 'Opdrachten'],
  ['/platformbeheer/opdrachten/id', 'view=quotes', 'Opdrachten'],
])('selects the existing filtered view on %s?%s', (path, query, label) => {
  expect(getPlatformAdminActiveItem(path, 'ADMIN', query)?.item.label).toBe(label)
  expect(getPlatformAdminActiveItem(path, 'MEMBER', query)).toBeUndefined()
})


it('preserves the accepted Academy labels and deep links after integration', () => {
  expect(platformAdminChapters.find(chapter => chapter.label === 'Academy')?.items).toEqual([
    { href: '/platformbeheer/academy/cursussen', label: 'Cursussen & resultaten' },
    { href: '/platformbeheer/academy/prijzen', label: 'Prijzen & kortingen' },
    { href: '/platformbeheer/academy/certificaten', label: 'Bewijs van deelname' },
    { href: '/platformbeheer/academy/certificaten/sjablonen', label: 'Deelnamesjablonen' },
  ])
  expect(getPlatformAdminActiveItem('/platformbeheer/academy/certificaten/sjablonen', 'OWNER', 'id=existing-design')?.item.label).toBe('Deelnamesjablonen')
})

it('maakt bestaande kortingsgegevens vindbaar onder Financiën, uitsluitend voor beheerders', () => {
  const href = '/platformbeheer/financien/kortingen'
  for (const role of ['OWNER', 'ADMIN'] as const) {
    expect(getPlatformAdminActiveItem(href, role)).toMatchObject({ chapter: { label: 'Financiën' }, item: { href, label: 'Kortingen en kortingscodes' } })
  }
  expect(getPlatformAdminActiveItem(href, 'MEMBER')).toBeUndefined()
  expect(platformAdminChapters).toHaveLength(8)
})
