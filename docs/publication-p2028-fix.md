# Gerichte reparatie opdrachtpublicatie — 29 november 2026

Basis: profielcommit `c723588fff60e7d14818ca4c7d01b8f4f996f77b`, deployment `dpl_FmF9pVRZSJQAyWmGsgZBfp9zNjjg`. Geen kortingsintegratie of schemawijziging.

## Vastgesteld en begrenzing van het bewijs

De bestaande productielog bevestigt `PrismaClientKnownRequestError / P2028` in `REQUEST_ASSIGNMENT_HANDOFF`. De fouttekst en transactieduur zijn daarin niet opgeslagen. Daardoor is de precieze oorzaak van die productieaanvraag niet achteraf sluitend vast te stellen.

Op een geïsoleerde PostgreSQL 18-database met dezelfde 105 migraties is een concrete oorzaak gereproduceerd: de oorspronkelijke publicatie voert 68 opeenvolgende SQL-opdrachten uit. Met 80 ms synthetische vertraging per opdracht verloopt de ongewijzigde Prisma-transactielimiet van 5000 ms tijdens de specialisme-/taxonomiereferenties. Prisma meldt letterlijk een expired transaction (5087 ms). Geen externe providercall of geneste transactie gevonden in deze directe keten. Dit reproduceert de foutcode en fase, maar bewijst niet de gemeten productielatentie.

## Correctie

- Specialismen, mapping, actieve taxonomietermen en gepubliceerde versies in één geparameteriseerde join, met behoud van de invoervolgorde en fail-closed referentievalidatie.
- Vier dependency-counts vervangen door één EXISTS-query met dezelfde afwijzingsvoorwaarden.
- AssignmentSpecialism-regels via één top-level createMany, zonder skipDuplicates of parallelle transaction-clientqueries.
- De twee membershipcontroles combineren bestaande account-, organisatie- en statusvoorwaarden in één databasequery per controle.

De publicatie blijft één Serializable-transactie met dezelfde advisory-/rijlocks, idempotentiesleutels, audit en rollback. Geen timeoutverhoging. Geen matching, uitnodiging of betaling wordt gestart. UI, gebruikersmelding en ADR-024-keten blijven ongewijzigd.

## Gerichte testuitvoering

- 153 unit-/contracttests, 11 bestanden: PASS.
- Lint: PASS, nul fouten en vier bestaande auth-navigatiewaarschuwingen; gewijzigde bestanden afzonderlijk zonder waarschuwingen. Productiebuild inclusief TypeScript: PASS (144,03 seconden). Een eerste TypeScript-nullabilityfout is vóór de definitieve build gecorrigeerd.
- Bestaande `npm run test:db:requests`: PASS op een tijdelijk aangemaakte, daarna verwijderde lokale database; A/B/UNKNOWN, legacy, concurrency, tenantisolatie, recovery, immutable historie en matching.
- Nieuwe `scripts/test-publication-p2028.ts`: echte PostgreSQL-keten met synthetische accounts en 80 ms queryvertraging. 48 SQL-opdrachten in plaats van 68; PASS. Variant met twee locaties: 52 SQL-opdrachten, beide revisielocaties behouden, PASS.
- Gelijktijdig herhalen geeft één Request/Assignment/handoff: PASS.
- Geïnjecteerde fout bij de audit aan het einde: volledige rollback, geen gedeeltelijke opdracht, creditboeking, factuur, aankoop, uitnodiging of outbox: PASS.
- Opzettelijk grotere vertraging (150 ms) met `--expect-timeout`: P2028 blijft afdwingen en rolt de transactie terug, PASS. De beperking is niet omzeild.
- Tijdelijke PostgreSQL-container en alle synthetische gegevens na afloop verwijderd; productie uitsluitend bestaande foutregistraties uitgelezen.

Reproductie uitsluitend in een wegwerpcontainer: PostgreSQL 18, localhost `127.0.0.1:55439`, database `publication_test`; toepassen van de bestaande 105 migraties en referentie-seed. Geen `.env` uit productie kopiëren. Uitvoeren via `tsx scripts/test-publication-p2028.ts`, eventueel `--multiple-locations`; voor de negatieve test `PUBLICATION_TEST_LATENCY_MS=150` met `--expect-timeout`. Container na afloop verwijderen, inclusief synthetische records. De test weigert andere databasehosts, poorten en namen. Op gedeelde databases niet uitvoeren.

## Beperkte productiepublicatie

1. Controleer dat de livebasis nog `dpl_FmF9pVRZSJQAyWmGsgZBfp9zNjjg` is; bewaar die READY-runtime als terugvaldoel. Hergebruik het bestaande profiel-cutoverdraaiboek, met deze fixcommit als kandidaat, niet de oude profielcommit als te bouwen bron.
2. Na natuurlijke Marketplace-dispatch en zonder actieve Finance-/outboxverwerking: actuele firewallbaseline en plannerbinding vastleggen, onafhankelijke herstelbewaking activeren, uitsluitend beide bestaande cronroutes tijdelijk beschermen.
3. Eén exacte productiebuild met `--prod --skip-domain`; bestaande bewezen databasebinding en credentials behouden. Geen migratie. Logo-upload, Academy-runtime en checkout blijven uit. READY en broninhoud bevestigen.
4. Uitsluitend de drie bestaande cronhostvoorwaarden in `rule_workmatchr_cutover_a_WxOQSR` aanpassen aan de nieuwe werkelijke host. Regelstructuur vooraf controleren; geen oude firewallversie terugzetten. Eén `vercel promote` van de gecontroleerde kandidaat; domeinen en gedeelde plannerbinding afzonderlijk verifiëren. Routes uitsluitend na PASS heropenen.
5. Login en opdrachtformulier read-only controleren. De Product Owner kan de werkelijke bewaarde opdracht zelf opnieuw publiceren; geen synthetische productieopdracht of automatische herhaling. Controleer die publicatie op afwezigheid van P2028 en dubbele overdracht. Natuurlijke Marketplace-run en financiële controlegegevens vergelijken.
6. Bij fout: verwerking gericht gesloten houden waar nodig, bereikte bindingen vaststellen; alleen gecontroleerd terug naar de profielruntime en bijbehorende hostvoorwaarden. Geen databaseherstel, dataverwijdering, handmatige cronrun of blinde rollback.

Deze oplevering voert geen productiepublicatie uit. De lokale timeoutreparatie is bewezen binnen de genoemde testlatentie; resultaat van de echte gebruikerspublicatie blijft een productieacceptatiepunt.
