import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const navigation = vi.hoisted(() => ({ pathname: '/platformbeheer/financien/betalingen/payment-id' }))

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname, useSearchParams: () => new URLSearchParams(),
}))

import { isPlatformAdminRouteActive, PlatformAdminNavigationMenu } from './platform-admin-navigation-menu'

describe('inklapbare platformbeheernavigatie', () => {
  it('opent de actieve groep en markeert de meest passende route', () => {
    const html = renderToStaticMarkup(<PlatformAdminNavigationMenu membershipRole="ADMIN" />)
    const finance = html.match(/<details[\s\S]*?<\/details>/g)!.find(group => group.includes('open=""'))!
    expect(finance).toContain('aria-current="page"')
    expect(finance).toContain('Betalingen en transacties')
    expect(html.match(/open=""/g)).toHaveLength(1)
  })

  it('herkent detailroutes zonder het dashboard op iedere beheerroute actief te maken', () => {
    expect(isPlatformAdminRouteActive('/platformbeheer/organisaties/123/gebruikers', '/platformbeheer/organisaties')).toBe(true)
    expect(isPlatformAdminRouteActive('/platformbeheer/organisaties/123', '/platformbeheer')).toBe(false)
  })

  it('geeft een geneste systeemroute voorrang boven de bredere Marketplace-route', () => {
    navigation.pathname = '/platformbeheer/marketplace/regels'
    const html = renderToStaticMarkup(<PlatformAdminNavigationMenu membershipRole="ADMIN" />)
    const systemStart = html.lastIndexOf('<details', html.indexOf('Financiën'))
    const system = html.slice(systemStart)
    expect(system).toMatch(/^<details[^>]*open=""/)
    expect(system).toContain('aria-current="page"')
    expect(system).toContain('Prijzen en bedrijfsregels')
    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  })

  it('wisselt de acht beheergroepen volgens A-B-A-B-A-B-A-B af', () => {
    navigation.pathname = '/platformbeheer'
    const html = renderToStaticMarkup(<PlatformAdminNavigationMenu membershipRole="ADMIN" />)
    const summaries = [...html.matchAll(/<summary class="([^"]+)"/g)].map((match) => match[1])

    expect(summaries).toHaveLength(8)
    expect(summaries.map((classes) => classes.includes('border-sky-200 bg-sky-50'))).toEqual([
      true,
      false,
      true,
      false,
      true,
      false,
      true,
      false,
    ])
    expect(summaries[1]).toContain('border-slate-200 bg-slate-50')
    expect(summaries[3]).toContain('border-slate-200 bg-slate-50')
  })
})

it.each(['/platformbeheer/trading/toegang', '/platformbeheer/instellingen'])('opens only the matching group on %s', pathname => {
  navigation.pathname = pathname
  const html = renderToStaticMarkup(<PlatformAdminNavigationMenu membershipRole="ADMIN" />)
  expect(html.match(/open=""/g)).toHaveLength(1)
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  const groups = html.match(/<details[\s\S]*?<\/details>/g)!
  expect(groups.find(group => group.includes('open=""'))).toContain('>Platforminstellingen<')
})
