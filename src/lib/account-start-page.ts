export const startPages = { WORK: 'Werk', ORGANIZATION: 'Organisatie', INVOICES: 'Facturen', SETTINGS: 'Instellingen' } as const
export type StartPage = keyof typeof startPages
export function startPagePath(value: string, professional: boolean, hasOrganization: boolean) {
  if (!hasOrganization) return value === 'SETTINGS' ? '/account' : '/organisatie/nieuw'
  switch (value) {
    case 'WORK': return '/dashboard'
    case 'INVOICES': return professional ? '/credits' : '/account'
    case 'SETTINGS': return '/account'
    default: return '/organisatie'
  }
}
