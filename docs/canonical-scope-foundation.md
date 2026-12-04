# Canonieke scopegrondslag — V3.0-LAUNCH-01

## Inhoudelijk besluit

Op 4 december 2026 heeft de Product Owner WorkMatchr de grondslag **Algemene deskundigheid en professionele uitvoering** expliciet vastgesteld. Dit document legt het in de opdracht verstrekte besluit vast; technische publicatie is daarmee niet uitgevoerd.

- Catalogustype: `QUALIFICATION`.
- Code: `STANDARD_SERVICE_SCOPE`.
- Exact label: `V3.0-LAUNCH-01 — Algemene deskundigheid en professionele uitvoering`.
- Besluitreferentie: `V3.0-LAUNCH-01`; besluitdatum: `2026-12-04`.

1. Uitsluitend toepasbaar op bestaande gepubliceerde diensten die afzonderlijk aan een scopeconfiguratie worden gekoppeld.
2. Matching houdt rekening met gevraagde deskundigheden en verplichte specialismen.
3. Vanuit deze grondslag geldt geen afzonderlijk verplicht individueel kwalificatiedossier.
4. Zelfverklaring is toegestaan zonder andere verificatieverplichtingen te vervangen.
5. Vanuit deze grondslag gelden geen aanvullende individuele geldigheids- of beroepsaansprakelijkheidseisen.
6. Alle overige wettelijke, contractuele, organisatorische en veiligheidscontroles blijven onverkort gelden.
7. Onduidelijke opdrachten blijven onderworpen aan bevoegde scopebeoordeling.
8. De referentie keurt geen individuele opdracht of professionele organisatie goed.

Motivering: automatische matching mogelijk maken zonder opdrachtgevers onnodig met technische keuzes te belasten, met behoud van verplichte deskundigheid, toelatingscontroles, auditbaarheid en onafhankelijke besluitvorming.

## Beperkte beheerhandeling

Route: `/beheer/marktplaats/scopeconfiguraties/grondslag`, gekoppeld vanuit scopeconfiguraties. Geen algemeen catalogusbeheer, seed, matchingaanroep of nieuwe migratie. De bestaande `ProviderTaxonomy`, `ProviderTaxonomyVersion`, `ProviderTaxonomyTerm` en append-only `MarketplaceAuditEvent` worden hergebruikt.

Elke lees- en schrijfhandeling controleert een actuele platform-ADMIN met actieve OWNER/ADMIN-membership in WORKMATCHR_PLATFORM. Voorbereiden en beoordelen vereisen bovendien PROVIDER_REVIEWER; publiceren PROVIDER_APPROVER. Een tweede bevoegde persoon beoordeelt. De voorbereider mag niet beoordelen of publiceren. De beoordelaar mag daarna afzonderlijk publiceren wanneer deze ook approver is. Diens beoordelaarsrechten worden bij publicatie opnieuw gecontroleerd. De route kent geen rechten toe.

Voorbereiden vereist de exacte besluitreferentie, besluitdatum, expliciete niet vooraf aangevinkte bevestiging, motivering en een aanvraag-UUID. De server bepaalt uitsluitend de hierboven vastgestelde term. Nieuwe inhoud krijgt een nieuwe conceptversie; afgewezen besluiten kunnen niet worden herzien. Geen edit-, delete-, retire- of vervangroute. Als QUALIFICATION al gepubliceerd is, stopt deze beperkte route zonder bestaande catalogi te wijzigen.

SHA-256 bindt besluitreferentie/datum, catalogusidentiteit/type/code, versienummer en alle betekenisvolle termvelden. Beoordelen en publiceren vergelijken zowel de inhoud als de checksum met de onveranderlijke voorbereidingsaudit. Alle stappen bevatten actor, database-tijdstip, besluitreferentie, datum en motivering. Publicatie verwijst naar voorbereiding en onafhankelijke beoordeling. De bestaande database-triggers beschermen gepubliceerde versies, termen en auditregels.

SERIALIZABLE-transacties, een eigen transactionele advisory lock en versierijlocks voorkomen conflicterende versietoekenning en publicatie. Herhaalde identieke verzoeken gebruiken hetzelfde resultaat; afwijkende aanvraaginvoer wordt geweigerd. Bij een serialisatieconflict kan hetzelfde verzoek opnieuw worden aangeboden; er vindt geen gedeeltelijke publicatie plaats. SERVICE-v2 en andere catalogi worden niet geschreven.

## Afzonderlijke productiehandelingen

Na afzonderlijke releaseacceptatie en deploymentautorisatie:

1. Bevoegde voorbereider registreert het concept met dit besluit en motivering.
2. Een andere actuele reviewer controleert de exacte grondslag en keurt goed of wijst af.
3. Een approver die niet de voorbereider is publiceert expliciet de goedgekeurde versie.
4. Controleer herkenning in scopeconfiguraties. Bereid daarna afzonderlijk de dienstgebonden scopeconfiguratie voor, inclusief geldigheid, beoordeling en publicatie.

De grondslag alleen maakt matching niet vrij. Scopeconfiguraties, opdrachtgeversautorisatie, opdrachtscopebesluiten, deskundigheid en overige controles blijven vereist. Geen historische toestemming of goedkeuring wordt afgeleid.

## Gerichte verificatie

`scope-foundation.test.ts`, de grondslagpaginatests en `scripts/test-scope-foundation-database.ts` controleren autorisatie, onafhankelijke besluiten, checksums, retries, publicatieconflicten, immutable opslag, SERVICE-v2-behoud en herkenning door de bestaande scopeconfiguratieservice. De databaseproef accepteert uitsluitend localhost, maakt zelf een tijdelijke database met synthetische accounts en beperkte runtime-rol, en verwijdert die in `finally`. Er worden geen matchingruns, financiële transacties of notificaties aangemaakt.

TD-051 blijft voor algemeen catalogusbeheer open; uitsluitend deze vastgestelde grondslag wordt ondersteund.

De gerichte unit- en paginasimulaties zijn 43/43 PASS (22 voor deze grondslag en 21 bestaande scopeconfiguratiecontroles). De echte PostgreSQL-proef is 20/20 PASS, inclusief gelijktijdige publicatie, veilige retry na serialisatieconflict, immutable audit/termen, behoud van alle 19 SERVICE-v2-termen en voorbereiding van een scopeconfiguratie met de gepubliceerde testgrondslag. Geen matching, notificatie of financiële mutatie ontstond. Testdatabase, rollen en tijdelijke container zijn opgeruimd.

TypeScript PASS. Lint PASS: nul fouten en vier bestaande navigatiewaarschuwingen in authcomponenten buiten deze wijziging. PostgreSQL gaf daarnaast de bestaande pg-driverwaarschuwing over gelijktijdige queries op één transactieverbinding; de controles slaagden. Er is geen echte browser- of productieacceptatie uitgevoerd.

Productiebuild PASS (755,13 seconden), inclusief de dynamische grondslagbeheerroute en de afsluitende TypeScript-controle. Gebouwd met uitsluitend synthetische localhostconfiguratie, zonder externe providers. Geen push, deployment of productiepublicatie uitgevoerd.

## Bestanden

- `src/lib/marketplace/scope-foundation.ts`
- `src/lib/marketplace/scope-foundation.test.ts`
- `src/app/beheer/marktplaats/scopeconfiguraties/grondslag/actions.ts`
- `src/app/beheer/marktplaats/scopeconfiguraties/grondslag/form.tsx`
- `src/app/beheer/marktplaats/scopeconfiguraties/grondslag/page.tsx`
- `src/app/beheer/marktplaats/scopeconfiguraties/grondslag/page.test.tsx`
- `src/app/beheer/marktplaats/scopeconfiguraties/page.tsx`
- `scripts/test-scope-foundation-database.ts`
- `docs/canonical-scope-foundation.md`
- `docs/scope-configuration-management.md`
- `docs/README.md`
