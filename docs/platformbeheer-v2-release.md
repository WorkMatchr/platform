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

## Aanvulling: ontbrekende kortingen, 19 november 2026

De Product Owner vroeg de eerder ontwikkelde kortingsfunctionaliteit vindbaar te maken via **Platformbeheer → Financiën → Kortingen en kortingscodes**. Dit hoort bij dezelfde Platformbeheer-correctie, niet bij een nieuwe module.

### Oorzaak en bestaande functionaliteit

Op productie-basis c5a5e21 én navigatiekandidaat 8763791 ontbraken zowel een algemene kortingsbeheerpagina als een menukoppeling. Dit verklaart de onzichtbaarheid ook voor een bevoegd account; er is geen aanwijzing dat een individuele accountinstelling de oorzaak was. Er is geen productieaccount gewijzigd of voor deze aanvulling uitgelezen.

Wel aanwezig sinds de financiële F3–F9-implementatie: `DiscountCode`, `DiscountRedemption`, kortingsvoorwaarden in de aankoopvalidatie, immutable aankoopsnapshots, reserveren/toepassen/vrijgeven, en de services `createDiscountCode` en `setDiscountCodeStatus` met platformautorisatie en financiële auditregistratie. De checkout kan codes verwerken. De Academy heeft daarnaast een afzonderlijke persoonlijke-codevoorbereiding met eigen gesloten-vrijgavevoorwaarden. Die functionaliteit blijft intact en wordt hier niet geactiveerd.

### Kleinste zichtbaarheidscorrectie

- Bestaande acht hoofdonderdelen behouden; één extra sublink onder Financiën naar de nu aangesloten route `/platformbeheer/financien/kortingen`.
- Uitsluitend lezend overzicht van werkelijk opgeslagen codes: type korting, status, geldigheid, minimum, gebruikslimiet, eenmaal per organisatie, nieuwe-klantvoorwaarde en pakketbeperkingen.
- Gebruik apart als toegepast, gereserveerd en vrijgegeven; actieve status wordt niet als garantie van toepasbaarheid gepresenteerd.
- Codefilter en bestaande paginering (25 codes); de laatste vijf gekoppelde aankopen verwijzen naar hun bestaande detailroute. Geen records verwijderd of vervangen.
- Academy-toewijzingen worden herkenbaar weergegeven; geen commerciële Academy-gates gewijzigd.
- Pagina én query vereisen actieve platformbeheerrechten. Bestaande mutatieservices blijven eveneens server-side beveiligd. Auditor/MEMBER krijgt geen kortingsmenu of gegevens, ook niet via een directe URL/RSC-response.
- Er zijn bewust geen nieuwe aanmaak-, wijzig-, activatie- of verwijderknoppen toegevoegd. De herstelvraag betreft zichtbaarheid; bestaande kortingspercentages, prijzen, credits, betaalverwerking en mutatieservices zijn ongewijzigd. Dit is geen claim dat een algemene bewerkinterface voor kortingscodes al bestond.

De eerdere verklaring over bytegelijke financiële applicatiecode geldt voor de oorspronkelijke integratie op 8763791. Deze aanvulling wijzigt alleen de financiële leesquery/presentatie en voegt de ontbrekende leesroute toe. Alle financiële verwerkingsservices, het datamodel, migraties, Academy-code en cursusgegevens blijven gelijk aan die integratie.

### Gerichte acceptatie op deze aanvulling

| Controle | Resultaat |
| --- | --- |
| Beheer-, navigatie-, korting- en financiële regressies | 109/109 PASS, 24 testbestanden |
| Server-side weigering | Leesquery en pagina autoriseren vóór gegevensvrijgave; bestaande aanmaak- en statusservices weigeren vóór mutatie zonder actieve ADMIN/OWNER-platformidentiteit |
| Productiebuild | PASS, Next.js 16.4.5, inclusief TypeScript, 257,06 seconden; publieke origins, synthetische onbereikbare database en gesloten Academy |
| Lint | PASS, 0 fouten en 4 bestaande authenticatiewaarschuwingen; browserproef aanvullend gelint |
| PostgreSQL/browser | 6/6 PASS op tijdelijke PostgreSQL 18 met alle 105 bestaande migraties |
| Desktop, mobiel, toetsenbord | Echte menukoppeling, codefilter, twee niveaus en geen horizontale pagina-overflow bij 390 px; screenshots gecontroleerd |
| Autorisatie in browser | Anonieme bezoeker naar login; actuele auditorrol krijgt geen codes in HTML/RSC en wordt doorverwezen |
| Gegevensbehoud | Voor/na aantallen én rijhashes identiek voor DiscountCode, DiscountRedemption, FinancialPurchase, FinancialEvent en CreditTransaction; test bevat een bestaande code, reservering en gekoppelde aankoop |
| Opruiming | Wegwerpdatabase/container na iedere poging gecontroleerd verwijderd; geen echte accounts of providers gebruikt |

Twee voorlopige browserasserties zijn gecorrigeerd: Next.js kan een veilige doorverwijzing in een gestreamde HTTP 200-response leveren; daarnaast moet op de afgeronde clientdoorverwijzing worden gewacht. De definitieve proef controleert zowel ontbrekende gegevens als de daadwerkelijke eindbestemming. Hiervoor was geen applicatie- of autorisatiewijziging nodig. Geen van deze eerste pogingen is als PASS meegeteld.

Bewijs: `.local-storage/platformbeheer-v2-discounts` in de d2d-worktree, met unit-/lint-/buildlogs. Definitieve browserresultaten en screenshots: `.local-storage/academy-students-f0cf71b9b6b34b3ea4105df1eb0846c6` in de lokale integratiewerkmap. Geen productiegegevens of secrets in Git.

### Bestanden van deze aanvulling

- `docs/platformbeheer-v2-release.md`
- `scripts/acceptance/academy-students/run.py`
- `scripts/acceptance/academy-students/platform-discounts.mjs`
- `src/app/platformbeheer/financien/kortingen/page.tsx`
- `src/app/platformbeheer/financien/kortingen/page.test.tsx`
- `src/lib/finance/platform-financial-query-service.ts`
- `src/lib/finance/platform-discount-query.test.ts`
- `src/lib/finance/discount-code-presentation.ts`
- `src/lib/finance/discount-code-authorization.test.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.test.ts`

Technisch PASS voor de kortingsinzage als onderdeel van de bestaande Platformbeheer-release. Geen deployment uitgevoerd. P0 financieel onderhoud houdt voorrang: productieplanner/firewallherstel wacht op afzonderlijke toestemming. De lokale onderhoudsstatuscorrectie 055452154804ec0395496644292fbd93008bd3fc blijft apart bewaard en is niet stilzwijgend in deze navigatieaanvulling opgenomen.

## Aanvullende opdracht: vindplaatsen, dekking en productiegegevens

Volledige opdracht uit het aangeleverde bestand van 19 november 2026. Gericht aangevuld op het bovenstaande onderzoek; geen nieuw kortingsmodel of productiemutatie.

### Actuele basis en classificatie

Opnieuw read-only bevestigd: `www.workmatchr.nl` wijst naar READY-deployment `dpl_9MTDgBvZuivQ4hm3tCC8PhCQEYQv`, broncommit `c5a5e21b73b14453211ba2b1362fe7e4e8c110a6`. De lokale navigatieaanvulling `c591fcf` staat niet live. Git-historie van de relevante kortingsbestanden en beheerroute is gecontroleerd, inclusief de oorspronkelijke navigatiecorrectie en geïntegreerde Academy-basis.

| Functionaliteit | Werkelijk aangetroffen / vindplaats | Classificatie |
| --- | --- | --- |
| Percentage, vast bedrag of bonuscredits; geldigheid; totaalmaximum; eenmaal per organisatie; nieuwe klanten; pakketbeperking; minimumbedrag | `DiscountCode`, `discount-code-service.ts`; F3–F9-commit `262603341785994fe5130cf87ccffd4b64f8adfc` en migratie `20260809100000_add_financial_chain_f3_f9` | Bestaand datamodel en services; geen algemene aanmaak-/wijzigpagina of publieke beheer-API gevonden op de livebasis |
| Creditaankoop met code | `financial-purchase-service.ts` (resolveDiscount), `financial-contract.ts`, credit-purchase-checkout; `DiscountRedemption` met RESERVED/APPLIED/RELEASED en immutable FinancialPurchase-snapshot | Bestaande toepassing in aankoopketen, inclusief limieten en autorisatie; niet opnieuw gebouwd |
| Pakketkorting en Pro-voordeel | `financial-contract.ts`: pakketstaffels en 10% Pro-voordeel op credits; `pro-entitlement-service.ts` controleert de betaalde periode | Bestaande prijsregels; afzonderlijk van kortingscodebeheer, ongewijzigd |
| Kortingscode op de Pro-abonnementsprijs | Geen koppeling in de bestaande subscription-service of beheerroute aangetroffen | Niet als gebouwde functionaliteit presenteren; niet implementeren binnen deze herstelopdracht |
| Persoonlijke Academy-pilotcode | `academy-pilot-service.ts`, `academy-paid-price.ts`, `academy-paid-checkout.ts`, `LearningPilotAssignment` | Gebouwd met aparte runtime-, doelgroep-, tijd- en pilotvoorwaarden; commerciële toegang blijft gesloten |
| Persoonlijke codevoorbereiding in cursusbeheer | `/platformbeheer/academy/cursussen/[versionId]`, `personal-discount.ts`, `CourseDiscountForm`; commit `8d462ed12cac9f748ec5f0dba09056e41f1b084c` | Bestaande beheeractie, bewust alleen bij learning runtime en geschikte beheercursus; WL-001/002/003 uitgesloten. `requireAuthor` controleert eveneens runtime en operatorrechten. Geen defecte menu-autorisatie; niet losmaken van deze gates |
| Algemene Academy-account-, organisatie-, alumni- en actieprijsregels | `academy-pricing-policy.ts` bevat types, validatie, selectie en tests; commit `b742045`; de vaste betaalde pilot gebruikt de prijsfunctie | Dit bewijst geen compleet campagnebeheer. Geen algemene persistente promotietabel of bijbehorende beheerroute aangetroffen op livebasis; niet als werkende algemene module claimen |
| Kortingen onder Financiën | Nieuwe uitsluitend lezende route `/platformbeheer/financien/kortingen`, lokaal aangesloten op bestaande tabellen | Lokaal gerealiseerd, nog niet gedeployd; acht hoofdonderdelen behouden. Prijzen & bedrijfsregels blijft afzonderlijk |

Bevoegde rol: actuele actieve gebruiker met platformrol ADMIN en actieve OWNER/ADMIN-lidmaatschapsrol bij de actieve WorkMatchr-platformorganisatie. MEMBER/auditor is niet bevoegd voor deze operationele kortinginzage. De bestaande mutatieservices toetsen hun eigen server-side platformgrens; deze aanvulling wijzigt of verruimt die niet. Actoridentiteit komt voor de nieuwe pagina uit de sessie, niet uit een formulier/query.

### Productiegegevens — uitsluitend aantallen

Neon-productie, `billowing-term-15867762` / `br-odd-smoke-agf0wj9j` / `neondb`, controle 19 november 2026 20:22 UTC. Transactie expliciet READ ONLY. Geen codes, gebruikersidentiteiten of financiële referenties opgehaald.

- DiscountCode: 0 records.
- DiscountRedemption: 0 records.
- FinancialPurchase met codeverwijzing of codekorting: 0 records.
- LearningPilotAssignment: 0 toewijzingen, 0 inwisselingen.
- Afzonderlijke beperkte controle: 0 aankopen en 0 facturen met positieve pakket-, Pro- of codekorting. Dit zegt niet dat de overige financiële tabellen leeg zijn.
- Geen promotie-/campagnetabellen aangetroffen; de bestaande kortings-tabellen zijn DiscountCode en DiscountRedemption.

Een leeg productieoverzicht na uitrol is daardoor de correcte toestand. Geen verdwenen kortingsboekingen aangetoond en geen fictieve voorbeelden toegevoegd aan productie. Bestaande financiële historie is uitsluitend gelezen.

### Aanvullende minimale weergavecorrectie

Creditgebruik en Academy-inwisselingen worden niet in dezelfde tabel geregistreerd. De lokale leesquery telt nu ingewisselde `LearningPilotAssignment`-regels afzonderlijk van `DiscountRedemption`. De pagina labelt creditgebruik expliciet en toont bij persoonlijke Academy-codes de aantallen toewijzingen en inwisselingen. Geen financiële services, bedragen, statusovergangen of opgeslagen voorwaarden gewijzigd.

Gewijzigd sinds c591fcf: dit dossier, `platform-financial-query-service.ts`, `platform-discount-query.test.ts`, `financien/kortingen/page.tsx` en `page.test.tsx`.

### Wat nog ontbreekt — begrensd voorstel, niet uitgevoerd

Een algemene schermbediening voor code aanmaken en status veranderen is niet teruggevonden. Er zijn daarom geen schijnknoppen toegevoegd. Indien de Product Owner deze bediening afzonderlijk wil laten aansluiten, is het voorstel uitsluitend: sessiegebonden serveracties naar de bestaande `createDiscountCode`/`setDiscountCodeStatus`, bestaande schemavalidatie en audit hergebruiken, reden en bevestiging bij statuswijziging, herhaalde/concurrente verzoeken gericht testen, Academy-codes achter hun bestaande vrijgavegates houden. Geen nieuwe campagne-entiteit, Pro-prijsregeling, migration, retroactieve korting of bewerking van historische aankoopvoorwaarden. Voor die ontbrekende algemene bewerkbediening ligt nog geen technische vrijgaveclaim voor.

### Definitieve validatie en vrijgavevoorstel

- 164/164 gerichte korting-, beheer-, navigatie-, financiële preview- en Academy-prijsbeleidtests PASS in 26 bestanden.
- Aanvullend 17/17 Pro-financiële en Academy-pilotprijstests PASS in twee andere bestanden: totaal 181 unieke tests in 28 bestanden, zonder dubbeltelling van eerdere rondes.
- Lint PASS, nul fouten en vier bestaande authenticatiewaarschuwingen.
- Productiebuild PASS, Next.js 16.4.5 inclusief TypeScript, 80,63 seconden; synthetische onbereikbare database, publieke origins en gesloten Academy.
- 6/6 browser-/PostgreSQL 18-controles PASS: bevoegde lege/gevulde inzage, navigatie, mobiel/toetsenbord, anonieme toegang, onbevoegde HTML/RSC-toegang en ongewijzigde registraties. Alle 105 migraties toegepast op de geïsoleerde synthetische database; testcontainer na afloop gecontroleerd verwijderd. Bewijs en screenshots: `.local-storage/academy-students-5e1245bbf1714f899e94e48dfc2c077b` in de integratiewerkmap. Test-/buildlogs: `.local-storage/platformbeheer-v2-discounts` in de d2d-worktree.
- Academy-beheercode, cursusversies, Marketplace-verwerkingscode, credits, betaal-/abonnementsservices, prijzen en 105 migraties zijn ongewijzigd door deze kortingsaanvulling. Het eerdere integratiebewijs wordt daarvoor hergebruikt.

Vrijgavevoorstel: houd deze aanvulling op `codex/platformbeheer-v2-release`. Na afzonderlijke afhandeling van het P0 financiële onderhoud en expliciet Product Owner-akkoord maximaal één afgeschermde deployment van de definitieve commit met `--prod --skip-domain`, publieke origins, bestaande geldige binding/configuratie, Academy-beheerflags en `LEARNING_RUNTIME_ENABLED=false`. Behoud de huidige livealias en alle planner-/firewallinstellingen; geen migrations of data-seed. Daarna read-only controle op SHA/READY/database en bevoegd kortingsscherm, gevolgd door een afzonderlijk promotiebesluit. Deze opdracht verleent geen productie-uitvoeringsakkoord.

## Definitieve integratie — 20 november 2026

Livebasis opnieuw read-only bevestigd: c5a5e21b73b14453211ba2b1362fe7e4e8c110a6 / dpl_9MTDgBvZuivQ4hm3tCC8PhCQEYQv. d7027c0 bevat c591fcf volledig. Bestaande branch codex/platformbeheer-v2-release hergebruikt om parallelle releases te voorkomen.

Dashboardcorrectie 05545215 geïntegreerd als a8b43c2. Alleen documentatie-indexconflict; beide verwijzingen behouden. De 27-uursdrempel behoudt waarschuwingen bij ontbrekende runs en de huidige meerdaagse storing. Geen operationeel P0-herstel geclaimd: planner/firewall blijven geblokkeerd en ongewijzigd. Voor uitrol eerst het afzonderlijk geautoriseerde P0-herstel afronden; daarna de werkelijk geldende plannerbinding en firewall vastleggen en behouden.

Acht hoofdonderdelen behouden. Financiële labels verduidelijkt conform besluit; Financieel onderhoud en signalen verwijst naar het bestaande financiële overzicht via view=onderhoud. Dit is geen nieuw onderhoudsscherm of actie. Kortingsinzage blijft read-only met afzonderlijk creditgebruik en Academy-inwisselingen. Algemene codebewerking, Pro-coupons en campagnebeheer blijven buiten scope.

Bestaande centrale kleuren aangepast naar #F5F7FA, #FFFFFF, #102D4E, #126FAF en #DFE5ED. De bestaande professional-selector gebruikt voortaan dezelfde achtergrondtoken, zonder contextwissels te verwijderen. Geen nieuw designsysteem. Academy-code, cursusinhoud, financiële verwerkingsservices, vercel.json en alle 105 migraties zijn ten opzichte van live ongewijzigd. Eerder geslaagde Academy-acceptatie wordt voor ongewijzigde code hergebruikt.

Wijzigingen in deze afronding: financiële dashboardservice en test; docs/README.md, docs/financial-chain-f3-f9.md, docs/financial-maintenance-20261119.md, dit dossier; src/app/globals.css; src/lib/platform-admin/platform-admin-navigation-v02.ts; de twee bestaande platform-admin-navigation-menu/interaction-tests. De eerdere kortings- en navigatiebestanden staan hierboven volledig vermeld.

Uitvoeringsvoorstel na technische PASS én P0-afsluiting: uitsluitend de definitieve commit afgeschermd deployen met --prod --skip-domain, beide origins https://www.workmatchr.nl, bestaande geldige databasebinding en operationele Production-configuratie, Academy-beheerflags en LEARNING_RUNTIME_ENABLED=false. Geen migratie, seed, import of financiële uitvoering. Actuele livealias behouden; READY/SHA, runtimebinding, autorisaties en gesloten Academy read-only controleren. Daarna afzonderlijk akkoord voor promotie, met gecontroleerde terugkeerbasis en expliciete nacontrole van beide cronbindings. Een aliascontrole alleen bewijst niet dat de gedeelde planner correct staat. Geen productiehandeling binnen deze opdracht.

Definitieve controle: 198/198 tests in 31 bestanden PASS; TypeScript/productiebuild PASS (176,67 s); lint PASS, nul fouten en vier bestaande waarschuwingen. Eerste ronde: twee verouderde menulabelverwachtingen aangepast en één 5-seconden-timeout bij parallelle build; herhaalde volledige gerichte set zonder timeoutaanpassing PASS. Browser/PostgreSQL 18: 6/6 PASS, desktop, mobiel, toetsenbord, onbevoegde HTML/RSC en ongewijzigde financiële registraties. Synthetische database/container gecontroleerd verwijderd. Bewijs: .local-storage/platformbeheer-v2-final in d2d-worktree en .local-storage/academy-students-8d5817364b8548eaa7d89214fe556661 in integratiewerkmap. Geen nieuwe functionele regressie aangetoond; productie-GO blijft afhankelijk van P0 en afzonderlijk uitvoeringsakkoord.
