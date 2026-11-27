# Centraal kortingsbeheer V1

## Bron en scope

Branch: `codex/central-discount-management-v1`.
Basis: `8a0a0678a71b5526cde7d3b0ed5670513fa67236`; Git merge-base bevestigt
Platformbeheer V2 `2c676874cfff302d81ca57818e01f0cde925af50` als voorouder.
Alle werkzaamheden zijn lokaal in een afzonderlijke worktree uitgevoerd.

## Bediening en grenzen

- Platformbeheer → Financiën → Kortingen en kortingscodes: productfilter
  Academy/creditpakketten en zoeken op code; Academy ondersteunt ook zoeken op naam.
- Academy: bestaand formulier voor aanmaken, revisiegebonden wijzigen en deactiveren.
  Percentage, cursussen, account/organisatie, geldigheid en gebruikslimieten blijven behouden.
  De bestaande route `/platformbeheer/academy/prijzen` blijft beschikbaar.
- Credits: nieuwe code met percentage, vast bedrag of bonuscredits; pakketselectie,
  minimumaankoop, geldigheid, totaalmaximum, nieuwe klanten en eenmalig per organisatie.
  Na aanmaken zijn voorwaarden alleen-lezen. Statuswijzigingen vereisen een reden.
- Gebruik en audit: bestaande creditgebruikstellers en aankooplinks; Academy-reserveringen,
  aankopen met vastgelegde bedragen en beheerhandelingen. Geen fictieve transacties.
- Autorisatie: bestaande actieve platformoperatorcontrole op pagina, actie en services.
  Actor wordt uit de sessie afgeleid, nooit uit het formulier.
- Geen nieuwe kortingsengine; bestaande prijssnapshots, Pro-voordeeluitsluiting,
  Mollie-verificatie, refund-, factuur- en Jortt-keten blijven leidend.

De statusservice vergrendelt de kortingsrij tijdens een statuswijziging, behandelt
dezelfde status als een no-op en kent iedere werkelijke overgang een unieke auditidentiteit toe.
Dit herstelt het conflict bij herhaald activeren/deactiveren zonder historische events te wijzigen.

## Database

Geen nieuwe migratie bovenop de Academy-integratie. Migratie
`20261120170000_integrate_academy_promotions` en het schema zijn ongewijzigd.
Deze bestaande migratie brengt 105 naar 106, voegt de drie Academy-tabellen toe
en bevat de bestaande FinancialPurchase-constraint en beschermende triggers.

De lokale runner past eerst de 105 migraties toe op een nieuwe PostgreSQL 18-container,
maakt synthetische historie en past daarna migratie 106 toe. Zij vergelijkt de 105
checksums, gebruiker, cursus en een bestaande financiële aankoop vóór/na de upgrade.
De tests gebruiken vervolgens een niet-superuser; alle providers zijn fake.
De container wordt in een finally-blok verwijderd, na controle van zijn unieke label.

## Vrijgave

Voor afzonderlijke acceptatie: eerst de bestaande migratie beoordelen en uitsluitend
in de daarvoor geautoriseerde omgeving toepassen. Daarna de build met de juiste origins
en databasebinding controleren. Academy-beheer vereist de bestaande beheerflag en
`ACADEMY_PROMOTIONS_ADMIN_ENABLED=true`.
`ACADEMY_PROMOTION_CHECKOUT_ENABLED=false` en `LEARNING_RUNTIME_ENABLED=false` blijven vereist.
Een beheerrelease opent geen verkoop en voert geen betalingen uit.

Beperkingen: Academy kent alleen percentagekorting en individuele opleidingen.
Geen Pro-, Compliance-, BHV- of wijzerkortingen. Academy toont maximaal 100 zoekresultaten;
audit en Academy-aankopen tonen de laatste twintig, creditkaarten de laatste vijf aankopen.
De volledige historie blijft opgeslagen. De twee bestaande kortingsmodellen blijven gescheiden;
een gelijknamige code wordt niet automatisch productoverstijgend.

## Reproduceerbare lokale controles

- Gerichte formulier-/beleid-/navigatieset: 82 PASS.
- Financiële/platformregressies: 335 PASS (overlap met bovenstaande set; niet optellen).
- Serveracties: 4 PASS.
- Geïsoleerde PostgreSQL-integratie: 15 PASS.
- TypeScript en productiebuild (webpack): PASS.
- Lint: nul fouten; vier bestaande authnavigatiewaarschuwingen buiten scope.

Browser- en migratieacceptatie:
`ACADEMY_PLAYWRIGHT_PATH` wijst naar de lokaal geïnstalleerde Playwright-module;
voer vanuit de worktree `python scripts/acceptance/academy-students/promotions.py --browser` uit.
Docker moet het bestaande image `postgres:18` hebben. De browser gebruikt uitsluitend localhost.
De eerste browserstart liep vooruit op de buildafronding; de runner wacht nu ook op het
servermanifest en het verdwijnen van de buildlock. Een te strikte select-selector is hersteld.
Deze mislukte proeven zijn niet als PASS geteld; tijdelijke containers zijn verwijderd.

## Gewijzigde bestanden ten opzichte van de Academy-integratie

- docs/README.md
- docs/central-discount-management-v1.md
- scripts/acceptance/academy-students/promotions.mjs
- scripts/acceptance/academy-students/promotions.py
- src/app/platformbeheer/academy/prijzen/actions.ts
- src/app/platformbeheer/academy/prijzen/page.tsx
- src/app/platformbeheer/financien/kortingen/actions.ts
- src/app/platformbeheer/financien/kortingen/actions.test.ts
- src/app/platformbeheer/financien/kortingen/page.tsx
- src/components/finance/credit-discount-admin-forms.tsx
- src/components/finance/discount-audit.tsx
- src/components/learning/academy-discount-section.tsx
- src/lib/finance/credit-discount-admin-input.ts
- src/lib/finance/credit-discount-admin-input.test.ts
- src/lib/finance/discount-code-service.ts
- src/lib/learning/academy-promotions.integration.test.ts

Aanvullend worden uitsluitend geredigeerde acceptatieresultaten en synthetische schermbeelden
onder docs/acceptance/central-discount-management-v1 opgenomen. Geen credentials, lokale
omgevingsbestanden of ongeredigeerde serverlogs worden gecommit.

## Definitief acceptatieresultaat

6/6 browsercontroles PASS, inclusief beide zoekparameters, drie creditkortingsvormen,
herhaalde statuswisselingen, Nederlandse auditlabels, bestaande Academy-route en
HTML/RSC-autorisatie. Alle genoemde suites eindigen met nul FAIL en nul skips.
De laatste build bevat ook de centrale ondersteuning van de bestaande Academy-zoekparameter q.
De tijdelijke container is verwijderd; geen gedeelde of productiedatabase gebruikt.

Bewijsbestanden:
- [Resultaten](acceptance/central-discount-management-v1/results.json)
- [Browsercontroles](acceptance/central-discount-management-v1/discounts-results.json)
- [Desktop](acceptance/central-discount-management-v1/promotions-desktop.png)
- [Academy mobiel](acceptance/central-discount-management-v1/promotions-mobile.png)
- [Credits mobiel](acceptance/central-discount-management-v1/central-credits-mobile.png)

Advies: GO voor afzonderlijk geautoriseerde stagingacceptatie. Geen productie-uitrol
of migratievrijgave binnen deze opdracht. De 106e migratie en beheervrijgave vereisen
een afzonderlijk besluit; commerciële Academy blijft gesloten.
