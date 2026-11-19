import type { PlatformMembershipRole } from './platform-admin-policy'

const link = (path: string, label: string) => ({ href: `/platformbeheer${path}`, label })

export const platformAdminChapters = [
  { label: 'Dashboard', items: [link('', 'Dashboard'), link('/actiecentrum', 'Actiecentrum'), link('/trends', 'Trends'), link('/rapportages', 'Rapportages')] },
  { label: 'Opdrachtgevers & opdrachten', items: [link('/organisaties?audience=clients', 'Opdrachtgevers'), link('/organisaties', 'Organisaties en accounts'), link('/opdrachten', 'Opdrachten'), link('/opdrachten?view=matching', 'Matching en uitnodigingen'), link('/opdrachten?view=quotes', 'Offertes en gunningen')] },
  { label: 'Professionals', items: [link('/dienstverleners', 'Professionals'), link('/reviewer', 'Reviews'), link('/approver', 'Goedkeuringen'), link('/marketplace/betrouwbaarheid', 'Betrouwbaarheid')] },
  { label: 'Financiën', items: [link('/financien', 'Overzicht & abonnementen'), link('/financien/betalingen', 'Betalingen'), link('/financien/facturen', 'Facturen'), link('/financien/terugbetalingen', 'Terugbetalingen'), link('/financien/kortingen', 'Kortingen en kortingscodes'), link('/marketplace', 'Credits & marketplace'), link('/marketplace/regels', 'Prijzen & bedrijfsregels')] },
  { label: 'Academy', items: [link('/academy/cursussen', 'Cursussen & resultaten'), link('/academy/certificaten', 'Bewijs van deelname'), link('/academy/certificaten/sjablonen', 'Deelnamesjablonen')] },
  { label: 'Wijzers & kennis', items: [link('/kennisbank', 'Kennisbeheer'), link('/kennisbank/bronnen/uploaden', 'Bronnen toevoegen'), link('/kennisbank/beoordelingen', 'Beoordelingen'), link('/kennisbank/meldingen', 'Meldingen')] },
  { label: 'Platforminstellingen', items: [link('/instellingen', 'Instellingen'), link('/trading/toegang', 'Tradingtoegang')] },
  { label: 'Beveiliging & audit', items: [link('/auditor', 'Audit'), link('/platformbeheerders', 'Platformbeheerders')] },
]

export function getPlatformAdminChapters(role: PlatformMembershipRole) {
  return role === 'MEMBER'
    ? [{ label: 'Beveiliging & audit', items: [link('/auditor', 'Audit')] }]
    : platformAdminChapters
}

export function getPlatformAdminActiveItem(pathname: string, role: PlatformMembershipRole, search = '') {
  const chapters = getPlatformAdminChapters(role)
  // Detail routes belong to the most specific existing management screen.
  const path = /\/dienstverleners\/[^/]+\/credits$/.test(pathname)
    ? '/platformbeheer/marketplace'
    : pathname.startsWith('/platformbeheer/communicatie/') ? '/platformbeheer/auditor'
    : pathname === '/platformbeheer/gebruikers' || pathname.startsWith('/platformbeheer/gebruikers/') ? '/platformbeheer/organisaties' : pathname
  return chapters.flatMap((chapter) => chapter.items.map((item) => ({ chapter, item })))
    .filter(({ item }) => matchesPlatformAdminLocation(path, search, item.href))
    .sort((a, b) => b.item.href.length - a.item.href.length)[0]
}

/** Query filters select existing views; detail paths retain their parent screen. */
export function matchesPlatformAdminLocation(pathname: string, search: string, href: string) {
  const [base, query] = href.split('?')
  if (!(pathname === base || (base !== '/platformbeheer' && pathname.startsWith(base + '/')))) return false
  if (!query) return true
  const actual = new URLSearchParams(search)
  return pathname === base && [...new URLSearchParams(query)].every(([key, value]) => actual.get(key) === value)
}
