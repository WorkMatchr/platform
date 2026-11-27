import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getContext: vi.fn(),
  getPlatformContext: vi.fn(),
  getLearningProfile: vi.fn(),
}))

vi.mock('@/lib/organizations/organization-authorization', () => ({
  getOptionalActiveOrganizationContext: mocks.getContext,
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}))

vi.mock('@/components/auth/logout-button', () => ({
  LogoutButton: () => <button type="button">Uitloggen</button>,
}))

vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({
  PlatformAdminAccessError: class PlatformAdminAccessError extends Error {},
  getPlatformContext: mocks.getPlatformContext,
}))

vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({ learningProfile: { findUnique: mocks.getLearningProfile } }),
}))

import { Header } from './header'

async function renderHeader() {
  return renderToStaticMarkup(await Header())
}

beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'true')
  mocks.getPlatformContext.mockRejectedValue(new Error('Geen platformbeheerder'))
  mocks.getLearningProfile.mockResolvedValue(null)
})

describe('headerweergave per sessiecontext', () => {
  it('toont de publieke header met een loginactie zonder sessie', async () => {
    mocks.getContext.mockResolvedValue(null)

    const html = await renderHeader()

    expect(html).toContain('Inloggen')
    expect(html).toContain('Diensten')
    expect(html).toContain('Voor opdrachtgevers')
    expect(html).toContain('Voor professionals')
    expect(html).toContain('Kenniscentrum')
    expect(html).not.toContain('Over WorkMatchr')
    expect(html).not.toContain('>Contact<')
    expect(html).toContain('Arbo Compliance Check')
    expect(html).not.toContain('PERSOONLIJK')
  })

  it('toont voor een opdrachtgever publieke navigatie en het accountmenu', async () => {
    mocks.getContext.mockResolvedValue({
      user: { displayName: 'Opdrachtgever', email: 'opdrachtgever@example.invalid', accountType: 'CLIENT' },
      activeMembership: {
        role: 'OWNER',
        organization: {
          id: 'client-1',
          name: 'Opdrachtgever BV',
          organizationType: 'CLIENT',
          providerProfile: null,
        },
      },
    })

    const html = await renderHeader()

    expect(html).not.toContain('Inloggen')
    expect(html).toContain('Diensten')
    expect(html).toContain('Voor opdrachtgevers')
    expect(html).toContain('Voor professionals')
    expect(html).toContain('Kenniscentrum')
    expect(html).not.toContain('Over WorkMatchr')
    expect(html).not.toContain('>Contact<')
    expect(html).toContain('Arbo Compliance Check')
    expect(html).toContain('Werk')
    expect(html).toContain('Organisatie')
    expect(html).toContain('E-LEARNINGS')
    expect(html).toContain('Mijn e-learnings')
    expect(html).toContain('Instellingen')
    expect(html).toContain('Account')
    expect(html).toContain('Organisatie')
    expect(html).not.toContain('Mijn account')
    expect(html).not.toContain('Mijn organisatie')
    expect(html).not.toContain('Mijn adviesdossiers')
    expect(html).toContain('Eigenaar')
    expect(html).not.toContain('Professioneel profiel')
    expect(html).not.toContain('Credits &amp; facturen')
    expect(html).not.toContain('Credits &amp; facturen')
    expect(html).not.toContain('WorkMatchr Pro')
  })

  it('toont voor een provider de actieve organisatie en het professionele profiel', async () => {
    mocks.getContext.mockResolvedValue({
      user: { displayName: 'Professional', email: 'professional@example.invalid', accountType: 'PROFESSIONAL' },
      activeMembership: {
        role: 'ADMIN',
        organization: {
          id: 'provider-1',
          name: 'Professional BV',
          organizationType: 'PROVIDER',
          providerProfile: { id: 'profile-1' },
        },
      },
    })

    const html = await renderHeader()

    expect(html).not.toContain('Inloggen')
    expect(html).toContain('Professional BV')
    expect(html).toContain('Beheerder')
    expect(html).toContain('Diensten')
    expect(html).toContain('Kenniscentrum')
    expect(html).toContain('Arbo Compliance Check')
    expect(html).toContain('Professioneel profiel')
    expect(html).toContain('href="/credits"')
    expect(html).toContain('Credits &amp; facturen')
    expect(html).toContain('href="/credits/pro"')
    expect(html).toContain('WorkMatchr Pro')
    expect(html).toContain('E-LEARNINGS')
    expect(html.indexOf('Werk')).toBeLessThan(html.indexOf('Organisatie'))
    expect(html.indexOf('Organisatie')).toBeLessThan(html.indexOf('Instellingen'))
    expect(html).not.toMatch(/Aanbiedersdossier|Providerdossier|Mijn providerdossier/)
    expect(html).toContain('Uitloggen')
  })

  it('toont Learning-only gebruikers geen Marketplace- of organisatienavigatie', async () => {
    mocks.getContext.mockResolvedValue({
      user: { id: 'learning-user-1', displayName: 'Cursist', email: 'cursist@example.invalid', accountType: null, status: 'ACTIVE' },
      activeMembership: null,
    })
    mocks.getLearningProfile.mockResolvedValue({ id: 'learning-profile-1' })

    const html = await renderHeader()

    expect(html).toContain('E-LEARNINGS')
    expect(html).toContain('Opleidingsaanbod')
    expect(html).not.toContain('>Werk<')
    expect(html).not.toContain('>Organisatie<')
    expect(html).not.toContain('>Opdrachten<')
  })

  it('toont voor een gevalideerde platformbeheerder uitsluitend beheernavigatie', async () => {
    mocks.getPlatformContext.mockResolvedValue({ id: 'platform-user-1' })
    mocks.getContext.mockResolvedValue({
      user: {
        displayName: 'Platformbeheerder',
        email: 'platformbeheerder@example.invalid',
        status: 'ACTIVE',
        platformRole: 'ADMIN',
        accountType: null,
      },
      activeMembership: {
        role: 'ADMIN',
        status: 'ACTIVE',
        organization: {
          id: 'platform-1',
          name: 'WorkMatchr Platform',
          organizationType: 'PLATFORM_OPERATOR',
          status: 'ACTIVE',
          systemKey: 'WORKMATCHR_PLATFORM',
          providerProfile: null,
        },
      },
    })

    const html = await renderHeader()

    expect(html).not.toContain('Inloggen')
    expect(html).toContain('Platformbeheer')
    expect(html).toContain('Account')
    expect(html).not.toContain('Stel uw vraag')
    expect(html).not.toContain('Organisatie</a>')
    expect(html).not.toContain('Credits &amp; facturen')
  })

  it.each(['Opdrachtgever', 'Acceptatie opdrachtgever met een bijzonder lange accountnaam'])('houdt publieke en accountacties bereikbaar in de mobiele header voor %s', async (displayName) => {
    mocks.getContext.mockResolvedValue({
      user: {
        displayName,
        email: 'opdrachtgever@example.invalid',
        accountType: 'CLIENT',
      },
      activeMembership: {
        role: 'OWNER',
        organization: {
          id: 'client-1',
          name: 'Opdrachtgever BV',
          organizationType: 'CLIENT',
          providerProfile: null,
        },
      },
    })

    const html = await renderHeader()

    expect(html).toContain('Mobiele hoofdnavigatie')
    expect(html).toContain('Hoofdnavigatie openen of sluiten')
    expect(html).toContain('Accountmenu openen of sluiten')
    expect(html).toContain('relative shrink-0 lg:hidden')
    expect(html).toContain('flex-wrap')
    expect(html).toContain('w-full min-w-0 flex-wrap items-center justify-end gap-2 sm:w-auto')
    expect(html).toContain('block max-w-48 truncate')
    expect(html).toContain(displayName)
    expect(html).toContain('Mijn omgeving')
    expect(html).toContain('Account')
    expect(html).toContain('Dashboard')
  })

  it('gebruikt voor publieke en ingelogde menu\u2019s hetzelfde sluitbare interactiepatroon', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/layout/header.tsx'), 'utf8')
    const publicNavigation = readFileSync(join(process.cwd(), 'src/components/layout/public-navigation.tsx'), 'utf8')
    const logout = readFileSync(join(process.cwd(), 'src/components/auth/logout-button.tsx'), 'utf8')
    expect(source.match(/<DisclosureMenu/g)).toHaveLength(1)
    expect(publicNavigation.match(/<DisclosureMenu/g)).toHaveLength(2)
    expect(source).not.toContain('<details')
    expect(publicNavigation).not.toContain('<details')
    expect(logout).toContain("window.location.assign('/')")
  })
})

afterEach(() => vi.unstubAllEnvs())
it('raadpleegt geen Learning-tabellen zolang de gate uitstaat', async () => { vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false'); mocks.getLearningProfile.mockClear(); mocks.getContext.mockResolvedValue({user:{id:'synthetic',displayName:'Synthetisch',accountType:'CLIENT',status:'ACTIVE'},activeMembership:null}); const html=await renderHeader(); expect(mocks.getLearningProfile).not.toHaveBeenCalled(); expect(html).not.toContain('E-LEARNINGS') })
