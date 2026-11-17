# Geïntegreerde Academy-beheercorrectie

## Aanvulling: twee resterende acceptatiepunten, 16 november 2026

Basis `ee9f8d5f1843674a49eb58717dbd88dc3301f83e`, acceptatiedeployment `dpl_4G525jnz7AMYgox4HAeTDk15Ji8N`. Databaseverbinding, beheerlogin, cursusinzage en firewallherstel zijn reeds bevestigd. Deze aanvulling heropent die controles niet en autoriseert geen uitvoering.

**Certificaatvoorbeeld:** de gemelde tekst komt uitsluitend uit `ORIGIN_DENIED` in de preview-POST-route, vóór autorisatie en PDF-generatie. Die route vergelijkt `Origin` exact met `NEXT_PUBLIC_APP_URL`; Better Auth gebruikt `BETTER_AUTH_URL`. De gerichte routeproef reproduceert HTTP 403 bij verschillende origins en HTTP 200 met PDF/PNG-respons bij gelijke origins en bevoegd beheer. Andere origins blijven 403. De routeproef mockt de renderer; de bestaande PostgreSQL-proef controleert daarnaast de echte PDF/PNG-rendering.

**Minimale configuratievoorbereiding, nog niet toegepast:** voor uitsluitend de nieuwe afgeschermde acceptatiebuild én runtime moeten `NEXT_PUBLIC_APP_URL` en `BETTER_AUTH_URL` exact `https://platform-academy-acceptatie-ee9f8d5.vercel.app` zijn. `NEXT_PUBLIC_APP_URL` moet vóór de build vaststaan; een runtime-only wijziging repareert geen bestaand buildartefact ([Next.js-documentatie](https://nextjs.org/docs/app/guides/environment-variables#bundling-environment-variables-for-the-browser)). De huidige deployment blijft ongewijzigd. Er is geen authcodewijziging, originwildcard of nieuwe bypass nodig.

**Cursusconceptbewerking:** zie de gerichte aanvulling in [het bestaande conceptbewerkingsdossier](academy-course-draft-editing.md#gerichte-acceptatiecorrectie-16-november-2026). De route bestaat; het verschil tussen versienaam, voorbereiden en opslaan was onvoldoende duidelijk. De melding stond onder de inhoud en een voorbereidingsfout kreeg geen focus. Alleen die UI-uitleg en terugmelding zijn gecorrigeerd. De exacte eerdere klikvolgorde of eventuele serverfout van de Product Owner is niet achteraf bewezen.

**Afzonderlijk benodigd akkoord:** één afgeschermde configuratiedeployment van de nieuwe correctiecommit met `--prod --skip-domain`, de reeds werkende deployment-specifieke databasebinding en ongewijzigde operationele instellingen/beveiliging. Alleen de twee origininstellingen krijgen bovenstaande acceptatiewaarde; geen publieke Production-projectconfiguratie aanpassen. Koppel de bestaande acceptatiealias na READY en beveiligingscontrole uitsluitend aan deze nieuwe kandidaat (dit is een expliciete vervanging van de huidige acceptatiealiaskoppeling). Laat `www.workmatchr.nl` ongewijzigd. Open daarna alleen met afzonderlijke toestemming een bewaakt acceptatievenster.

**Acceptatie:** controleer eerst runtimeverbinding en bevoegde login; bekijk daarna het PDF/PNG-voorbeeld. Voor conceptbewerking: bereid een opvolger voor, wijzig uitsluitend synthetische testtekst en controleer de zichtbare terugmelding. Daadwerkelijk opslaan/heropenen schrijft een nieuwe conceptversie in de productiedatabase en vereist daarom afzonderlijke toestemming voor één aangewezen synthetisch testconcept. Bestaande cursusversies blijven onveranderd. Geen import, publicatie, inschrijving, betaling of certificaatuitgifte.

**Promotiebeperking:** een artefact met acceptatieorigins is niet rechtstreeks geschikt voor `www.workmatchr.nl`: de publieke preview-origin zou worden geweigerd en de authbasis wijkt af. Na acceptatie is een afzonderlijk goedgekeurde build met de publieke origin nodig vóór enige domeinpromotie. Geen stille omwisseling of brede trusted-origin-uitbreiding.

### Gerichte verificatie van deze aanvulling

| Controle | Resultaat |
| --- | --- |
| Editor, preview-POST, cursuspagina, conceptgate en beheerrollen | **44/44 PASS**, vijf bestanden, nul overgeslagen |
| Eigen geïsoleerde PostgreSQL 18-proef | **9/9 PASS**, nul overgeslagen; drie cursusopvolgers, bronbehoud, heropenen, concurrentie, rollen/tenants en echte PDF/PNG-rendering; uitsluitend eigen testcontainer daarna verwijderd |
| `tsc --noEmit` | **PASS** |
| `npm run lint -- --ignore-pattern .local-storage/**` | **PASS**, nul fouten; vier reeds bestaande authnavigatiewaarschuwingen |
| `npm run build` | **PASS**, Next.js 16.4.3/Turbopack, 109,5 seconden; uitsluitend synthetische buildinstellingen |
| Vercel/browseracceptatie van deze correctie | **OPEN**, geen nieuwe deployment of firewalluitzondering uitgevoerd |

De eerste lintpoging botste op een gelijktijdig door Prisma gegenereerd bestand (ENOENT); na voltooiing van de generatie is lint eenmaal volledig herhaald en geslaagd. De buildgegenereerde wijziging in `next-env.d.ts` is teruggebracht naar de bestaande Git-versie en de afzonderlijke TypeScript-controle is daarna geslaagd. Geen applicatieomweg voor de eerdere PostCSS-sandboxbeperking toegevoegd.

Lokale bewijsbestanden: `.local-storage/two-acceptance-tests.log`, `.local-storage/academy-students-66f6880af50e4977bf8260dc80a73a5d/admin-repair.log`, `.local-storage/build.log`, `.local-storage/lint.log`, `.local-storage/typecheck.log`. Deze testartefacten bevatten geen productie-instellingen en worden niet gecommit.

Gewijzigd in deze aanvulling: `src/components/learning/academy-bundle-editor.tsx`, de bijbehorende `.test.tsx`, `src/app/platformbeheer/academy/certificaten/sjablonen/preview/route.test.ts`, `docs/academy-course-draft-editing.md` en dit dossier. Geen wijzigingen aan de preview-route zelf, authservices, opslagservices, schema, cursusbundels, Marketplace of financiën.

## Kandidaat en begrenzing

Branch: `codex/academy-admin-integration`. De commit die dit dossier introduceert is de integratiekandidaat; bepaal de exacte SHA met `git rev-parse codex/academy-admin-integration`.

Op 15 november 2026 is via Vercel opnieuw vastgesteld dat `www.workmatchr.nl` naar READY-deployment `dpl_59ZDiDDHbi9ix8TUPQKCgxmAx9am` verwijst, met commit `d77f2e7cde6805e451c66ee1203251770e9ceccb`. Dit is ook de gemeenschappelijke basis van:

- A: `06a6cb3aee4497286ea2f1ab9b646185c8a9df31`, conceptcertificaten en gecontroleerde cursusoverdracht.
- B: `8022949562d98b3fbeb2f572b3ca74e1eeb4f3d9`, nieuwe cursusconcepten; volgt op A.
- C: `2f95c6360543a41c41c82c04fd8792e26c5d829f`, verpakte PDF-worker en leesbare editor; volgt op A.

B en C zijn samengevoegd met behoud van beide oorspronkelijke commits. Het enige handmatige conflict zat in `academy-bundle-editor.tsx`: de leesbare alleen-lezenweergave uit C is gecombineerd met `allowMediaUpload` uit B. De gesloten beheerroute krijgt daardoor geen onbedoelde media-upload. Er is geen nieuwe functionaliteit toegevoegd.

Schema, alle 105 migraties, cursusbestanden, dependencies, navigatie, Marketplace-, matching- en financiële implementatie blijven gelijk aan de productiebron. Geen productie-instellingen, gegevens of deployment gewijzigd. Geen herimport nodig: de drie gesloten bronversies zijn al gecontroleerd aanwezig.

## Gezamenlijke acceptatie

| Controle op gezamenlijke kandidaat | Werkelijke uitkomst |
| --- | --- |
| Gerichte Academy-unit/component/pagina/autorisatie/PDF-tests | **106/106 PASS**, 20 bestanden, nul overgeslagen |
| PostgreSQL 18, alle 105 bestaande migraties, bronbehoud en conceptbewerking | **9/9 PASS**, nul overgeslagen; nogmaals 9/9 als fixtureopbouw voor de HTTP-proef |
| Echte HTTP-responses van lokale productiebuild met Better Auth-testsessies | **20/20 PASS**: 10 cursusversies (3 bronnen + 7 synthetische opvolgers), concept heropenen, PDF/PNG, 403/422 en gesloten studentenroutes |
| Previewpakket zonder volledige ontwikkelinstallatie | **PASS**, 348 getraceerde bestanden, één PDF-pagina naar geldige PNG |
| Afzonderlijk TypeScript (`tsc --noEmit`) | **PASS** |
| `npm run lint -- --ignore-pattern .local-storage/**` | **PASS**, 0 fouten, 4 bestaande waarschuwingen in ongewijzigde authcomponenten |
| `npm run build` | **PASS**, Next.js 16.4.3/Turbopack, inclusief Prisma, TypeScript en routegeneratie; 215,2 seconden |
| Diff- en secretscontrole | **PASS**: geen whitespacefouten of credentialpatronen in toegevoegde regels; alleen bekende lokale voorbeeld-URLs in ongewijzigde bronregels |
| Cleanup | Beide uitsluitend voor deze proef aangemaakte PostgreSQL-containers gecontroleerd verwijderd; lokale HTTP-server gestopt |
| Productie-uitrol/visuele productieacceptatie | **Niet uitgevoerd**; afzonderlijk akkoord en configuratiebewijs vereist |

Build en tests gebruiken uitsluitend synthetische instellingen. Voor de productiebuild is de bekende lokale sandboxbeperking op de PostCSS-loopbackworker vermeden door de reeds bewezen uitvoering buiten die sandbox; er is geen configuratie- of applicatieomweg toegevoegd. De build bevat drie bestaande tracingwaarschuwingen bij kennisbronmanifesten. Het automatisch gegenereerde `next-env.d.ts` is na de controles teruggebracht naar de bestaande Git-versie, zonder codewijziging.

HTTP-bewijs controleert de response-inhoud: een gestreamde redirect/404 met HTTP 200 geldt niet als toegang. De andere organisatie krijgt geen conceptgegevens; de twee studentenroutes tonen een daadwerkelijke Next.js not-found. De tellers voor inschrijvingen, certificaten, aankopen en credittransacties blijven nul voor én na de HTTP-proef. PDF en PNG zijn werkelijk gegenereerd, niet gemockt.

Lokaal bewijs: `.local-storage/tests.log`, `build.log`, `lint.log`, `typecheck.log`, `http-results.json`, `content-proof.json`, `integrity.json`, `synthetic-preview.pdf/png` en de twee `academy-students-*`-mappen. Deze lokale proefartefacten worden niet gecommit.

| Oorspronkelijke conceptversie | Hoofdstukken | Kennisvragen | Eindtoetsvragen |
| --- | ---: | ---: | ---: |
| WL-001 1.2-r07 | 10 | 214 | 50 |
| WL-002 1.3-r07 | 10 | 90 | 50 |
| WL-003 1.1-r07 | 10 | 90 | 50 |
| Totaal | 30 | 394 | 150 |

De bronbestanden zijn tegen de vastgelegde SHA-256-hashes in `academy-review-transfer-manifest.json` gecontroleerd. De PostgreSQL-proef vergelijkt de volledige oorspronkelijke inhoud en alle antwoordkoppelingen, maakt per opleiding nieuwe concepten, wijzigt hoofdstuktitel/minuten/leerdoel, heropent ze en bewijst dat bronversie en eerdere opvolger gelijk blijven. Herhaald opslaan is idempotent; van twee conflicterende gelijktijdige saves slaagt precies één. Verouderde revisies worden geweigerd.

OWNER/ADMIN zijn bevoegd; anoniem, platform-MEMBER, andere organisatie en geblokkeerd account worden geweigerd. Runtime, publicatie, inschrijving, pilottoewijzing, betaling, sjabloonkoppeling en certificaatuitgifte blijven gesloten. Bestaande productiehistorie is in deze opdracht niet gewijzigd of opnieuw geëxporteerd. Het eerdere productie-importbewijs blijft geldig; de nieuwe databaseacceptatie gebruikt uitsluitend synthetische gegevens.

De productreview behoudt bestaande Nederlandse labels, componenten en navigatie. Alleen-lezeninhoud is leesbaar, conceptacties zijn expliciet, en de preview meldt specifieke fouten zonder interne details. Er is geen extra navigatielaag. Productiebediening en visuele acceptatie van de geïntegreerde versie blijven een controle ná afzonderlijk goedgekeurde uitrol; lokale component- en databasebewijzen vervangen die niet.

## Configuratie: minimale operatorprocedure

De read-only `vercel env ls production --project platform --scope workmatchrs-projects` bevestigt dat de volgende vijf namen niet bij de Production-projectconfiguratie staan:

| Instelling | Vereiste handeling na toestemming |
| --- | --- |
| CONTACT_RETENTION_ENABLED | Bestaande waarde exact behouden; geen nieuwe retentievrijgave |
| CONTACT_OUTBOX_ENABLED | Bestaande waarde exact behouden; geen wijziging van mailbeleid |
| MARKETPLACE_DISPATCH_PLANNER | Bestaande waarde exact behouden; geen nieuwe dispatchvrijgave |
| MARKETPLACE_MONITOR_SECRET | Bestaand geheim ongewijzigd veilig laten invoeren door operator |
| DATABASE_IDENTITY_DIAGNOSTIC_SECRET | Bestaand geheim ongewijzigd veilig laten invoeren door operator; diagnostiek niet activeren |

Een gewone redeploy hergebruikt de oude deploymentbron. De beschikbare documentatie bewijst geen overdracht van deze vijf deployment-only waarden naar exact deze nieuwe lokale code. `withLatestCommit` is geen veilige selectie van deze lokale integratiecommit en wordt niet gebruikt. Geen experimentele deployment en geen brede secret-read uitgevoerd.

**Concrete operatorroute (nog niet uitgevoerd):**

1. Laat een bevoegde operator de vijf bestaande waarden uitsluitend uit de bestaande vertrouwde beheerregistratie halen. Gebruik geen defaults, nieuwe sleutels of brede deploymentexport. Als die registratie niet beschikbaar is: STOP en Vercel laten bevestigen hoe de vijf bestaande waarden server-side kunnen worden gekoppeld.
2. Open [platform → Environment Variables](https://vercel.com/workmatchrs-projects/platform/settings/environment-variables). Controleer team en project-ID `prj_a2ifiMVtQjDXYBQQn0ZjZcmvSkqb`.
3. Voeg uitsluitend de vijf ontbrekende namen toe voor **Production**, zonder branch-/Preview-/Development-toewijzing. Voor de twee geheimen: de verborgen Secret/Sensitive-variant. De operator voert de bestaande waarden rechtstreeks in; niet in chat, screenshots, shellargumenten of bestanden. Geen bestaande variabele overschrijven.
4. Laat de operator privé bevestigen dat elk van de vijf waarden exact overeenkomt met de bestaande registratie. Leg alleen naam, doelomgeving, operator, tijdstip en gelijkheidsbevestiging vast. `env ls` bewijst de aanwezigheid, niet de waarde; zonder operatorbewijs blijft de overdracht OPEN.
5. Voeg na expliciete goedkeuring de vier beheerinstellingen toe als Production-configuratie: `ACADEMY_ADMIN_READ_ENABLED=true`, `ACADEMY_CERTIFICATE_DESIGN_ENABLED=true`, `ACADEMY_COURSE_DRAFT_ENABLED=true`, `LEARNING_RUNTIME_ENABLED=false`. Alle overige productievariabelen, providerinstellingen en diagnostiek blijven ongewijzigd.
6. Controleer alleen namen/doelen en de niet-geheime flags. Voer geen `env pull`, `vercel pull`, secret-export of credentialrotatie uit. De oude deployment blijft actief; projectinstellingen gelden pas voor volgende deployments.

Dit is een uitvoerbare operatorprocedure, geen bewijs dat de vijf waarden al beschikbaar of overgedragen zijn. Afzonderlijk akkoord voor deze configuratiehandelingen blijft vereist.

Bronnen: [Vercel redeploy](https://vercel.com/docs/cli/redeploy), [deployment-API](https://vercel.com/docs/rest-api/deployments/create-a-new-deployment), [environment variables](https://vercel.com/docs/environment-variables), [CLI env](https://vercel.com/docs/cli/env).

## Uitvoerbaar vrijgavevoorstel — alleen na afzonderlijk akkoord

1. Leg akkoord vast voor de exacte integratie-SHA, bovenstaande configuratie, één gestagede productiebuild, gerichte hostregel en promotie. Verifieer dat productie nog de hierboven vastgelegde SHA heeft. Bij drift eerst stoppen en het verschil beoordelen.
2. Rond de operatorprocedure af. Bewijs dat alle bestaande instellingen behouden blijven; ontbrekende waarde of onzekere herkomst betekent STOP.
3. Maak vanuit de schone commit een tijdelijke releasewerkmap met uitsluitend Git-bestanden (`git archive <goedgekeurde-SHA>`). Geen lokale testbestanden, `.env`, `.local-storage`, `node_modules` of lokale build meenemen. Link uitsluitend project `platform` in team `workmatchrs-projects`; verifieer de niet-geheime project-ID. Gebruik de bestaande Vercel-aanmelding en server-side build, zonder configuratie te downloaden.
4. Stage met `vercel deploy --prod --skip-domain --scope workmatchrs-projects` vanuit die vastgelegde werkmap. Geen `redeploy` van d77, geen Preview-promotie, geen merge of migratie. Leg bronbestandhashes en exacte Git-SHA vast; controleer deploymentmetadata én buildbron. Een alleen handmatig ingevuld SHA-label is onvoldoende bronbewijs.
5. Behoud Deployment Protection en alle bestaande firewallregels. De bestaande hostgebonden cutoverregel kan de nieuwe directe hostname blokkeren. Laat uitsluitend na goedgekeurd concreet regeldiff de nieuwe kandidaat-host toe voor beveiligde acceptatie; behoud toegestane productiehosts, geblokkeerde oude hosts en geblokkeerde financiële/diagnostische routes. Geen algemene firewalluitschakeling. Zonder aantoonbaar beschermde toegang: STOP vóór promotie.
6. Controleer READY, juiste SHA, 105 bestaande migraties (geen migratie uitvoeren), gesloten runtime en foutenlogs. Controleer bevoegd/onbevoegd beheer en gesloten studentenroutes, inclusief de inhoud van gestreamde HTTP-responses.
7. Promoveer uitsluitend deze geaccepteerde productiebuild met `vercel promote <exacte-deployment-ID> --scope workmatchrs-projects`. Controleer daarna dat `www.workmatchr.nl` daadwerkelijk naar deze deployment/SHA verwijst.
8. Voer de hieronder omschreven beperkte beheeracceptatie uit. Geen cursusimport, publicatie, inschrijving, betaling, pilotuitnodiging of echte certificaatuitgifte. Daarna controleert de Product Owner de drie opleidingen en ontwerper zelf.

### Gerichte productieacceptatie en datamutaties waarvoor akkoord nodig is

- Lees de drie oorspronkelijke versies; controleer 30 hoofdstukken, 394 kennisvragen en 150 eindvragen tegen de bestaande bronhashes.
- Maak uitsluitend een herkenbaar synthetisch cursusconcept vanuit één bron, wijzig één hoofdstuk en sla op/heropen. Controleer volledige overige inhoud en ongewijzigde bron; publiceer niets. Het nieuwe concept en zijn auditregistratie blijven bestaan totdat afzonderlijk over opruimen is besloten.
- Maak uitsluitend een synthetisch certificaatconcept, wijzig tekst, sla op, heropen en controleer PDF én PNG. Wijzig of bind geen definitief sjabloon; geef geen certificaat uit.
- Onbevoegde gebruiker/rol krijgt geen conceptinhoud of schrijfbevoegdheid. Studenten-, inschrijf-, betaal-, publicatie- en pilotroutes blijven gesloten.
- Bestaande homepage, account, Marketplace en financiële status worden alleen-lezen gecontroleerd. Geen echte transactie als rooktest. Beoordeel nieuwe runtimefouten en onverklaarde financiële veranderingen als STOP.

### Stop en veilige terugkeer

STOP bij verkeerde SHA, ontbrekende configuratie, onbedoelde publieke toegang, onjuiste autorisatie, inhoudsoverschrijving, onverwachte schemawijziging of financiële afwijking. Promoveer dan niet.

Terugkeerbasis: READY `dpl_59ZDiDDHbi9ix8TUPQKCgxmAx9am`, commit `d77f2e7cde6805e451c66ee1203251770e9ceccb`. Na een afzonderlijk geautoriseerde promotie is terugschakelen naar deze bestaande deployment mogelijk zonder database-terugdraaiing (`vercel rollback <ID> --scope workmatchrs-projects`). Controleer daarbij expliciet het domein en de hostbeveiliging. Het oude read-only beheer en de gesloten leeromgeving keren terug; bestaande en nieuw aangemaakte concepten blijven opgeslagen. Geen records verwijderen en geen migraties terugdraaien. Een onbekende schrijver of onverklaard financieel verschil vereist eerst onderzoek; rollback is geen toestemming om financiële verwerking te veranderen.

## Vrijgavebesluit

**Technisch lokaal GO voor de geïntegreerde Academy-correctie. Productie-uitvoering blijft NO-GO totdat de vijf bestaande operationele instellingen aantoonbaar behouden zijn en de Product Owner expliciet akkoord geeft op de geïntegreerde SHA, beheerflags, deployment en beperkte synthetische beheeracceptatie.** Er is geen commerciële Academy-vrijgave. De actuele productie blijft ongewijzigd op d77f2e7c.

De tests zijn uitgevoerd op de uiteindelijke geïntegreerde applicatiebestanden; daarna zijn uitsluitend dit dossier en de documentatie-index voltooid. Geen nieuwe algemene testcampagne of onafhankelijke Marketplace-/financiële ontwikkeling uitgevoerd.

Navigatie en professionalprofiel zijn niet geïntegreerd. Na geslaagde Academy-productieacceptatie kan de afzonderlijk voorbereide navigatiecorrectie worden beoordeeld; BHV blijft buiten scope.


## Exact gewijzigde bestanden tegenover productie

- `.env.example`
- `docs/README.md`
- `docs/academy-admin-content-repair.md`
- `docs/academy-admin-integration.md`
- `docs/academy-course-draft-editing.md`
- `next.config.ts`
- `scripts/academy-review-transfer.ts`
- `scripts/acceptance/academy-certificate-package.mjs`
- `scripts/acceptance/academy-students/run.py`
- `src/app/platformbeheer/academy/certificaten/sjablonen/media/route.test.ts`
- `src/app/platformbeheer/academy/certificaten/sjablonen/media/route.ts`
- `src/app/platformbeheer/academy/certificaten/sjablonen/page.tsx`
- `src/app/platformbeheer/academy/certificaten/sjablonen/preview/route.test.ts`
- `src/app/platformbeheer/academy/certificaten/sjablonen/preview/route.ts`
- `src/app/platformbeheer/academy/cursussen/[versionId]/page.tsx`
- `src/app/platformbeheer/academy/cursussen/academy-course-draft-page.test.tsx`
- `src/app/platformbeheer/academy/cursussen/page.tsx`
- `src/components/learning/academy-bundle-editor.test.tsx`
- `src/components/learning/academy-bundle-editor.tsx`
- `src/components/learning/academy-bundle-readability.test.tsx`
- `src/components/learning/certificate-designer-admin.test.tsx`
- `src/components/learning/certificate-designer.tsx`
- `src/lib/learning/academy-admin-read-policy.test.ts`
- `src/lib/learning/academy-admin-repair.integration.test.ts`
- `src/lib/learning/academy-authoring-service.ts`
- `src/lib/learning/academy-course-draft-gate.test.ts`
- `src/lib/learning/academy-review-transfer-manifest.json`
- `src/lib/learning/academy-review-transfer.test.ts`
- `src/lib/learning/academy-review-transfer.ts`
- `src/lib/learning/certificate-design-authorization.test.ts`
- `src/lib/learning/certificate-design-authorization.ts`
- `src/lib/learning/certificate-design-error.ts`
- `src/lib/learning/certificate-design-gate.test.ts`
- `src/lib/learning/certificate-design-pdf.ts`
- `src/lib/learning/certificate-design-service.ts`
- `src/lib/learning/learning-media-storage.ts`
- `src/lib/learning/learning-runtime-gate.test.ts`
- `src/lib/learning/learning-runtime-policy.ts`

## Next.js-beveiligingspatch voor publieke Academy-build — 17 november 2026

Uitgangscommit: `8509334c2127a1d8fe204abf7bbde6f48edf74cb`. De Product Owner accepteert de interne Academy-beheerfunctionaliteit op bestaand technisch bewijs en aanvaardt de onvolledige persoonlijke browseracceptatie als restrisico. Geen nieuwe tijdelijke browseracceptatievensters; persoonlijke controle volgt na afzonderlijk goedgekeurde productiepromotie.

De nieuwe build van de uitgangscommit stopte na compilatie, TypeScript en 178 statische pagina's met `SecurityFatalError` voor Next.js 16.4.3. De afzonderlijk goedgekeurde beveiligingspatch pinnt `next` op exact **16.4.5** (voorheen bereik `^16.4.1`, lock 16.4.3). Alleen `@next/env` en de acht bijbehorende SWC-platformpakketten veranderen mee in het lockbestand. Geen andere dependency, applicatiefunctionaliteit, cursusinhoud, migratie of productieconfiguratie gewijzigd.

Gerichte controle van uitsluitend `next@16.4.5` via het officiële npm-advisory-endpoint levert nul advisories op. Dit is geen algemene audit of garantie dat alle andere dependencies kwetsbaarheidsvrij zijn. [Officiële beveiligingsrelease](https://github.com/vercel/next.js/releases/tag/v16.4.5).

| Controle | Resultaat |
| --- | --- |
| Productiebuild met beide origins `https://www.workmatchr.nl` | PASS, Next.js 16.4.5/Turbopack, exit 0, 178/178 pagina's; `SecurityFatalError` afwezig |
| Gerichte regressies | 79 bestanden, 642 unieke tests: eerste run 641 PASS en één timeout bij PDF/PNG onder gelijktijdige buildbelasting; daarna betrokken suite afzonderlijk 14/14 PASS met ongewijzigde assertions en vijfsecondenlimiet. De betrokken test duurt bij hertest 1,65 s |
| Auth / Marketplace / financiën in die selectie | 79 / 135 / 310 tests PASS; 118 Academy-tests volledig gedekt na de beperkte hertest |
| Geïsoleerde PostgreSQL 18-beheerproef | 9/9 PASS, nul overgeslagen; bronbehoud, concept opslaan/heropenen, concurrentie, tenant-/rolcontrole en echte PDF/PNG. Eigen tijdelijke container opgeruimd |
| Afzonderlijke TypeScript-controle | PASS |
| Gesloten leeromgeving | Bestaande gates getest met beheerflags aan en runtime uit; geen commerciële vrijgave, publicatie, inschrijving, betaling of echte certificaatuitgifte |

Build en overige tests gebruiken uitsluitend synthetische instellingen. Geen echte provider of productiedatabase aangeroepen. De buildgegenereerde declaratie `next-env.d.ts` is teruggezet naar de oorspronkelijke bron. De persoonlijke browseracceptatie wordt niet alsnog als PASS geregistreerd.

De technische patch is geen productie-uitvoeringsakkoord. Een volgende publieke productiebuild moet beide origins in build én runtime op `https://www.workmatchr.nl` zetten en de bestaande bewezen databasebinding en operationele instellingen behouden. Geen rechtstreekse promotie van de eerdere acceptatiebuild met tijdelijke origins. Vóór omschakeling zijn de concrete Vercel-deploymentidentiteit, broncontrole, READY-status, beveiliging, read-only databasecontrole en financiële referentiecontrole nog uit te voeren; daarvoor wordt afzonderlijk een uitvoeringsbesluit gevraagd. Geen nieuwe firewallacceptatievensters of schrijfacceptatie nodig in dit besluit.
Lint: PASS, nul fouten en vier bestaande waarschuwingen in ongewijzigde authcomponenten. Bewijs: private lokale logs in academy-next-security-1645; geen productiewaarden opgenomen. Gewijzigde bestanden: package.json, package-lock.json en dit bestaande dossier.
