export function AcademyVersionStatus({ version }: { version: { versionStatus: string; publicationStatus: string; available: boolean; offered: boolean; currentInternal: boolean; participantCount: number } }) {
  return <dl className="grid gap-2 rounded-card border border-border p-3 text-sm sm:grid-cols-2">
    <div><dt className="font-semibold">Versiestatus</dt><dd>{version.versionStatus}</dd></div>
    <div><dt className="font-semibold">Publicatiestatus</dt><dd>{version.publicationStatus}</dd></div>
    <div><dt className="font-semibold">Beschikbaar voor deelnemers</dt><dd>{version.available ? 'Ja — alleen met een geldig cursusrecht' : 'Nee'}</dd></div>
    <div><dt className="font-semibold">Huidige intern vastgestelde versie</dt><dd>{version.currentInternal ? 'Ja' : 'Nee'}</dd></div>
    <div><dt className="font-semibold">Aangeboden aan nieuwe deelnemers</dt><dd>{version.offered ? 'Ja — volgens de geldende toelatingsvoorwaarden' : 'Nee'}</dd></div>
    <div><dt className="font-semibold">Bestaande inschrijvingen op deze versie</dt><dd>{version.participantCount}</dd></div>
  </dl>
}
