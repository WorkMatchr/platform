import Link from 'next/link'
import { SuitableAssignments } from './suitable-assignments'
import type { MarketplaceDashboardView } from '@/lib/marketplace/dashboard-query-service'
import { Card } from '@/components/ui/card'
import { LinkButton } from '@/components/ui/link-button'
import { presentAssignmentStatus } from '@/lib/assignments/assignment-presentation'
import { presentInvitationStatus } from '@/lib/marketplace/marketplace-presentation'


export function MarketplaceDashboard({ dashboard }: { dashboard: MarketplaceDashboardView }) {
  if (dashboard.kind === 'PLATFORM') {
    return (
      <div className="grid gap-5 md:grid-cols-3">
        <Card><h2 className="font-semibold">Dossiers voor beoordeling</h2><p className="mt-3 text-3xl font-bold">{dashboard.providerReviews}</p></Card>
        <Card><h2 className="font-semibold">Actieve marktprocessen</h2><p className="mt-3 text-3xl font-bold">{dashboard.activeAssignments}</p></Card>
        <Card><h2 className="font-semibold">Mislukte notificaties</h2><p className="mt-3 text-3xl font-bold">{dashboard.failedOutbox}</p></Card>
        <Card className="md:col-span-3">
          <h2 className="text-lg font-semibold">Beheeracties</h2>
          <div className="mt-4 flex flex-wrap gap-3"><LinkButton href="/beheer/dossiers" variant="outline">Open dossierbeoordeling</LinkButton>{dashboard.canManageMarketplace ? <LinkButton href="/beheer/marktplaats">Open marktplaatsbeheer</LinkButton> : <p className="self-center text-text-secondary">Uw platformrol geeft alleen toegang tot beoordeling en auditinformatie.</p>}</div>
        </Card>
      </div>
    )
  }
  if (dashboard.kind === 'PROVIDER') {
    return (
      <div className="space-y-6">
        <div className="grid gap-5 md:grid-cols-3">
          <Card><h2 className="font-semibold">Bedrijfsprofiel</h2><p className="mt-2">{dashboard.canReceiveAssignments ? 'In aanmerking voor passende opdrachten' : 'Controleer uw bedrijfsgegevens en eventuele voorwaarden'}</p><Link href="/organisatie" className="underline">Organisatie bekijken</Link></Card>
          <Card><h2 className="font-semibold">Passende opdrachten</h2><span className="mt-2 inline-flex rounded-full bg-brand-primary-subtle px-3 py-1 font-bold" aria-label={`${dashboard.suitableAssignments.length} passende opdrachten`}>{dashboard.suitableAssignments.length}</span></Card>
          <Card><h2 className="font-semibold">Credits</h2><p className="mt-2 text-text-secondary">{dashboard.creditAccount?.availableBalance ?? 0} beschikbaar · {dashboard.creditAccount?.reservedBalance ?? 0} gereserveerd</p><Link className="mt-3 inline-block underline" href="/credits">Bekijk mutaties</Link></Card>
        </div>
        <SuitableAssignments assignments={dashboard.suitableAssignments} canReceiveAssignments={dashboard.canReceiveAssignments} />
        {(['Offertes', 'Gegunde opdrachten'] as const).map(title => <Card key={title}>
          <h2 className="text-lg font-semibold">{title}</h2>
          <ul>{dashboard.quotes.filter(quote => title === 'Gegunde opdrachten' ? quote.status === 'AWARDED' : quote.status !== 'AWARDED').map(quote => <li key={quote.id} className="py-3"><Link className="underline" href={`/offertes/${quote.id}`}>{title === 'Gegunde opdrachten' ? 'Gegunde opdracht bekijken' : 'Offerte bekijken'}</Link></li>)}</ul>
          {!dashboard.quotes.some(quote => title === 'Gegunde opdrachten' ? quote.status === 'AWARDED' : quote.status !== 'AWARDED') && <p className="mt-3">{title === 'Gegunde opdrachten' ? 'Er zijn nog geen gegunde opdrachten.' : 'Er zijn nog geen offertes.'}</p>}
        </Card>)}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Uitnodigingen</h2><LinkButton href="/uitnodigingen" variant="outline">Alle uitnodigingen</LinkButton></div>
          <ul className="mt-4 divide-y divide-border">
            {dashboard.invitations.map((invitation) => <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><span>{presentInvitationStatus(invitation.status)} · deadline {invitation.deadlineAt.toLocaleDateString('nl-NL')}</span><Link href={`/uitnodigingen/${invitation.id}`} className="font-semibold underline">Bekijken</Link></li>)}
            {dashboard.invitations.length === 0 && <li className="py-4 text-text-secondary">Er zijn nog geen uitnodigingen.</li>}
          </ul>
        </Card>
      </div>
    )
  }
  return (
    <div className="space-y-6">
      <section aria-labelledby="dashboard-summary-title">
        <h2 id="dashboard-summary-title" className="sr-only">Overzicht</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: 'Actie nodig', value: dashboard.summary.actionRequired, href: '/opdrachten' as const },
            { label: 'Nog invullen', value: dashboard.summary.concepts, href: '/opdrachten' as const },
            { label: 'Gepubliceerd', value: dashboard.summary.published, href: '/opdrachten' as const },
            { label: 'Ontvangen offertes', value: dashboard.summary.submittedOffers, href: '/opdrachten' as const },
            { label: 'Actieve adviesdossiers', value: dashboard.summary.activeAdviceDossiers, href: '/adviesdossiers' as const },
            { label: 'Ongelezen notificaties', value: dashboard.summary.unreadNotifications, href: '/notificaties' as const },
          ].map((item) => (
            <Link key={item.label} href={item.href} className="rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary">
              <Card className="h-full !p-4 shadow-none sm:!p-5">
                <p className="text-sm font-semibold text-text-secondary">{item.label}</p>
                <p className="mt-1 text-2xl font-bold text-brand-dark">{item.value}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Recent gepubliceerde opdrachten</h2><LinkButton href="/opdrachten">Alle gepubliceerde opdrachten</LinkButton></div>
        <ul className="mt-4 divide-y divide-border">
          {dashboard.assignments.map((assignment) => (
            <li key={assignment.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div><p className="font-semibold">{assignment.title}</p><p className="text-sm text-text-secondary">{assignment._count.marketplaceInvitations} geselecteerd · {assignment._count.marketplaceQuotes} offertes · {presentAssignmentStatus(assignment.status)}</p></div>
              <Link href={`/opdrachten/${assignment.id}/offertes`} className="font-semibold underline">Openen</Link>
            </li>
          ))}
          {dashboard.assignments.length === 0 && <li className="py-4 text-text-secondary">Er zijn nog geen gepubliceerde opdrachten.</li>}
        </ul>
      </Card>
      <div className="flex flex-wrap gap-3">
        <LinkButton href="/opdrachten">Opdrachten</LinkButton>
        <LinkButton href="/adviesdossiers" variant="outline">Adviesdossiers</LinkButton>
        <LinkButton href="/notificaties" variant="outline">Notificaties</LinkButton>
      </div>
    </div>
  )
}
