// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
const route = vi.hoisted(() => ({ pathname: '/platformbeheer/trading/toegang' }))
vi.mock('next/navigation', () => ({
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(),
}))
import { PlatformAdminNavigationMenu } from './platform-admin-navigation-menu'
afterEach(cleanup)
it('houdt Platforminstellingen en Financiën onafhankelijk en volgt daarna de actieve route', async () => {
  const view = render(<PlatformAdminNavigationMenu membershipRole="ADMIN" />)
  const settings = screen.getByText('Platforminstellingen').closest('details')!
  const finance = screen.getByText('Financiën').closest('details')!
  expect(settings.open).toBe(true); expect(finance.open).toBe(false)
  finance.open = true; fireEvent(finance, new Event('toggle'))
  await waitFor(() => expect(finance.open).toBe(true))
  settings.open = false; fireEvent(settings, new Event('toggle'))
  await waitFor(() => expect(settings.open).toBe(false))
  expect(finance.open).toBe(true)
  route.pathname = '/platformbeheer/financien/betalingen'
  view.rerender(<PlatformAdminNavigationMenu membershipRole="ADMIN" />)
  expect(settings.open).toBe(false); expect(finance.open).toBe(true)
  const link = screen.getByRole('link', {name: 'Betalingen en transacties'})
  expect(link.getAttribute('aria-current')).toBe('page')
  link.focus(); expect(document.activeElement).toBe(link)
})
