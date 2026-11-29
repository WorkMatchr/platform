import { describe, it, expect } from 'vitest'
import { startPagePath } from './account-start-page'
describe('personal start page', () => {
 it.each([['ORGANIZATION','/organisatie'],['WORK','/dashboard'],['INVOICES','/credits'],['SETTINGS','/account'],['https://evil.invalid','/organisatie']])('maps %s to a local allowed route', (value, path) => expect(startPagePath(value, true, true)).toBe(path))
 it('refuses professional finance for clients', () => expect(startPagePath('INVOICES', false, true)).toBe('/account'))
 it('requires organization creation before tenant pages', () => expect(startPagePath('WORK', true, false)).toBe('/organisatie/nieuw'))
 it('allows settings without an organization', () => expect(startPagePath('SETTINGS', false, false)).toBe('/account'))
})
