# Bedrijfsprofiel vereenvoudigen V2 — lokale oplevering

Basis: Platformbeheer V2 `2c676874cfff302d81ca57818e01f0cde925af50`.
Branch: `codex/company-profile-v2`. Afzonderlijke worktree; geen wijzigingen aan andere releases.

## Gedrag

De standaard voortgang toont alleen bedrijfsgegevens, diensten, sectorervaring en werkgebied. Individuele professionals, kwalificaties, verzekeringen, bewijs, verklaringen, lidmaatschappen en registraties tellen niet mee en worden niet als standaard invultaak getoond. De optionele bedrijfspresentatie vraagt geen lidmaatschappen of registraties meer. Bestaande historische routes, records en beoordelingsautorisaties blijven intact.

Diensten worden eenmaal weergegeven. Eén doorzoekbare meervoudige specialismeselectie gebruikt de bestaande dienst/specialisme-records. Geen nieuw taxonomiemodel of afgeleide deskundigheid. De dienst wordt expliciet gekozen; er worden geen nieuwe inhoudelijke koppelingen verzonnen. Opslag bewaart bestaande revisies, sectiesloten, tenantcontrole en serialiseerbare transacties. Dubbele actieve dienst/specialisme-combinaties worden server-side geweigerd.

Leveringsvormen verdwijnen uit de standaard interface en zijn geen volledigheidsvoorwaarde. Lege leveringsvormen betekenen geen aanvullende beperking; fysieke opdrachten vereisen nog steeds een passend werkgebied. Expliciete historische leveringsbeperkingen blijven gerespecteerd en opgeslagen. Bestaande toelatings- en wettelijke beoordelingscontroles worden niet uitgeschakeld.

De uitnodigingenroute was niet verkeerd gekoppeld: een server-side toelatingscontrole stuurde door naar het profiel. Deze route toont nu een gerichte uitleg en profielkoppeling; bij ontbrekende toelating worden geen uitnodigingsgegevens gelezen.

Persoonlijk heet Instellingen. De gedeelde zijbalk toont uitsluitend de organisatierol (Professional, Opdrachtgever of beide), niet de persoonsnaam, bedrijfsnaam of eigenaarstekst. Rolgebaseerde rechten blijven ongewijzigd.

## Werkgebied en logo: afzonderlijke releaseafhankelijkheden

De bestaande REGION-catalogus staat in de seed, maar de interface kan geen ontbrekende databasevermeldingen opslaan. `prisma/provider-region-catalog.ts` hergebruikt exact de bestaande 14 codes (12 provincies, NATIONWIDE en historische REMOTE). De gerichte voorziening maakt alleen een ontbrekende catalogus of vult een bestaande catalogus zonder versies; afwijkende bestaande gepubliceerde gegevens geven REGION_CATALOG_CONFLICT. Geen automatisch seeden tijdens een webverzoek. In de interface heet NATIONWIDE Heel Nederland; historische REMOTE blijft behouden. Alleen in de lokale wegwerpdatabase is de catalogus aangemaakt. Voor een omgeving waar deze ontbreekt is afzonderlijke toestemming voor referentiedata-inrichting nodig. Geen nieuwe migratie of wijziging aan de 105 bestaande migraties.

Logo: de serveractie-transportlimiet is verhoogd naar 3 MB zodat een toegestaan bestand van 2 MiB inclusief multipart-overhead aankomt. De bestaande inhoudsvalidatie blijft maximaal 2 MiB, PNG/JPEG/WebP, hercodering met Sharp naar WebP, autorisatie en beveiligde opslag. De ontbrekende productieadapter is lokaal toegevoegd: Vercel Private Blob via de bestaande SDK/OIDC, in een eigen logo-prefix. De binding wordt expliciet gecontroleerd; zonder passende configuratie blijft opslag fail-closed. Er is geen externe store ingericht of productieconfiguratie gewijzigd. Zie `file-storage.md` voor de drie benodigde configuratievariabelen en afzonderlijke stagingvoorwaarde.

## Pro-opzegging — afzonderlijke verificatie, geen wijzigingen aan financiële code

De bestaande service controleert tenant/beheerrechten, annuleert eerst de bestaande Mollie-subscription, legt daarna einddatum en audit vast en finaliseert via financieel onderhoud. De rechtenquery vereist ACTIVE, een betaalde periode en een nog niet verstreken einddatum/opzegdatum. Een late betaalwebhook registreert een werkelijke betaling/factuur, maar heractiveert CANCELED niet en maakt geen nieuwe betaalopdracht/subscription. Mislukte Mollie-annulering legt geen succesvolle lokale opzegging vast. Dubbele opzegging wordt idempotent afgehandeld.

Alle betaalprovidercontroles hier zijn lokaal met mocks. Er is geen werkelijk Mollie-abonnement of toekomstige incasso uitgelezen. Dat een specifiek productieabonnement daadwerkelijk bij Mollie is beëindigd en geen nieuwe incasso heeft, blijft **ONBEKEND** en vereist afzonderlijk bevoegd operationeel bewijs. Geen betaalverzoeken, refunds, credits of Pro-statusmutaties uitgevoerd.

## Testbewijs

Gerichte Vitest-regressies: 228/228 PASS in 83,01 seconden (25 bestanden), geen skips. PostgreSQL-proef: PASS inclusief 105 migraties, echte opslag/heropening, historie, duplicaten, tenantisolatie, rollen, concurrency en regiovervanging; tijdelijke container verwijderd. Browserfixture: desktop 1366 px en mobiel 390 px PASS, inclusief zoeken, meervoudige selectie, heropenen, readonly, toetsenbord en geen horizontale overflow; screenshots visueel gecontroleerd. TypeScript: PASS. Volledige lint: PASS met vier bestaande auth-navigatiewaarschuwingen; gerichte lint op de laatste wijzigingen: PASS zonder waarschuwingen. Definitieve productiebuild (`npm run build -- --webpack`): PASS, exitcode 0; compilatie 86 seconden, TypeScript 41 seconden en alle 179 statische pagina's gegenereerd. Geen build- of beveiligingsblokkade gemeld. De lokale PostgreSQL-driver meldde een bestaande waarschuwing voor gelijktijdige queries; geen mislukte databasecontrole. Browserfixture test het echte formulier met synthetische browseropslag; de afzonderlijke PostgreSQL-proef test de echte services, historie, tenantisolatie, concurrency en catalogus. Dit is geen volledige aangemelde productiebrowseracceptatie.

Geen deployment, push, merge, gedeelde databasewrites of productiewijzigingen.

## Gewijzigde bestanden

- `docs/README.md`
- `docs/company-profile-v2.md`
- `next.config.ts`
- `prisma/provider-region-catalog.ts`
- `prisma/seed.ts`
- `scripts/acceptance/company-profile/browser.mjs`
- `scripts/acceptance/company-profile/database.py`
- `scripts/acceptance/company-profile/fixture.tsx`
- `scripts/test-company-profile-database.ts`
- `src/app/aanbiedersdossier/diensten-en-ervaring/page.test.tsx`
- `src/app/aanbiedersdossier/diensten-en-ervaring/page.tsx`
- `src/app/aanbiedersdossier/layout.tsx`
- `src/app/aanbiedersdossier/profiel/page.tsx`
- `src/app/aanbiedersdossier/provider-onboarding-interface.test.ts`
- `src/app/aanbiedersdossier/voorvertoning/page.tsx`
- `src/app/uitnodigingen/page.test.tsx`
- `src/app/uitnodigingen/page.tsx`
- `src/components/layout/account-navigation-interaction.test.tsx`
- `src/components/layout/account-navigation-menu.test.tsx`
- `src/components/layout/account-shell-v02.test.tsx`
- `src/components/layout/account-workspace-shell.tsx`
- `src/components/layout/header-model.test.ts`
- `src/components/layout/header-model.ts`
- `src/components/layout/header.test.tsx`
- `src/components/layout/uniform-account-shell.test.tsx`
- `src/components/providers/provider-completeness.tsx`
- `src/components/providers/provider-decision-profile.tsx`
- `src/components/providers/provider-offering-form.test.tsx`
- `src/components/providers/provider-offering-form.tsx`
- `src/lib/finance/pro-mollie-recurring.test.ts`
- `src/lib/finance/subscription-cancellation.test.ts`
- `src/lib/marketplace/matching-company-profile.test.ts`
- `src/lib/marketplace/matching-rules.ts`
- `src/lib/providers/provider-dossier-completeness.test.ts`
- `src/lib/providers/provider-dossier-completeness.ts`
- `src/lib/providers/provider-dossier-open-actions.ts`
- `src/lib/providers/provider-marketplace-page.ts`
- `src/lib/providers/provider-offering-query.ts`
- `src/lib/providers/provider-offering-service.ts`


## Vrijgaveadvies

GO voor afzonderlijke lokale acceptatie van het veilige profieldeel. NO-GO voor een volledige productierelease zolang de productieopslag voor logo's ontbreekt en de noodzakelijke REGION-referentiedata niet in de doelomgeving zijn bevestigd/afzonderlijk geautoriseerd ingericht. Geen productieacceptatie of Mollie-providerbewijs geclaimd. Wijzigingen blijven lokaal en ongecommit op de genoemde branch.

## Gerichte afronding werkgebied en logo (27 november 2026)

Werkgebied: de server weigert dubbele actieve codes, inclusief historische REMOTE. De UI wisselt tussen
Heel Nederland en provincies zonder tegenstrijdige selectie; meerdere provincies blijven mogelijk.
Een deselectie archiveert de bestaande registratie en verwijdert geen revisies. Catalogusconflicten worden
niet automatisch overschreven. `scripts/provision-provider-regions.ts` ondersteunt dry-run en expliciet
`--apply`, uitsluitend voor localhost-databases met prefix `workmatchr_b4_`; dit is geen productie-seedcommando.
Geen nieuwe migraties of gewijzigde bestaande codes/grenzen.

Logo: write/get/delete zijn afgebakend tot `organization-logos/v1`, private toegang, willekeurige UUID's,
geen overwrite en 2 MiB maximum. Reads controleren mediatype en lengte. De bestaande WebP-verwerking en
serverautorisatie zijn behouden. De URL blijft de applicatie-eigen publieke logomediaroute, geen Blob-URL.
Een mislukte opslag verandert de oude metadata niet; een databasefout ruimt uitsluitend het nieuwe object op.

Nieuwe lokale bewijsronde: 66/66 gerichte unit-/componenttests PASS (8 bestanden), TypeScript PASS.
Verse geisoleerde PostgreSQL-database: 105 migraties, catalogusprovisioning en herhaling, twee provincies
opslaan/heropenen, dubbele registratie geweigerd, wissel naar landelijk, historie en tenantisolatie PASS.
Bewijs: `.local-storage/company-profile-46e882d512e946e08307ea1618002495` (container verwijderd).
De browserfixture gebruikt echte formuliercomponenten maar synthetische serveracties; zij bewijst geen
cloudopslag. Externe opslagbinding en echte objectopslagacceptatie moeten afzonderlijk in staging worden bewezen.

Bestanden in deze gerichte afronding:
- `prisma/provider-region-catalog.ts`
- `scripts/provision-provider-regions.ts`
- `scripts/test-company-profile-database.ts`
- `scripts/acceptance/company-profile/browser.mjs`
- `scripts/acceptance/company-profile/fixture.tsx`
- `scripts/acceptance/company-profile/logo-actions.ts`
- `src/components/providers/provider-offering-form.tsx`
- `src/lib/providers/provider-offering.ts`
- `src/lib/providers/provider-work-area-rules.ts`
- `src/lib/providers/provider-work-area-rules.test.ts`
- `src/lib/organizations/logo-storage.ts`
- `src/lib/organizations/logo-storage.test.ts`
- `src/lib/organizations/logo-service.test.ts`
- `docs/file-storage.md`
- `docs/company-profile-v2.md`

Desktop (1366 px) en mobiel (390 px): PASS voor meervoudige provincieselectie, bewaren/heropenen,
landelijk/provincie-exclusiviteit, alleen-lezen bediening, toetsenbord, geen horizontale overflow en
logoformulier met synthetische uploadacties voor PNG/JPG/WebP plus te-groot-fout. Screenshots visueel
gecontroleerd onder `.local-storage/company-profile-browser/`. De eerste browserproeven faalden door
ontbrekende Next.js-globals in Vite; uitsluitend de fixture is hiervoor gecorrigeerd. Geen productiefout
of externe opslag-PASS afgeleid uit deze browserfixture.

Lint: PASS (0 fouten; 4 bestaande waarschuwingen in ongewijzigde authenticatiecomponenten).
De direct geraakte suite voor bestaande profielmutaties is eveneens PASS (4/4, inbegrepen in 66/66).
Geen dependencies, databaseschema, migraties, financiele code of productie-instellingen gewijzigd.

Productiebuild `npm run build -- --webpack`: PASS, inclusief TypeScript en 179 pagina's.
Build uitsluitend met synthetische configuratie en onbereikbare lokale database-URL uitgevoerd.
Het uitsluitend door Next.js gegenereerde `next-env.d.ts` is naar de oorspronkelijke inhoud teruggezet.

Eindadvies: lokale correctie PASS. Afzonderlijke stagingacceptatie is nog NO-GO zonder bevestigde private
opslagbinding met OIDC en de canonieke REGION-catalogus in de geisoleerde doelomgeving. De code kan daarna
onder afzonderlijke autorisatie in staging worden geaccepteerd. Geen externe resources of configuratie
zijn aangemaakt; geen productiehandeling uitgevoerd. Alle wijzigingen blijven lokaal.

## Optioneel logo voor livegang — 28 november 2026

De nieuwe stagingomgeving heeft nog geen bewezen veilige Blob-binding. Daarom blijft de bestaande adapter
intact en staat upload standaard uit via `ORGANIZATION_LOGO_UPLOAD_ENABLED`; uitsluitend exact `true`
activeert upload. De pagina en serveractie gebruiken dezelfde controle; ook de service weigert upload
vóór beeldverwerking of opslag. Bestaande autorisatie blijft verplicht.

Organisaties zonder logo krijgen een bedrijfsicoon. Upload is geen profiel- of matchingvereiste.
Bestaande logo's en gegevens blijven behouden; de bestaande lees- en verwijderroute blijven beschikbaar.
De synthetische browserfixture activeert upload expliciet om de bestaande opt-in-proef te behouden.
Geen nieuwe resources, migraties, cloudconfiguraties of productiehandelingen.

Gerichte tests: 76/76 PASS (69 logo-/autorisatie-/profiel-/matchingtests plus 7 formulier-/mutatietests).
Geen cloudopslagacceptatie geclaimd.
Lint PASS: nul fouten en vier bestaande waarschuwingen in ongewijzigde authenticatiecomponenten.
Productiebuild met uitgeschakelde upload en synthetische lokale configuratie PASS (exitcode 0),
inclusief TypeScript en 179 pagina's. Buildlog: `.local-storage/logo-optional-build.log`.
Het gegenereerde `next-env.d.ts` is hersteld; geen nieuwe commit of deployment uitgevoerd.

Gewijzigde bestanden in deze aanvulling:
- `src/lib/organizations/logo-feature.ts`
- `src/lib/organizations/logo-service.ts`
- `src/lib/organizations/logo-service.test.ts`
- `src/app/organisatie/actions.ts`
- `src/app/organisatie/profiel/page.tsx`
- `src/components/organizations/logo-manager.tsx`
- `src/components/organizations/logo-manager.test.tsx`
- `src/components/organizations/organization-logo.tsx`
- `scripts/acceptance/company-profile/fixture.tsx`
- `docs/file-storage.md`
- `docs/company-profile-v2.md`
