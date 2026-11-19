# Platformbeheer V2 — geïntegreerde lokale correctierelease

## Basis en afbakening

Product Owner-opdracht 19 november 2026. Branch `codex/platformbeheer-v2-release`, rechtstreeks gebaseerd op de geaccepteerde productiecommit `c5a5e21b73b14453211ba2b1362fe7e4e8c110a6`. De releasecommit is de commit die dit document bevat.

De reeds goedgekeurde wijzigingen van `e91f8890fc41e1d12eea0e15fae68e90f81e7b44` en testcorrectie `7e6406968e4014a823ce9f377bcf5ab07c69480f` zijn geïntegreerd. De oorspronkelijke branches/commits zijn behouden. Conflicten in de documentatie-index en twee menudefinities zijn opgelost met behoud van de actuele Academy-functionaliteit en de labels **Bewijs van deelname** en **Deelnamesjablonen**. Er is geen nieuw menuontwerp of nieuwe module gemaakt.

## Definitieve navigatie

1. Dashboard.
2. Opdrachtgevers & opdrachten.
3. Professionals.
4. Financiën.
5. Academy.
6. Wijzers & kennis.
7. Platforminstellingen.
8. Beveiliging & audit.

Onder Opdrachtgevers & opdrachten staan uitsluitend bestaande routes:

| Onderdeel | Bestaande route |
| --- | --- |
| Opdrachtgevers | `/platformbeheer/organisaties?audience=clients` |
| Organisaties en accounts | `/platformbeheer/organisaties` |
| Opdrachten | `/platformbeheer/opdrachten` |
| Matching en uitnodigingen | `/platformbeheer/opdrachten?view=matching` |
| Offertes en gunningen | `/platformbeheer/opdrachten?view=quotes` |

De twee laatste onderdelen zijn de eerder goedgekeurde gefilterde opdrachtsoverzichten, geen nieuwe bewerkingsmodules. Organisaties van type CLIENT én BOTH verschijnen bij Opdrachtgevers. De bestaande filters en begrenzing tot 100 niet-gearchiveerde opdrachten blijven gelden. Gebruikersaccounts blijven bereikbaar vanuit Organisaties en accounts en via hun bestaande directe URL.

## Behoud en productreview

- De standaard beheershell toont twee niveaus: acht hoofdstukken en de subnavigatie van het actieve hoofdstuk. De bestaande legacy-shell blijft bereikbaar en gebruikt dezelfde menubron.
- Platformbeheer gebruikt dezelfde bestaande design tokens voor alle beheerrollen; er is geen nieuwe rolkleur, stylesheet of parallel designsysteem toegevoegd.
- Zichtbare copy gebruikt Opdrachtgevers en Professionals. Gebruikers blijft de term voor inlogaccounts; Organisaties voor de entiteiten. Historische opgeslagen categorieën blijven intact en worden bij weergave vertaald.
- Technische routes, identifiers, API-contracten en de server-side beheerautorisatie zijn behouden. Auditor/MEMBER houdt uitsluitend de auditnavigatie; een zichtbaar menu verleent geen extra rechten.
- Academy-applicatiebestanden, cursusbundels, financiële code, dependencies, Prisma-schema en alle 105 migraties zijn bytegelijk aan de productie-basis. Marketplace-serviceverschillen beperken zich tot de eerder goedgekeurde zichtbare teksten.
- Cursusbeheer, bronbescherming, conceptversies, vrageneditor, interne vaststelling en synthetisch Bewijs van deelname blijven behouden. `LEARNING_RUNTIME_ENABLED=false` blijft een verplichte deploymentvoorwaarde.
- Geen productieverbinding, deployment, configuratiewijziging, cursusimport, echte provideractie of productiedatamutatie uitgevoerd.

PC-014/015: consistente termen met behoud van contracten. PC-035: echte bestemmingen en herkenbare filters. PC-052: ongewijzigde servergrenzen. PC-062/063: toetsenbord, focus en mobiele weergave worden in de lokale browser geverifieerd. De Product Owner beoordeelt de uiteindelijke productie-uitrol pas na afzonderlijke autorisatie.

## Validatie

| Controle | Werkelijk resultaat |
| --- | --- |
| Gerichte regressies | 920 tests PASS, 122 bestanden; nul resterende FAIL/SKIP. |
| Eerste testronde | 893 PASS / 1 FAIL: lokale testvoorbereiding las UTF-8 verkeerd. Applicatielabel bleef correct. Testbestand opnieuw als UTF-8 verwerkt. |
| Gerichte navigatieherhaling | 90/90 PASS in 19 bestanden; overlap met de eerste ronde is niet dubbel geteld. Gelijknamige geparametriseerde testgevallen zijn afzonderlijk geteld; het totaal is berekend uit de laatste uitvoering per testbestand. |
| PostgreSQL 18 | 105 migraties toegepast op tijdelijke database; 14/14 Academy-, autorisatie-, behouds- en versietests PASS. Herhaalde fixture-opbouw is niet als extra unieke dekking geteld. |
| Browser | 6/6 controlegroepen PASS in een verse headless Edge-sessie op de lokale productiebuild; uitsluitend synthetische gebruikers en database. |
| Desktop / mobiel / toetsenbord | Acht hoofdstukken, vijf subonderdelen, actieve links, Enter/Tab, twee navigatieniveaus en geen horizontale pagina-overflow op 390 px. Screenshots visueel gecontroleerd. De mobiele opname toont de navigatie/focus tijdens de routeovergang; bestemmingspagina’s zijn afzonderlijk doorlopen. |
| Academy | Drie bronversies, versie-/deelnemerstatus, conceptactie, compacte vrageneditor, bestaande directe links, daadwerkelijke PDF-bytes en PNG-voorbeeld PASS. |
| Gegevensbehoud | Voor/na aantallen en rijhashes van zeven synthetische cursus-, inschrijvings-, bewijs-, offerte-, gunnings-, aankoop- en credittabellen gelijk. Geen commerciële cursusroute geopend. |
| Onbevoegde toegang | Server-side unit-/PostgreSQL-grenzen en anonieme HTTP-toegang gecontroleerd; geen nieuwe rechten. |
| TypeScript | PASS; ook opnieuw door de productiebuild gecontroleerd. |
| Lint | PASS: 0 fouten, 4 bestaande authenticatie-waarschuwingen. Nieuwe browserproef aanvullend gelint. |
| Productiebuild | `npm run build` PASS, Next.js 16.4.5 / Turbopack, 99,45 seconden, beide origins `https://www.workmatchr.nl`. Geen SecurityFatalError. Alleen synthetische, onbereikbare localhost-database tijdens build. |
| Lokale browserbuild | Afzonderlijke productiebuild met lokale origins PASS; geen productie-instellingen gebruikt. |
| Scopecontrole | 1462 gevolgde applicatie-/schema-/dependencybestanden tegen de geteste inhoud gecontroleerd. Geen wijzigingen na validatie, afgezien van documentatie en het terugzetten van het automatisch gegenereerde Next.js-referentiebestand. |

De eerste browserpoging controleerde de subnavigatie vóór de client-routewisseling was gerenderd. De test wacht nu op het zichtbare submenu. Dit vereiste geen applicatiecorrectie. Daarna slaagden alle zes controlegroepen. Alle tijdelijke PostgreSQL-containers zijn gecontroleerd verwijderd.

Geen resterende functionele regressie aangetoond. Technisch GO voor afzonderlijk geautoriseerde afgeschermde deployment; dit is geen uitgevoerde productieacceptatie. Productie en de geaccepteerde Academy-release zijn niet gewijzigd.

Bewijs staat buiten Git in `.local-storage/platformbeheer-v2` van de WorkMatchr-werkmap `d2d-public-recovery`: geselecteerde testlijsten en JSON-resultaten, lint/TypeScript/buildlogs, PostgreSQL-log, zes browserresultaten, desktop/mobile/preview-opnamen, synthetische PDF en bronhashes. Geen cookies, credentials of echte klantgegevens gecommit.

## Uitvoerbaar voorstel: afzonderlijk te autoriseren deployment

1. Controleer de exacte definitieve SHA en het ongewijzigde ouderschap vanaf `c5a5e21`. Archiveer uitsluitend die commit voor Vercel-project `platform`.
2. Voer na afzonderlijk Product Owner-akkoord maximaal één afgeschermde deployment uit met `--prod --skip-domain`. Gebruik voor build en runtime `NEXT_PUBLIC_APP_URL=https://www.workmatchr.nl` en `BETTER_AUTH_URL=https://www.workmatchr.nl`.
3. Hergebruik uitsluitend de bewezen bestaande databasebinding en veilig vastgelegde Production-instellingen. Behoud Academy-beheerflags, `LEARNING_RUNTIME_ENABLED=false`, Marketplace-planner, monitoring, contactgedrag en financiële instellingen. Geen brede secret-uitlezing, migratie of configuratiewijziging.
4. Behoud firewall en Deployment Protection. Laat `www.workmatchr.nl` gekoppeld aan de vooraf opnieuw gecontroleerde actieve Academy-release; de bekende terugkeerbasis is `dpl_9MTDgBvZuivQ4hm3tCC8PhCQEYQv` / `c5a5e21`.
5. Controleer uitsluitend read-only de nieuwe READY-status, exacte SHA, build/security, runtime-databasebinding, 105 migraties, ongewijzigde financiële gegevens en gesloten commerciële Academy. Stop bij afwijkingen.
6. Leg daarna een afzonderlijk promotiebesluit voor. Dit dossier autoriseert geen deployment of promotie.

## Gewijzigde bestanden ten opzichte van c5a5e21

- `docs/PRODUCT_CONSTITUTION.md`
- `docs/README.md`
- `docs/admin-terminology-navigation.md`
- `docs/platformbeheer-v2-release.md`
- `scripts/acceptance/academy-students/platform-admin-navigation.mjs`
- `scripts/acceptance/academy-students/run.py`
- `src/app/aanbiedersdossier/bedrijfsgegevens/page.tsx`
- `src/app/aanbiedersdossier/diensten-en-ervaring/page.test.tsx`
- `src/app/aanbiedersdossier/error.tsx`
- `src/app/aanbiedersdossier/layout.tsx`
- `src/app/aanbiedersdossier/loading.tsx`
- `src/app/aanbiedersdossier/page.tsx`
- `src/app/aanbiedersdossier/profiel/page.tsx`
- `src/app/aanbiedersdossier/provider-onboarding-interface.test.ts`
- `src/app/account/account-view-model.ts`
- `src/app/beheer/dossiers/[providerProfileId]/page.tsx`
- `src/app/beheer/marktplaats/page.tsx`
- `src/app/contact/page.tsx`
- `src/app/offertes/quote-presentation.test.tsx`
- `src/app/opdrachten/[assignmentId]/dienstverleners/[providerProfileId]/page.tsx`
- `src/app/opdrachten/[assignmentId]/offertes/page.tsx`
- `src/app/opdrachten/[assignmentId]/selectie/page.tsx`
- `src/app/opdrachten/page.tsx`
- `src/app/organisatie/page.tsx`
- `src/app/platformbeheer/actiecentrum/page.tsx`
- `src/app/platformbeheer/dienstverleners/[providerProfileId]/page.tsx`
- `src/app/platformbeheer/dienstverleners/page.tsx`
- `src/app/platformbeheer/instellingen/page.tsx`
- `src/app/platformbeheer/opdrachten/[assignmentId]/page.tsx`
- `src/app/platformbeheer/opdrachten/page.tsx`
- `src/app/platformbeheer/organisaties/page.tsx`
- `src/app/platformbeheer/platform-admin-actions.test.ts`
- `src/app/platformbeheer/rapportages/page.tsx`
- `src/app/public-audience-pages.test.tsx`
- `src/app/voor-professionals/page.tsx`
- `src/components/assignments/assignment-interface.test.ts`
- `src/components/assignments/assignment-publication-actions.tsx`
- `src/components/auth/register-form.test.tsx`
- `src/components/auth/register-form.tsx`
- `src/components/layout/account-navigation-menu.test.tsx`
- `src/components/layout/header-model.test.ts`
- `src/components/layout/header-model.ts`
- `src/components/layout/header.test.tsx`
- `src/components/organizations/organization-form.tsx`
- `src/components/platform-admin/platform-admin-navigation-interaction.test.tsx`
- `src/components/platform-admin/platform-admin-navigation-menu.test.tsx`
- `src/components/platform-admin/platform-admin-navigation-menu.tsx`
- `src/components/platform-admin/platform-admin-shell-v02.test.tsx`
- `src/components/platform-admin/platform-admin-shell-v02.tsx`
- `src/components/platform-admin/platform-admin-shell.test.tsx`
- `src/components/platform-admin/test-account-switcher.tsx`
- `src/components/providers/provider-breadcrumbs.tsx`
- `src/components/providers/provider-decision-profile.test.tsx`
- `src/components/providers/provider-dossier-navigation.test.ts`
- `src/components/providers/provider-dossier-navigation.tsx`
- `src/components/providers/provider-pro-badge.test.tsx`
- `src/content/public-homepage.ts`
- `src/lib/account-types/account-type-policy.ts`
- `src/lib/assignments/assignment-policy.test.ts`
- `src/lib/marketplace/assignment-scope-service.ts`
- `src/lib/marketplace/marketplace-errors.ts`
- `src/lib/marketplace/matching-rules.test.ts`
- `src/lib/marketplace/matching-service.ts`
- `src/lib/marketplace/participation-service.ts`
- `src/lib/marketplace/quote-service.ts`
- `src/lib/platform-admin/platform-admin-advice.test.ts`
- `src/lib/platform-admin/platform-admin-advice.ts`
- `src/lib/platform-admin/platform-admin-list-filters.test.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.test.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.ts`
- `src/lib/platform-admin/platform-admin-navigation.test.ts`
- `src/lib/platform-admin/platform-admin-navigation.ts`
- `src/lib/platform-admin/platform-admin-query-service.ts`
- `src/lib/platform-admin/platform-admin-report.ts`
- `src/lib/providers/provider-decision-profile-service.test.ts`
- `src/lib/providers/provider-dossier-completeness.test.ts`
- `src/lib/providers/provider-errors.ts`
