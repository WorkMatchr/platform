# Scopeconfiguraties beheren

Lokale beheerroute: `/beheer/marktplaats/scopeconfiguraties`, bereikbaar vanuit Marktplaatsbeheer. Geen migratie, seed, productiepublicatie of automatische beleidsgoedkeuring.

## Bevoegdheid en besluiten

Elke service controleert een ACTIVE platform-ADMIN met actieve OWNER/ADMIN-membership in WORKMATCHR_PLATFORM. Voorbereiden en beoordelen vereisen bovendien de bestaande actuele PROVIDER_REVIEWER-grant; publiceren vereist PROVIDER_APPROVER. Deze route verleent geen rechten. De voorbereider mag niet zelf beoordelen of publiceren. Publicatie controleert opnieuw de actuele rechten van de beoordelaar. De beoordelaar mag publiceren als deze ook approver is. Er zijn dus minimaal twee bevoegde personen nodig.

Een concept bevat uitsluitend expliciet gekozen, bestaande gepubliceerde SERVICE-v2-termen en de bestaande gepubliceerde QUALIFICATION-term STANDARD_SERVICE_SCOPE met de exacte scopeReference. Alle diensten krijgen de reeds door qualifyScopePolicy ondersteunde standaardvoorwaarden: QUALIFICATION, niet verplicht, SELF_DECLARED, geen afzonderlijke geldigheids- of beroepsaansprakelijkheidseis vanuit deze configuratie en geen specialismTermId. Dit wijzigt geen hard deskundigheidsvereiste, zakelijke toelating of opdrachtscopebesluit. Andere regelvarianten worden niet als goedgekeurd geaccepteerd. De beheerder bevestigt deze inhoud expliciet; niets staat vooraf aangevinkt.

Beide geldigheidsdatums met expliciete tijdzone, een motivering en beleidsbesluitreferentie zijn verplicht. De server kent het versienummer toe en berekent SHA-256 over versie, UTC-geldigheidsperiode en alle gesorteerde regelvelden. Beoordeling en publicatie herberekenen de checksum en vergelijken deze met de onveranderlijke voorbereidingsaudit. Ontbrekende, verlopen of gewijzigde canonieke referenties blokkeren publicatie.

MarketplaceAuditEvent bevat voorbereiding, aanvraagreferentie, goedkeuring/afwijzing en publicatie met actor, tijdstip, reden, checksum en gekoppelde besluit-ID's. Afwijzing is definitief voor dat concept. Correcties krijgen een nieuwe conceptversie; er is geen edit/delete-route. Publiceren keurt geen afzonderlijke opdracht goed. Vrije/onduidelijke opdrachten blijven via de bestaande bevoegde scopebeoordeling lopen.

De bestaande databaseconstraints en immutable-triggers blijven ongewijzigd. Een transactionele advisory lock serialiseert versietoekenning en publicatie; een rijlock beschermt het beoordeelde concept. SERIALIZABLE-transacties rollen bij fouten volledig terug. Herhaling met dezelfde aanvraagreferentie/invoer of dezelfde publicatie is idempotent; afwijkende inhoud, ingetrokken rechten en conflicterende besluiten worden geweigerd.

## Bewuste grenzen

Er kan volgens de bestaande databaseconstraint maar een configuratie PUBLISHED zijn. Deze route trekt een bestaande gepubliceerde versie nooit automatisch in, ook niet als de periode verstreken is. Vervanging vereist een afzonderlijk gecontroleerd intrekkings-/overgangsbesluit en is geen onderdeel van deze eerste publicatieroute. Historische configuraties, opdrachten, scopebesluiten, uitnodigingen en financiele gegevens blijven bewaard.

Ontbreekt de canonieke grondslag, dan toont het beheerscherm dit en kan geen concept worden voorbereid. De route maakt geen kwalificatietermen of diensten aan. De bestaande gebruikersmelding bij ontbrekende scopeconfiguratie blijft gesloten en begrijpelijk.

Voor uitsluitend de op 4 december 2026 vastgestelde grondslag is de afzonderlijke [beveiligde catalogushandeling](canonical-scope-foundation.md) beschikbaar via `/beheer/marktplaats/scopeconfiguraties/grondslag`. Zij vereist eigen voorbereiding, onafhankelijke beoordeling en expliciete publicatie; scopeconfiguraties worden daarmee niet automatisch goedgekeurd.

## Nodig voor echte publicatie

1. Inhoudelijk besluit welke bestaande diensten onder de standaardgrondslag vallen, en bevestiging dat de genoemde voorwaarden voor die diensten juist zijn. Bij aanvullende verplichte eisen is deze beperkte standaardroute niet voldoende.
2. Canonieke gepubliceerde diensten en de exacte grondslag moeten via de bevoegde catalogusprocedure beschikbaar zijn; ontbrekende referenties worden niet met een testfixture ingevuld.
3. Expliciete ingangs- en einddatum, besluitreferentie en motivering.
4. Bestaande geldige reviewer-/approver-grants voor minimaal twee onafhankelijke platformactors.
5. Afzonderlijke releaseacceptatie en toestemming voor het echte beleids-/publicatiebesluit. Geen historische matchingtoestemming afleiden.

## Lokale verificatie

Gerichte unit- en paginasimulaties: 21 PASS. De PostgreSQL-ketentest gebruikt uitsluitend een tijdelijke localhostdatabase, beperkte runtime-rechten, synthetische accounts en gesimuleerde notificaties. Hij test de echte beheerroute en daarna de gecombineerde dienst-/specialismenmatching tot offerte, gunning en ledger. Canonieke testreferenties en het intrekken van de oude synthetische fixture zijn uitsluitend testvoorbereiding, geen productieherstelprocedure.

De echte PostgreSQL-beheer-/matchingproef is PASS. Voor publicatie werd het ontbreken van rechten/goedkeuring, zelfbeoordeling, afwijzing, checksumafwijking en een bestaande publicatie gecontroleerd. De goedgekeurde versie leverde daarna geldig gezamenlijk scopebewijs voor dienstverlening en specialismen tot offerte/gunning. Gepubliceerde inhoud kon niet worden overschreven; de afgewezen conceptversie bleef behouden. Er zijn geen externe provideracties uitgevoerd.

Publicatie roept matching niet rechtstreeks aan. De bestaande kwartierdispatch hervat wachtende intents; individuele scopebesluiten, actuele opdrachtgeversautorisatie en alle matchingvoorwaarden blijven vereist. Een toekomstige ingangsdatum wordt pas vanaf die datum bruikbaar voor matching.

## Gewijzigde bestanden

- `src/lib/marketplace/scope-configuration.ts`: bestaande modellen, versie/checksum, rechten, besluiten en publicatie.
- `src/lib/marketplace/scope-configuration.test.ts`: validatie- en beveiligingstests.
- `src/app/beheer/marktplaats/scopeconfiguraties/page.tsx`: voorbereiding, beoordeling, publicatie en auditinzage.
- `src/app/beheer/marktplaats/scopeconfiguraties/actions.ts`: geauthenticeerde serveracties en begrensde foutmeldingen.
- `src/app/beheer/marktplaats/scopeconfiguraties/page.test.tsx`: gerichte paginasimulaties.
- `src/app/beheer/marktplaats/page.tsx`: ingang naar configuratiebeheer.
- `scripts/test-automatic-matching-chain.ts`: echte lokale configuratiepublicatie en matchingcompatibiliteit.
- `docs/README.md` en dit document: ingang, rechten en publicatievoorwaarden.

TypeScript PASS; volledige lint PASS (0 fouten, 4 bestaande waarschuwingen buiten deze wijziging).

Productiebuild PASS, inclusief de nieuwe afgeschermde beheerroute en TypeScript. Alle controles zijn lokaal uitgevoerd; geen productiegegevens, configuraties of deployments gewijzigd.
