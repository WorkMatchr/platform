# Terminologie en platformbeheernavigatie — lokale correctie

De onderstaande informatie beschrijft de oorspronkelijke correctie. Zie [de geïntegreerde release van 19 november 2026](platformbeheer-v2-release.md) voor de actuele Academy-basis, acceptatie en het deploymentvoorstel.

## Besluit en afbakening

Product Owner-besluit 15 november 2026: acht hoofdonderdelen; Opdrachtgevers en Opdrachten & matching zijn samengevoegd. Basis: productiecorrectie d77f2e7cde6805e451c66ee1203251770e9ceccb. Branch: codex/admin-terminology-navigation. Geen deployment of productiegegevenswijziging.

De afzonderlijke Academy-inhoudsreparatie 06a6cb3aee4497286ea2f1ab9b646185c8a9df31 is niet opgenomen: de navigatiecorrectie wijzigt geen Academy-rechten, inhoud, schakelaars of certificaatbewerking. Beide correcties moeten vóór een eventuele gezamenlijke uitrol expliciet worden gecombineerd en gecontroleerd.

## Terminologie

| Oud | Nieuw | Betekenis |
| --- | --- | --- |
| Dienstverlener(s), aanbieder(s) | Professional(s) | Expertise aanbiedende personen en partijen |
| Dienstverlenersprofiel | Professioneel profiel | Bestaand profiel, URL blijft gelijk |
| Bedrijf als accountkeuze | Opdrachtgever | Opdrachten plaatsen en professionals zoeken |
| Opdrachtgever(s) | Opdrachtgever(s) | Bestaande doelgroepnaam behouden |
| Gebruiker(s) | Gebruiker(s) / gebruikersaccounts | Individuele inlogaccounts |
| Organisatie(s) | Organisatie(s) | Juridische of organisatorische entiteit |

Correcties betreffen publieke copy, accountlabels, profielnavigatie, Marketplace-meldingen, beheeroverzichten en CSV-rapportage. De mail- en notificatiebron is gericht doorzocht; bestaande teksten die al professionals gebruiken blijven gelijk. Nieuwe meldingen gebruiken de nieuwe terminologie; historische meldingen en notities worden niet herschreven. Technische routes, API-velden, enums, provider-identifiers en de opgeslagen beheercategorie Dienstverleners blijven behouden; die categorie wordt uitsluitend bij weergave vertaald.

## Definitieve navigatie en bestaande routes

Alle onderstaande routes beginnen met /platformbeheer, tenzij anders aangegeven.

| Hoofdonderdeel | Onderdeel → route |
| --- | --- |
| Dashboard | Dashboard → /platformbeheer; Actiecentrum → /actiecentrum; Trends → /trends; Rapportages → /rapportages |
| Opdrachtgevers & opdrachten | Opdrachtgevers → /organisaties?audience=clients; Organisaties en accounts → /organisaties; Opdrachten → /opdrachten; Matching en uitnodigingen → /opdrachten?view=matching; Offertes en gunningen → /opdrachten?view=quotes |
| Professionals | Professionals → /dienstverleners; Reviews → /reviewer; Goedkeuringen → /approver; Betrouwbaarheid → /marketplace/betrouwbaarheid |
| Financiën | Overzicht & abonnementen → /financien; Betalingen → /financien/betalingen; Facturen → /financien/facturen; Terugbetalingen → /financien/terugbetalingen; Credits & marketplace → /marketplace; Prijzen & bedrijfsregels → /marketplace/regels |
| Academy | Cursussen & resultaten → /academy/cursussen; Certificaten → /academy/certificaten; Certificaatsjablonen → /academy/certificaten/sjablonen |
| Wijzers & kennis | Kennisbeheer → /kennisbank; Bronnen toevoegen → /kennisbank/bronnen/uploaden; Beoordelingen → /kennisbank/beoordelingen; Meldingen → /kennisbank/meldingen |
| Platforminstellingen | Instellingen → /instellingen; Tradingtoegang → /trading/toegang |
| Beveiliging & audit | Audit → /auditor; Platformbeheerders → /platformbeheerders |

Binnen Organisaties en accounts blijft de bestaande route /platformbeheer/gebruikers bereikbaar via Gebruikersaccounts bekijken. Organisaties behouden hun detailpagina en organisatiegebonden gebruikersbeheer. Bestaande detailroutes blijven bij hun juiste hoofdstuk horen; gebruikersbeheer valt onder Organisaties en accounts, creditdetail onder Financiën, communicatie-audit onder Beveiliging & audit. Beide bestaande beheershells gebruiken één menu-inhoud. Auditor/MEMBER behoudt uitsluitend de bestaande auditnavigatie. De serverguards zijn ongewijzigd.

## Filterbetekenis en grenzen

- Opdrachtgevers: CLIENT én BOTH; expliciete bestaande type-, status- en tekstfilters blijven aanvullend gelden.
- Matching en uitnodigingen: opdrachten in OPEN/MATCHING/AWAITING_RESPONSES of met bestaande selecties of uitnodigingen. Het betreft een gefilterd opdrachtsoverzicht, geen nieuw workflowdashboard.
- Offertes en gunningen: opdrachten met daadwerkelijk bestaande offertes of een gunningsbesluit. Bestaande tellers voor uitnodigingen/offertes en gunningsdatum zijn zichtbaar gemaakt. Dit creëert geen recht om offertes te wijzigen of namens een opdrachtgever te gunnen.
- Beide opdrachtweergaven behouden de bestaande begrenzing: maximaal 100 niet-gearchiveerde opdrachten. De opdrachtfilter en selectie leiden naar bestaande detailpagina's.
- Wijzers & kennis heeft bestaand kennisbeheer. Er is geen afzonderlijke generieke wijzerontwerper in deze beheernavigatie; er is geen lege beheerpagina toegevoegd.
- Een afzonderlijk globaal offertedetail- of uitnodigingsbewerkingsscherm is niet toegevoegd. De nieuwe menuopties ontsluiten uitsluitend de bestaande opdrachten en hun beschikbare gegevens.

## Productreview

PC-014/015: zichtbare terminologie aangepast volgens expliciet besluit; technische contracten behouden. PC-035: links benoemen bestaande weergaven. PC-052: geen nieuwe rechten; server-side beheercontrole blijft vóór de queries. PC-063: bestaande ombrekende hoofd- en subnavigatie, aanraakdoelen en toetsenbordlinks behouden. Geen schema-, migratie-, betaal- of Academy-schakelaarwijziging.

## Eerste validatie (historie; vervangen door de aanvullende acceptatie hieronder)

- Gerichte regressieronde: 221/221 PASS in 31 bestanden (navigatie, shell-rendering, filters, autorisatie, profielpresentatie, Marketplace en e-mail).
- Aanvullende account-/registratieronde: 16/16 PASS in vier bestanden; gedeeltelijke overlap met de eerste ronde.
- npm run lint: PASS, nul fouten en vier bestaande Next.js-waarschuwingen over window.location.assign. De laatste accountlabelcorrecties zijn aanvullend gelint: nul fouten, één van die bestaande waarschuwingen.
- npm run typecheck: PASS na verwijderen van uitsluitend de achtergebleven gegenereerde .next-cache van de afzonderlijke Academy-branch.
- npm run build: BLOCKED, exitcode 1. Prisma-generatie PASS met synthetische lokale DATABASE_URL. Turbopack/PostCSS faalt bij de ongewijzigde account-shell-v02.module.css: 'node process exited before we could connect to it with exit code: 0'. Dit is dezelfde foutcategorie als de eerdere lokale buildblokkade; er is geen CSS- of buildconfiguratiewijziging gedaan en geen succesvolle productiebuild aangetoond.
- Navigatiecomponenten, actieve queryweergaven, alle bestaande platformbeheerpagina's en auditorisolatie zijn geautomatiseerd gecontroleerd. De bestaande responsieve structuur en horizontaal scrollbare tabellen zijn behouden. Een volledige visuele en interactieve browseracceptatie op desktop en mobiel blijft OPEN; componentrendering is daarvan geen vervanging.
- 105 migratiebestanden aanwezig en Git-diff tegen d77f2e7 leeg. Prisma-schema, dependencies, autorisatiebeleid en Academy-code ongewijzigd.
- Productiebeoordeling: nog geen uitrolvrijgave. Eerst een geslaagde build en de resterende browseracceptatie; daarna afzonderlijke Product Owner-autorisatie. Geen push, deployment, provideractie of databasewijziging uitgevoerd.

Lokale bewijsbestanden staan buiten Git onder .local-storage/navigation-tests-final.log, navigation-account-tests.log, navigation-lint.log, navigation-account-lint.log, navigation-typecheck-clean.log en navigation-build.log.

## Aanvullende testcorrectie en vrijgavevoorstel — 15 november 2026

De gedeelde buildblokkade is onafhankelijk opgelost: de lokale sandbox weigerde de TCP-verbinding tussen Turbopack en zijn PostCSS-worker (`EACCES`). De ongewijzigde productiebuild slaagt met goedgekeurde uitvoeringsrechten voor die localhostverbinding. Geen bundler-, dependency- of applicatiecorrectie nodig.

De twee achtergebleven testbestanden mockten alleen `usePathname`, terwijl het menu ook `useSearchParams` gebruikt. Beide mocks zijn aangevuld. De oude groepen Trading/Systeem en Dagelijks beheer/Financieel zijn vervangen door verwachtingen voor het al goedgekeurde menu. De shelltest controleert nu alle acht hoofdonderdelen in volgorde. De interactietest behoudt onafhankelijk openen/sluiten, volgen van de actieve route en toetsenbordfocus. De auditorcontrole behoudt alleen de auditgroep en de toegestane auditlink. Er is geen applicatiecode gewijzigd en geen functionele afwijking aangetoond.

- Vier oorspronkelijke fouten: **4/4 PASS**.
- Dezelfde vastgelegde navigatieregressiesuite als bij het buildonderzoek: **204/204 PASS, 32/32 bestanden, nul overgeslagen**. Dit is de concrete selectie; de eerdere 221- en 16-testselecties waren deels overlappend en worden niet als nieuw uitgevoerd gerapporteerd.
- `npm run lint`: **PASS**, nul fouten en vier bestaande waarschuwingen in ongewijzigde authenticatiecomponenten.
- `npm run build`: **PASS**, exitcode 0; TypeScript en statische paginageneratie geslaagd. Lokale synthetische configuratie, geen database- of providerverbinding. De automatisch gegenereerde wijziging aan `next-env.d.ts` is niet in de correctie opgenomen.
- `git diff --check`: **PASS**. De twee geteste bestanden zijn met Git-blob-ID's vastgelegd, zodat de aanvullende commit aan de daadwerkelijk geteste inhoud kan worden gekoppeld. Geschoonde logs, de volledige lijst van 32 testbestanden en deze koppeling staan lokaal in het bestaande WorkMatchr-dossier onder `.local-storage/navigation-closeout-20261115/`.
- Gewijzigd: uitsluitend `platform-admin-navigation-interaction.test.tsx`, `platform-admin-shell.test.tsx` en dit document. Antwoorden, autorisaties, routes, Marketplace, financiële code en Academy-code zijn ongewijzigd.

### Voorgestelde vrijgavevolgorde

1. **Eerst Academy afronden.** Behoud kandidaat `06a6cb3aee4497286ea2f1ab9b646185c8a9df31` en het bestaande bewijs (productiebuild en 67/67 gerichte tests PASS). Vóór uitrol de kandidaat vergelijken met de dan actuele productiecommit en een expliciet deployment-/configuratiebesluit verkrijgen. De bestaande gesloten studentruntime blijft behouden; certificaatconceptbewerking en eventuele gegevensoverdracht blijven afzonderlijk te autoriseren. Na geautoriseerde uitrol beoordeelt de Product Owner concept openen, aanpassen, opslaan, heropenen en voorbeeldweergave, inclusief mobiele bediening en onbevoegde toegang. Geen echte certificaatuitgifte als onderdeel van deze correctie.
2. **Daarna beheernavigatie.** `e91f8890fc41e1d12eea0e15fae68e90f81e7b44` en de aanvullende testcorrectie zijn nog niet met Academy geïntegreerd. Beide oorspronkelijke correcties hebben ouder `d77f2e7cde6805e451c66ee1203251770e9ceccb`. De losse navigatiebranch mag daarom niet over de Academy-uitrol heen worden gedeployed. Bereid eerst een expliciet gecontroleerde vervolgtkandidaat voor die de dan vrijgegeven Academy-code én beide navigatiecommits behoudt. Controleer de gecombineerde diff en voer de gerichte Academy-/navigatiesuites en build op die kandidaat uit. Geen brede heraudit.
3. Leg voor iedere stap de exacte te publiceren SHA, configuratiewijzigingen, geldige terugkeerdeployment en postdeploymentcontroles voor aan de Product Owner. Bij navigatie terugkeren naar de voorafgaande Academy-release, zodat die correctie behouden blijft. De browsercontrole omvat de acht hoofdonderdelen, bestaande deeplinks en filters, Account/Uitloggen, auditorbeperking, desktop, mobiel en toetsenbord. Afzonderlijk uitrolakkoord blijft noodzakelijk; in deze opdracht is niets gemerged, gedeployed of in de database gewijzigd.

De lokale testcorrectie heft de vier testblokkades op. Dit is technische acceptatie van de afzonderlijke navigatiecorrectie, geen reeds uitgevoerde integratie- of productieacceptatie.

## Gewijzigde bestanden

- docs/PRODUCT_CONSTITUTION.md
- docs/README.md
- docs/admin-terminology-navigation.md
- src/app/aanbiedersdossier/bedrijfsgegevens/page.tsx
- src/app/aanbiedersdossier/diensten-en-ervaring/page.test.tsx
- src/app/aanbiedersdossier/error.tsx
- src/app/aanbiedersdossier/layout.tsx
- src/app/aanbiedersdossier/loading.tsx
- src/app/aanbiedersdossier/page.tsx
- src/app/aanbiedersdossier/profiel/page.tsx
- src/app/aanbiedersdossier/provider-onboarding-interface.test.ts
- src/app/account/account-view-model.ts
- src/app/beheer/dossiers/[providerProfileId]/page.tsx
- src/app/beheer/marktplaats/page.tsx
- src/app/contact/page.tsx
- src/app/offertes/quote-presentation.test.tsx
- src/app/opdrachten/[assignmentId]/dienstverleners/[providerProfileId]/page.tsx
- src/app/opdrachten/[assignmentId]/offertes/page.tsx
- src/app/opdrachten/[assignmentId]/selectie/page.tsx
- src/app/opdrachten/page.tsx
- src/app/organisatie/page.tsx
- src/app/platformbeheer/actiecentrum/page.tsx
- src/app/platformbeheer/dienstverleners/[providerProfileId]/page.tsx
- src/app/platformbeheer/dienstverleners/page.tsx
- src/app/platformbeheer/instellingen/page.tsx
- src/app/platformbeheer/opdrachten/[assignmentId]/page.tsx
- src/app/platformbeheer/opdrachten/page.tsx
- src/app/platformbeheer/organisaties/page.tsx
- src/app/platformbeheer/platform-admin-actions.test.ts
- src/app/platformbeheer/rapportages/page.tsx
- src/app/public-audience-pages.test.tsx
- src/app/voor-professionals/page.tsx
- src/components/assignments/assignment-interface.test.ts
- src/components/assignments/assignment-publication-actions.tsx
- src/components/auth/register-form.test.tsx
- src/components/auth/register-form.tsx
- src/components/layout/account-navigation-menu.test.tsx
- src/components/layout/header-model.test.ts
- src/components/layout/header-model.ts
- src/components/layout/header.test.tsx
- src/components/organizations/organization-form.tsx
- src/components/platform-admin/platform-admin-navigation-menu.test.tsx
- src/components/platform-admin/platform-admin-navigation-menu.tsx
- src/components/platform-admin/platform-admin-shell-v02.test.tsx
- src/components/platform-admin/platform-admin-shell-v02.tsx
- src/components/platform-admin/test-account-switcher.tsx
- src/components/providers/provider-breadcrumbs.tsx
- src/components/providers/provider-decision-profile.test.tsx
- src/components/providers/provider-dossier-navigation.test.ts
- src/components/providers/provider-dossier-navigation.tsx
- src/components/providers/provider-pro-badge.test.tsx
- src/content/public-homepage.ts
- src/lib/account-types/account-type-policy.ts
- src/lib/assignments/assignment-policy.test.ts
- src/lib/marketplace/assignment-scope-service.ts
- src/lib/marketplace/marketplace-errors.ts
- src/lib/marketplace/matching-rules.test.ts
- src/lib/marketplace/matching-service.ts
- src/lib/marketplace/participation-service.ts
- src/lib/marketplace/quote-service.ts
- src/lib/platform-admin/platform-admin-advice.test.ts
- src/lib/platform-admin/platform-admin-advice.ts
- src/lib/platform-admin/platform-admin-list-filters.test.ts
- src/lib/platform-admin/platform-admin-navigation-v02.test.ts
- src/lib/platform-admin/platform-admin-navigation-v02.ts
- src/lib/platform-admin/platform-admin-navigation.test.ts
- src/lib/platform-admin/platform-admin-navigation.ts
- src/lib/platform-admin/platform-admin-query-service.ts
- src/lib/platform-admin/platform-admin-report.ts
- src/lib/providers/provider-decision-profile-service.test.ts
- src/lib/providers/provider-dossier-completeness.test.ts
- src/lib/providers/provider-errors.ts
