import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { SuitableAssignments } from './suitable-assignments'
import { toAssignmentPreview } from '@/lib/marketplace/assignment-purchase-preview'

const preview = toAssignmentPreview({ id: '00000000-0000-4000-8000-000000000001', title: 'Vertrouwelijke titel',
  primarySpecialism: { name: 'Hogere veiligheidskundige (HVK)' }, sector: { name: 'Zorg' },
  employeeCount: null, desiredStartDate: null, responseDeadline: null,
  locationCity: 'Geheime locatie', locationProvince: 'Drenthe', locationRegion: null, locationCount: 1,
  allowsRemoteWork: false, maxSelections: 3 }, 25)
it('toont de veilige opdrachtkaart, deadline en bestaande detailroute zonder betaalmuur te omzeilen', () => {
  const html = renderToStaticMarkup(<SuitableAssignments canReceiveAssignments assignments={[{ id: 'invitation', deadlineAt: new Date('2030-01-01T12:00:00Z'), preview }]} />)
  for (const text of ['Passende opdrachten', '(1)', 'Zorg', 'Drenthe', 'Reageren tot', '/uitnodigingen/invitation', '25 credits']) expect(html).toContain(text)
  expect(html).not.toContain('Vertrouwelijke titel')
  expect(html).not.toContain('Geheime locatie')
})
it('verwijst een geblokkeerde organisatie naar de toelatingsstatus', () => {
  const html = renderToStaticMarkup(<SuitableAssignments canReceiveAssignments={false} assignments={[]} />)
  expect(html).toContain('toelatingsstatus')
  expect(html).not.toContain('href="/opdrachten')
})
it('maakt bij toegelaten organisaties onderscheid tussen publicatie en uitnodiging', () => {
  expect(renderToStaticMarkup(<SuitableAssignments canReceiveAssignments assignments={[]} />)).toContain('pas na matching')
})
