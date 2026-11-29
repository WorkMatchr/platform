'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import Link from '@/components/ui/navigation-link'
import type { HeaderViewModel } from './header-model'
import { WorkspaceShell, workspaceFocus } from './workspace-shell'
import styles from './account-workspace-content.module.css'

export function AccountWorkspaceShell({ model, banner, children }: { model: HeaderViewModel; banner: ReactNode; children: ReactNode }) {
  const pathname = usePathname()
  const providerDossier = pathname === '/aanbiedersdossier' || pathname.startsWith('/aanbiedersdossier/')
  const chapters = model.navigationGroups.filter(group => group.links.length).map(group => ({
    label: group.label,
    items: providerDossier && group.key === 'organization'
      ? group.links.filter(link => link.href !== '/aanbiedersdossier/diensten-en-ervaring')
      : group.links,
  }))
  const navigationPath = providerDossier ? "/organisatie" : pathname
  const active = chapters.flatMap(chapter => chapter.items.map(item => ({ chapter, item, exact: navigationPath === item.href })))
    .filter(({ item }) => navigationPath === item.href || navigationPath.startsWith(`${item.href}/`))
    .sort((a, b) => b.item.href.length - a.item.href.length)[0]
  return <div data-account-shell="v02" data-account-layout="shared" data-workspace-theme={model.workspaceTheme} className="lg:h-dvh lg:overflow-hidden">
    <WorkspaceShell chapters={chapters} active={active}
      identity={model.organizationRoleLabel ?? 'Instellingen'}
      homeHref="/" homeLabel="WorkMatchr, naar de homepage" brandLabel={<span className="text-sm font-semibold">Mijn omgeving</span>}
      headerActions={<Link href="/start" className={`inline-flex min-h-10 items-center ${workspaceFocus}`}>Mijn omgeving</Link>}
      navigationLabel="Accounthoofdstukken" footerLabel="WorkMatchr · Beveiligde accountomgeving"
      banner={banner} contentId="main-content"
    ><div className={styles.content}>{children}</div></WorkspaceShell>
  </div>
}
