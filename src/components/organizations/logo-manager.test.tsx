import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/app/organisatie/actions', () => ({
  uploadOrganizationLogoAction: vi.fn(), removeOrganizationLogoAction: vi.fn(),
}))
vi.mock('@/components/ui/use-pending-action', () => ({
  usePendingAction: () => [{}, () => {}, false],
}))

import { LogoManager } from './logo-manager'

const organization = { id: 'synthetic', name: 'Testbedrijf', logoStorageKey: null, logoWidth: null, logoHeight: null }

describe('optioneel bedrijfslogo', () => {
  it('toont standaard een bedrijfsicoon en geen uploadformulier of opslagfout', () => {
    const html = renderToStaticMarkup(<LogoManager organization={organization} />)
    expect(html).toContain('Bedrijfsicoon voor Testbedrijf')
    expect(html).toContain('zonder logo invullen en bewaren')
    expect(html).not.toContain('type="file"')
    expect(html).not.toContain('kon niet veilig')
  })
  it('toont het bestaande uploadformulier uitsluitend bij activering', () => {
    const html = renderToStaticMarkup(<LogoManager organization={organization} uploadEnabled />)
    expect(html).toContain('type="file"')
    expect(html).toContain('image/png,image/jpeg,image/webp')
  })
  it('behoudt een bestaand logo en de verwijderactie bij uitgeschakelde upload', () => {
    const html = renderToStaticMarkup(<LogoManager organization={{ ...organization, logoStorageKey: '11111111-1111-4111-8111-111111111111.webp' }} />)
    expect(html).toContain('Logo van Testbedrijf')
    expect(html).toContain('Logo verwijderen')
    expect(html).not.toContain('type="file"')
  })
})
