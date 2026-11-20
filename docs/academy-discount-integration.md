# Academy-kortingsbeheer: lokale integratie

Status: technisch GO voor afzonderlijke releasebeoordeling van het gesloten kortingsbeheer; geen productie- of verkoopvrijgave.

## Herkomst en afbakening

Afzonderlijke branch `codex/academy-discount-integration`, gebaseerd op het herstelonderzoek
`3249bba9ca6dccc58385927b6bd0dae5ce2078da`. Het oorspronkelijke promotieformulier,
de promotieservice, validaties, prijskeuze en beschermingsregels zijn hergebruikt uit
`f646cc8650aab3938d85987aa44a0d5cd708c8de`.
Platformbeheer V2 blijft afzonderlijk op `2c676874cfff302d81ca57818e01f0cde925af50`.

Bediening: Platformbeheer > Academy > Prijzen & kortingen > Nieuwe korting.
Bestaande kortingen kunnen worden gezocht, bekeken en met revisiecontrole aangepast.
Identiteit (code/account/organisatie), bestaande aankoopprijzen en gebruikshistorie
zijn onveranderlijk. Alle beheershandelingen vereisen de bestaande centrale beheerautorisatie.

## Datamodel en migratiebeoordeling

Nieuwe migratie: `20261120170000_integrate_academy_promotions`.
De bestaande 105 migraties worden niet herschreven. Er komen drie tabellen bij:

- LearningAcademyPriceVersion: versiegebonden prijsregistratie uit het prototype; in deze
  integratie geen prijswijzigingsinterface en geen verandering van de reguliere prijs.
- LearningAcademyPromotion: actiecode, account- of organisatiekorting, geldigheid,
  scope, limieten en optimistische revisiecontrole.
- LearningAcademyPromotionUse: reservering/commit/vrijgave, gekoppeld aan de bestaande
  FinancialPurchase, exacte cursusversie en eventuele inschrijving; onveranderlijke prijssnapshot.

De niet-bestaande oude LearningAcademyOrder-keten wordt niet ingevoerd.
De bestaande FinancialPurchase-kindconstraint krijgt uitsluitend een aanvullende tak voor
expliciet gemarkeerde promotieaankopen. Een uitgestelde databasecontrole vereist daarvoor
altijd een bijpassende promotiereservering. Credit-, Pro- en oude pilotvoorwaarden blijven behouden.
De import-migratiemanifest wordt met migratie 106 uitgebreid, zodat import dezelfde schema-eisen houdt.
Geen migratie op productie uitgevoerd.

## Bestaande betaalverwerking

De adapter gebruikt de bestaande FinancialPurchase-, Mollie-webhook-, factuur-, fiscale,
creditnota-, refund- en Jortt-services. De bestaande persoonlijke 99%-pilotroute blijft behouden.
Een duurzame aankoopintentie voorkomt een tweede providerverzoek bij herhaling. Bij een
onzekere provideruitkomst blijft reconciliatie nodig; een herhaling begint geen nieuwe betaling.
Reserveringen tellen mee voor gebruikslimieten; alleen definitief mislukte/geannuleerde/verlopen
betalingen geven deze vrij. Een late betaling na vrijgave gaat naar beoordeling zonder cursusrecht.
Een 100%-korting gebruikt geen betaalprovider. Een 0%-regeling levert geen kortingsrecht op.

De huidige keten ondersteunt één persoonlijke inschrijving per aankoop. De oude vijfpersoons-
orderketen wordt niet opnieuw gebouwd. Organisatiekorting vereist actuele bevoegde membership;
de organisatie wordt de factuurpartij, het cursusrecht blijft persoonsgebonden.

## Gesloten vrijgave

- `ACADEMY_PROMOTIONS_ADMIN_ENABLED=true` plus bestaande Academy-beheerflag: beheer beschikbaar.
- `ACADEMY_PROMOTION_CHECKOUT_ENABLED=true` én `LEARNING_RUNTIME_ENABLED=true`: promotiecheckout.
- Beide nieuwe schakelaars staan bij ontbreken uit. Er is geen nieuwe publieke checkout geopend.
- De reguliere prijs en bestaande bevestigde fiscale beleid blijven leidend.
- Geen echte betaal-, mail- of Jortt-provider wordt in de acceptatie gebruikt.

## Verificatie

- Formulier-/prijsregels: 53/53 PASS; oorspronkelijke focustest wacht nu op het uitgevoerde effect.
- Aanvullende financiële regressies: 59/59 PASS (refunds, Jortt, betaalverificatie, Pro, Marketplace-preview).
- PostgreSQL 18: 13/13 PASS, inclusief herhaalde/concurrente aankopen, limieten, ongeldige codes,
  autorisatie, onveranderlijke snapshots, gratis aankoop, refund, creditnota en fake-Jortt.
- Upgrade 105 naar 106: PASS. Alle 105 checksums en vooraf aanwezige synthetische gebruiker/cursus behouden.
- Browser desktop en mobiel: 5/5 PASS (aanmaken, heropenen, wijzigen, opnieuw lezen,
  anonieme toegang, auditorcontrole op HTML/RSC en behoud van de aangemaakte code).
- Productiebuild: PASS, `npm run build -- --webpack`, Next.js 16.4.5; publieke origins en gesloten leeromgeving.
- TypeScript: PASS. Lint: PASS, nul fouten en vier bestaande authnavigatiewaarschuwingen.
- Definitieve financiële/platformregressies: 198/198 PASS.

De eerste browserstart vond plaats voordat de productiebuild geheel was afgerond en faalde op
serverbereikbaarheid. Na afronding is de echte browserproef geslaagd. Enkele unitimports overschreden
onder lokale bouwbelasting vijf seconden; de definitieve set gebruikt één worker en 30 seconden
per test zonder gewijzigde inhoudelijke assertions.

Bewijs: [desktop](acceptance/academy-discount-integration/promotions-desktop.png),
[mobiel](acceptance/academy-discount-integration/promotions-mobile.png),
[browserresultaten](acceptance/academy-discount-integration/discounts-results.json).

De acceptatierunner maakt uitsluitend een tijdelijke PostgreSQL 18-container aan, beperkt de runtime
tot een niet-superuser en ruimt de container inclusief synthetische gegevens op. Alle providers zijn
fake; browsernetwerk is beperkt tot localhost. Geen productieomgeving benaderd.

## Afzonderlijke latere vrijgave

De migratie en de twee gesloten vrijgaveschakelaars vereisen een afzonderlijk releasebesluit.
Een beheerrelease is geen commerciële Academy-opening. Er is geen nieuwe publieke checkoutroute
opengesteld. De nieuwe promotieadapter is via de bestaande financiële verwerkingsservices getest;
voor daadwerkelijke verkoop blijven de bestaande inhoudelijke/fiscale/commerciële besluiten vereist.
Geen wijziging aan Marketplace-/BHV-bedrijfsregels, Pro-prijzen, credits, planners of dependencies.

## Gewijzigde bestanden

- `docs/ERD.md`
- `docs/README.md`
- `docs/academy-discount-integration.md`
- `docs/acceptance/academy-discount-integration/discounts-results.json`
- `docs/acceptance/academy-discount-integration/promotions-desktop.png`
- `docs/acceptance/academy-discount-integration/promotions-mobile.png`
- `docs/data-dictionary.md`
- `docs/database.md`
- `prisma/migrations/20261120170000_integrate_academy_promotions/migration.sql`
- `prisma/schema.prisma`
- `scripts/acceptance/academy-students/promotions.mjs`
- `scripts/acceptance/academy-students/promotions.py`
- `src/app/platformbeheer/academy/prijzen/actions.ts`
- `src/app/platformbeheer/academy/prijzen/page.tsx`
- `src/app/platformbeheer/financien/kortingen/page.tsx`
- `src/components/learning/academy-pricing-admin-forms.test.tsx`
- `src/components/learning/academy-pricing-admin-forms.tsx`
- `src/lib/finance/financial-purchase-service.ts`
- `src/lib/finance/invoice-service.ts`
- `src/lib/learning/academy-import-migrations.json`
- `src/lib/learning/academy-pricing-service.ts`
- `src/lib/learning/academy-pricing-store.ts`
- `src/lib/learning/academy-promotion-checkout.ts`
- `src/lib/learning/academy-promotions.integration.test.ts`
- `src/lib/learning/academy-withdrawal.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.test.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.ts`
