import Link from 'next/link'
const sections = [
 ['A. Bedrijfsgegevens', '/aanbiedersdossier/bedrijfsgegevens'],
 ['B. Sectoren', '/aanbiedersdossier/diensten-en-ervaring#sectoren'],
 ['C. Diensten en specialismen', '/aanbiedersdossier/diensten-en-ervaring#diensten'],
 ['D. Werkgebieden', '/aanbiedersdossier/diensten-en-ervaring#werkgebied'],
] as const
export function OrganizationOnboardingSteps({ organizationExists }: { organizationExists: boolean }) {
 return <nav aria-label="Bedrijfsprofiel" className="grid gap-4 sm:grid-cols-2">{sections.map(([label, href], index) => organizationExists || index === 0
  ? <Link key={label} href={organizationExists ? href : '#bedrijfsgegevens'} className="rounded-card border border-border bg-surface p-5 font-semibold">{label}</Link>
  : <div key={label} className="rounded-card border border-border p-5"><p className="font-semibold">{label}</p><p className="mt-1 text-sm text-text-secondary">Beschikbaar na het opslaan van uw bedrijfsgegevens.</p></div>)}</nav>
}
