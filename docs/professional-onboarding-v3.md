# Eenvoudige professionalonboarding V3

## Besluit en grenzen

Product Owner-opdracht van 29 november 2026: organisatiegerichte onboarding in vier onderdelen, zonder standaard algemene dossierindiening of individuele personeelsverificatie. Basis: professionaldashboard `0d2da7e889535eafeac00c4e9b43fbc423e46d8f`. Geïsoleerde branch `codex/professional-onboarding-v3`. Geen productiehandelingen.

Werk, Organisatie en Instellingen blijven de hoofdnavigatie. Ook accounts zonder organisatie zien de vier stappen; eerst wordt de bestaande beveiligde bedrijfsaanmaak doorlopen. Nieuwe logins gaan standaard via `/start` naar Organisatie; expliciete veilige terugkeerlinks behouden hun bestemming. Per gebruiker zijn Werk, Organisatie, Facturen en Instellingen instelbaar. Elke doelpagina behoudt haar actuele serverautorisatie; Facturen valt voor niet-professionals terug op Instellingen. Platformbeheer en accounts zonder bedrijfsrol behouden hun toegangsgrenzen.

## Geschiktheid en historische gegevens

De vier onderdelen zijn bedrijfsgegevens (naam en KvK), sectoren, diensten/specialismen en werkgebieden. Alleen een actieve professionele organisatie met een actieve, geverifieerde eigenaar/beheerder komt in aanmerking. Historische negatieve besluiten, schorsingen, blokkades, verlopen besluiten, geldige verplichte voorwaarden en gepubliceerde afzonderlijke dienst-/verzekeringsvereisten blijven leidend. Zonder afzonderlijke vereiste is geen algemene beoordeling nodig. Automatische geschiktheid schrijft afgeleide readiness/selectability en een geversioneerde organisatieprojectie met actor, policy, checksum en bronversie; zij vervalst geen goedkeuringsbesluit en wist geen dossier.

Opslaan van dienstverlening of bedrijfsgegevens ververst deze afgeleide status atomair. Bij openen van Organisatie voert een bevoegde beheerder dezelfde idempotente serveractie uit, zodat bestaande volledige conceptprofielen veilig overgaan. Historische `lifecycleStatus`, `approvalStatus` en `isAvailable` worden niet als positieve besluiten herschreven; Marketplace beoordeelt de actuele organisatieprojectie en hercontroleert blokkades en voorwaarden bij gebruik. Geen bulktoelating of automatische inhaaluitnodigingen.

Jaren en kilometerafstanden verdwijnen uit de standaard gecombineerde interface en tellen niet mee in geschiktheid of matching. Opgeslagen waarden en revisies blijven behouden. Sectoren behouden de bestaande scoreweging; diensten/specialismen en geografische grenzen blijven in het bestaande matchingmodel. Werk toont alleen geautoriseerde uitnodigingen en hun werkelijke aantal, offertes en gegunde opdrachten. Geen openbare zoekfunctie. Mails, uitnodigingen en credits blijven achter de bestaande keten, idempotentie en autorisaties.

De vier organisatieonderdelen zijn bewerkbaar zonder algemene dossierlock. Afzonderlijk bewijs blijft onder bestaande reviewlocks. Historische snapshots zijn onveranderlijk; voor specifiek vereiste kwalificaties wordt ook de actuele bronbinding van het besluit gecontroleerd. Oude dossieroverzicht- en controlelinks verwijzen na autorisatie naar Organisatie. De bedrijfspresentatie blijft optioneel.

## Database en publicatievoorwaarden

Enige schematoevoeging: `20261129130000_add_user_start_page`, één `User.startPage`-kolom met standaard ORGANIZATION en een CHECK voor vier toegestane waarden. De 105 basismigraties blijven ongewijzigd. Dit is niet de aparte Academy-kortingsmigratie; beide mogen niet op basis van alleen het volgnummer worden verwisseld.

Voor publicatie zijn afzonderlijk migratie- en releaseakkoord nodig, actuele bron-/databasecompatibiliteit en herstelbasis, plus beoordeling van de daadwerkelijk gepubliceerde afzonderlijke dienstvereisten en bestaande blokkeerbesluiten. Migreer de voorkeurkolom vóór de nieuwe applicatie. Bij applicatieterugval mag de additieve kolom blijven bestaan. Automatisch aangemaakte organisatieprojecties vereisen bij terugkeer naar een oudere toelatingspolicy een gecontroleerde inventarisatie/invalidering; geen blinde rollback of massale goedkeuring. Bestaande data blijven bewaard. Geen wijziging aan Academy-flags, betaalproviders of commerciële rechten.

## Reproduceerbare lokale acceptatie

- Gerichte Vitest-suite: toelatingspolicy, matching/scoping, tenantrechten, login, navigatie, voorkeuren en profielinvoer.
- `scripts/test-organization-onboarding-database.ts` vereist een lege database met naam `workmatchr_scope_<12 hextekens>` op loopback. Pas de repositorymigraties toe en voer uit met tsx en `NODE_OPTIONS=--conditions=react-server`. Gebruik uitsluitend synthetische credentials en geen providerconfiguratie. Verwijder de wegwerpdatabase/container na afloop.
- Deze proef gebruikt echte Better Auth-registratie/verificatie/login en PostgreSQL; mail en wachtwoordlekprovider zijn gesimuleerd. Daarna: vier onderdelen, automatische projectie, echte matching, verkeerde regio/deskundigheid, tenantweigering, herhaling zonder dubbele uitnodiging/credits en behoud van blokkade. De vier onderdelen worden als synthetische databasefixtures ingericht; geen browser-tot-database-E2E claim.
- Desktop/mobiel: echte React-componenten met synthetische serveracties op 1440 en 390 pixels. Vier ingangspunten, actuele status, voorkeur opslaan, meervoudige provincies versus Heel Nederland, opslaan en geen horizontale overflow. Dit vervangt geen beveiligde productieacceptatie.
- TypeScript, lint en lokale productiebuild. Geen echte mails, betalingen of productiegegevens.

## Vastgelegde resultaten

- 240/240 gerichte Vitest-tests PASS, 33 bestanden, geen skips.
- Geïsoleerde PostgreSQL-keten PASS: registratie, verificatie, eerste login, vierdelig profiel, projectie zonder dossierbesluit, tenantisolatie, passende uitnodiging, regio-/expertiseweigering, idempotentie en behoud van blokkades. Nul credittransacties.
- 106/106 migratieregistraties en SHA-256-checksums PASS, inclusief de additieve voorkeurmigratie; bestaande migratiebestanden ongewijzigd.
- 20/20 synthetische browsercontroles PASS, desktop 1440px en mobiel 390px. Schermbeelden lokaal gecontroleerd.
- TypeScript PASS. Lint PASS met vier bestaande Next-navigatiewaarschuwingen. Productiebuild lokaal met niet-bereikbare synthetische databaseconfiguratie en zonder betaalproviders; geen deployment.
- De eerder mislukte build wees op de tekstcodering van het nieuwe voorkeurenformulier; dit bestand is naar UTF-8 hersteld. Geen isolatiecontrole aangepast.

## Gewijzigde bestanden

### Hotfix 30 november 2026 — P2028 in organisatie/dashboard

De informatieve toelatingsweergave gebruikte een interactieve RepeatableRead-transactie met de standaardlimiet van vijf seconden. De beoordeling las dezelfde gepubliceerde dienstvereisten opnieuw per capability, inclusief ongebruikte labels. Bij netwerklatentie kon deze keten verlopen tijdens `ProviderCapabilityRequirementConfig.findFirst`.

De beoordeling laadt nu één gepubliceerde configuratie met alleen relevante vereisten en filtert die per dienst/specialisme volgens dezelfde regels. Verzekeringscontrole en dezelfde dossierbasis worden per beoordeling eenmaal gelezen; er is geen cache tussen requests. Beide schermen gebruiken gewone geautoriseerde reads, zonder interactieve schermtransactie. Deze informatieve weergave verleent geen rechten en kan tijdens een gelijktijdige wijziging tijdelijk verouderd zijn. De daadwerkelijke toelatingsmutatie en matching blijven de actuele voorwaarden binnen hun bestaande transactie hercontroleren. Geen timeout, toelatingsregel, autorisatie, migratie of financieel proces gewijzigd.

Gerichte hotfixcontrole: 57/57 tests PASS, waaronder beide route-aanroepen en weigering vóór gegevensgebruik bij ontbrekende autorisatie. De synthetische PostgreSQL-keten bevestigt registratie, matching, regio-/tenantweigering en idempotentie zonder creditmutaties. Voor zes capabilities daalt het aantal echte SQL-aanroepen van 43 naar 24. Met 250 ms testvertraging per SQL-verzoek reproduceert de oude leestransactie P2028 (6.167 ms inclusief foutafhandeling); de nieuwe informatieve reads slagen in 2.248 en 2.254 ms met dezelfde redenen. Dit is een lokale latencyproef, geen meting van productielatentie.

- `docs/README.md`
- `docs/professional-onboarding-v3.md`
- `prisma/migrations/20261129130000_add_user_start_page/migration.sql`
- `prisma/schema.prisma`
- `scripts/test-organization-onboarding-database.ts`
- `src/app/aanbiedersdossier/bedrijfsgegevens/page.tsx`
- `src/app/aanbiedersdossier/controleren/page.tsx`
- `src/app/aanbiedersdossier/diensten-en-ervaring/page.tsx`
- `src/app/aanbiedersdossier/layout.tsx`
- `src/app/aanbiedersdossier/page.tsx`
- `src/app/account/page.tsx`
- `src/app/account/start-page-preference.test.ts`
- `src/app/account/start-page-preference.ts`
- `src/app/dashboard/page.tsx`
- `src/app/organisatie/nieuw/page.tsx`
- `src/app/organisatie/onboarding-actions.ts`
- `src/app/organisatie/page.tsx`
- `src/app/start/page.tsx`
- `src/components/account/start-page-preference.tsx`
- `src/components/auth/activate-account-form.tsx`
- `src/components/auth/login-form.test.ts`
- `src/components/auth/login-form.tsx`
- `src/components/auth/session-choice.test.tsx`
- `src/components/layout/account-workspace-shell.tsx`
- `src/components/layout/header-model.test.ts`
- `src/components/layout/header-model.ts`
- `src/components/marketplace/marketplace-dashboard.tsx`
- `src/components/providers/organization-admission-status.test.tsx`
- `src/components/providers/organization-admission-status.tsx`
- `src/components/providers/organization-onboarding-steps.test.tsx`
- `src/components/providers/organization-onboarding-steps.tsx`
- `src/components/providers/organization-onboarding.tsx`
- `src/components/providers/provider-completeness.tsx`
- `src/components/providers/provider-offering-form.test.tsx`
- `src/components/providers/provider-offering-form.tsx`
- `src/lib/account-start-page.test.ts`
- `src/lib/account-start-page.ts`
- `src/lib/marketplace/assignment-scope-service.ts`
- `src/lib/marketplace/matching-rules.ts`
- `src/lib/marketplace/matching-service.ts`
- `src/lib/organizations/organization-service.ts`
- `src/lib/providers/organization-admission-projection.ts`
- `src/lib/providers/organization-admission.test.ts`
- `src/lib/providers/organization-admission.ts`
- `src/lib/providers/provider-dossier-access.test.ts`
- `src/lib/providers/provider-dossier-access.ts`
- `src/lib/providers/provider-marketplace-onboarding.ts`
- `src/lib/providers/provider-offering-service.ts`
