# Academy-beheer: bestaande inhoud overdragen en conceptcertificaten bewerken

## Vastgestelde oorzaak en productiegrens

De geautoriseerde release `d77f2e7cde6805e451c66ee1203251770e9ceccb` is actief. De Product Owner bevestigde Academy-navigatie en het verdwijnen van beide oude versielabels. De drie beheerroutes vereisen een actieve bevoegde platformbeheerder. De productiequery vond geen cursusversies voor WL-001/002/003 en nul opgeslagen certificaatsjablonen. De 105 schemamigraties importeren deze broninhoud niet. De melding over ontbrekende cursussen is daarom correct; een navigatie- of rechtenwijziging kan de ontbrekende inhoud niet vervangen.

De eerdere certificaatleesmodus was expliciet geautoriseerd. Deze lokale vervolgcorrectie bereidt uitsluitend afzonderlijk vrij te geven conceptbewerking voor. Geen productiegegevens, configuratie of deployment zijn voor deze vervolgcorrectie gewijzigd.

## Vastgelegde bestaande broninhoud

Gebruik alleen `content/academy/release-07/` uit de actieve bronrelease. Niet de oudere bestanden direct onder `content/academy/` en niet `seed-learning.ts` (historische prototypeversie).

| Code | Versie | Hoofdstukken | Inhoudsblokken | Eindvragen | Retentievragen |
| --- | --- | ---: | ---: | ---: | ---: |
| WL-001 | 1.2-r07 | 10 | 457 | 50 | 100 |
| WL-002 | 1.3-r07 | 10 | 342 | 50 | 100 |
| WL-003 | 1.1-r07 | 10 | 321 | 50 | 100 |

De uitvoerder leest de drie vastgelegde Git-blobs rechtstreeks; Windows-CRLF-conversie van de werkboom is geen bron. De bestands-SHA-256's staan in `src/lib/learning/academy-review-transfer-manifest.json`. De manifesthash is `8b278dbe4cd5c7a5476cb92645ea8b8ea60105ffb541875e6aff951b79433510`. Geen broninhoud, vragen of antwoordmodellen aangepast. De bestaande inhoudelijke vrijgavepunten blijven open; technische validatie betekent geen commerciële of toetskundige goedkeuring.

## Reproduceerbare overdracht na afzonderlijk akkoord

1. Gebruik deze geteste correctiecommit en een schone werkboom. Voer zonder databaseverbinding uit:
   `node node_modules/tsx/dist/cli.mjs scripts/academy-review-transfer.ts --plan`
2. Leg de afzonderlijke Product Owner-toestemming voor deze drie conceptbundels vast. Maak buiten Git een afgeschermd goedkeuringsbestand met exact de velden hieronder. Stel een concreet venster van maximaal vijftien minuten vast. Controleer de bedoelde productiebranch via de bestaande bevoegde beheerinterface en bind het directe endpoint daaraan. Een databaseverbinding alleen bewijst geen Neon-branchnaam.
3. Laat de bestaande beveiligde operatorprocedure `DATABASE_URL` uitsluitend in procesgeheugen injecteren. Direct endpoint, `neondb`, `neondb_owner`, `sslmode=verify-full`; geen URL in terminalcommando, bestand of rapport. Geen productieprovidercredentials nodig.
4. Voer één keer uit:
   `node node_modules/tsx/dist/cli.mjs scripts/academy-review-transfer.ts --approval <afgeschermd-goedkeuringsbestand>`
5. De uitvoerder verifieert bronbytes, actuele database/rol, TLS en alle 105 migratienamen/checksums (bestaande vastgelegde CRLF/LF-varianten). Hij gebruikt de bestaande `writeAcademyBundle` en volledige `assertExistingAcademyBundle` binnen één seriële transactie voor alle drie opleidingen. Alles blijft `DRAFT`; geen inschrijvingen, certificaten, financiële mutaties, cursuspublicatie of providerverzoeken.
6. Bestaande inhoud wordt nooit gewijzigd. Exact dezelfde eerdere overdracht levert dezelfde versie-ID's terug zonder nieuwe importregistratie. Een afwijkend bestaand record, vraagversie of extra cursusversie leidt tot weigering en rollback van de hele transactie. Bij een onzekere verbinding: controleer eerst de importregistraties; niet handmatig verwijderen of overschrijven.
7. Laat de Product Owner de drie versies openen via `/platformbeheer/academy/cursussen`. De bestaande bundelviewer toont oorspronkelijke doelen, lessen, oefenvragen, eindvragen, juiste antwoorden en instellingen; deelnemers/resultaten zijn alleen bestaande gegevens, geen verzonnen voorbeelden. Bewaar de drie importbewijzen. Terugdraaien vóór commit gebeurt transactioneel; na commit geen automatische verwijdering, uitsluitend apart beoordeelde correctie.

Goedkeuringsbestand (voorbeeld zonder secrets, placeholders vóór uitvoering vervangen):

```json
{
  "decision": "APPROVED_ACADEMY_DRAFT_TRANSFER",
  "manifestHash": "8b278dbe4cd5c7a5476cb92645ea8b8ea60105ffb541875e6aff951b79433510",
  "hostname": "<geverifieerd-direct-productie-endpoint>",
  "database": "neondb",
  "role": "neondb_owner",
  "notBefore": "<UTC-starttijd>",
  "expiresAt": "<UTC-eindtijd-maximaal-15-minuten-later>",
  "operatorReference": "<afzonderlijk-vastgelegd-PO-besluit>"
}
```

## Bestaande certificaatontwerper

De bestaande ontwerper ondersteunt tekst, invulvelden, lettertype, kleur, positionering, randen, dupliceren, nieuwe versies, conceptopslag en synthetische PDF/PNG-voorbeelden. Er zijn nog geen opgeslagen productiesjablonen; het ingebouwde WorkMatchr-standaardsjabloon is een voorbeeld en wordt pas na een bewuste opslag een concept.

`ACADEMY_CERTIFICATE_DESIGN_ENABLED=true` geeft alleen conceptopslag en dupliceren vrij wanneer beheerinzage eveneens openstaat. De actuele actieve platformbeheeridentiteit en actieve OWNER/ADMIN-membership worden opnieuw server-side vastgesteld. Een auditor, andere organisatie of geblokkeerd account krijgt geen toegang. Bestaande concepten gebruiken de bestaande revisiecontrole; niet-concepten worden niet overschreven. Wijzigingen blijven auditbaar. Voorbeelden gebruiken synthetische waarden en maken geen certificaatrecord.

`LEARNING_RUNTIME_ENABLED=false` blijft leidend voor cursuspublicatie, toewijzingen, studenten en echte uitgifte. Sjabloonreview/activering en koppeling blijven in deze gesloten modus eveneens geblokkeerd, zowel in de interface als via de directe serveracties. Beheer van een concept is geen toestemming voor uitgifte.

Private afbeeldingopslag is in de huidige productieconfiguratie niet ingericht. Er wordt geen opslagdienst toegevoegd. Tekst en vormgeving zijn zonder uploads bruikbaar: het ingebouwde logo blijft in gesloten conceptmodus een symbolische voorbeeldverwijzing. Dat is geen vastgezet uitgiftesjabloon. De bestaande volledige authoringroute blijft het logo vóór verdere verwerking vastleggen zoals voorheen. Uploadknoppen blijven uit totdat de bestaande private opslag daadwerkelijk is geconfigureerd; server-side opslag faalt eveneens gesloten. Bestaande opgeslagen bestanden en uitgegeven certificaten worden niet gewijzigd.

## Gerichte acceptatie

De tijdelijke PostgreSQL 18-proef gebruikt 105 migraties, uitsluitend `example.invalid`-gebruikers en de bestaande niet-persoonlijke cursusbronnen. Test via:
`python scripts/acceptance/academy-students/run.py --admin-repair`

Controlepunten: atomaire rollback bij inhoudsconflict; volledige import van drie gesloten versies; idempotente herhaling; echte databaseautorisatie voor beheerder/auditor/andere organisatie/geblokkeerd account; conceptbewerking/heropenen/verouderde revisie/versiebehoud/voorbeeld; nul inschrijvingen, certificaten, aankopen, credits en publicaties. De eigen container wordt na afloop verwijderd; bestaande containers blijven ongemoeid.

Uitvoering 15 november 2026, Node 25.6.1 / PostgreSQL 18:
- 52 gerichte unit-/component-/PDF-regressies PASS. Twee PDF-renderproeven overschreden eerst de standaard vijf seconden; de gerichte hertest met dertig seconden is PASS, zonder wijziging aan de renderer.
- 5/5 PostgreSQL-integratieproeven PASS met de exacte Git-bronnen; 105 migraties toegepast op uitsluitend de eigen testdatabase; opruiming van de gelabelde testcontainer bevestigd.
- Overdrachtsplan zonder databaseverbinding PASS; verlopen goedkeuringsbestand geweigerd vóór verbinding.
- `npm run lint` PASS: nul fouten, vier bestaande waarschuwingen in ongewijzigde authenticatiecomponenten. Gerichte lint over de uiteindelijke gewijzigde TypeScript-bestanden eveneens PASS.
- Afzonderlijke TypeScript-controle `tsc --noEmit` PASS (exitcode 0).
- `npm run build` BLOCKED: Turbopack/PostCSS kan zijn CSS-worker voor het ongewijzigde `globals.css` niet starten; subprocess eindigt met exitcode 0 vóór verbinding met de worker. Dezelfde fout bij één gecontroleerde uitvoering buiten de sandbox. Geen CSS-, buildconfiguratie- of dependencywijziging gedaan. Dit is geen geslaagde productiebuild en geen vrijgave voor deployment; exacte omgevingsrootcause niet vastgesteld.
- Alle 105 migraties en alle oorspronkelijke cursusbundels zijn Git-inhoudelijk ongewijzigd.

Bewijs lokaal onder `.local-storage/academy-students-c4b6bb7a9d1e434490e49ab6e3d9cd1d/`, `academy-admin-repair-build-final.log`, `academy-admin-repair-lint.log` en `academy-review-transfer-plan.json`. Deze lokale uitvoeringsbestanden zijn niet gecommit.

Productreview: bestaande componenten en Nederlandse labels; geen nieuwe module of prijswijziging; zichtbare bewerkingsacties volgen de serverrechten; conceptbewerking maakt geen commerciële belofte. Handmatige productieacceptatie van inhoud en ontwerper, mobiel en toetsenbord volgt na afzonderlijk geautoriseerde overdracht en deployment.

## Afzonderlijke productieautorisaties

De bestaande productiecode `d77f2e7` kan deze conceptbundels al lezen. De afzonderlijk geautoriseerde gegevensoverdracht vereist daarom geen nieuwe applicatiedeployment. De lokale certificaatcorrectie mag pas na een geslaagde productiebuild en afzonderlijk deploymentakkoord worden uitgerold.

- Eenmalige overdracht van de drie vastgelegde bundels als conceptinhoud volgens bovenstaand plan; geen schemamigratie.
- Deployment van de nieuwe lokale correctiecommit en activering van `ACADEMY_CERTIFICATE_DESIGN_ENABLED=true`, met `ACADEMY_ADMIN_READ_ENABLED=true` en `LEARNING_RUNTIME_ENABLED=false`.
- Opslaan van conceptcertificaatsjablonen door de bevoegde beheerder na die vrijgave. Geen activering, koppeling of echte uitgifte.

Er is geen toestemming voor een van deze productiehandelingen uit de lokale voorbereidingsopdracht afgeleid.

## Gewijzigde bestanden

- `.env.example`
- `docs/academy-admin-content-repair.md`
- `docs/README.md`
- `scripts/academy-review-transfer.ts`
- `scripts/acceptance/academy-students/run.py`
- `src/app/platformbeheer/academy/certificaten/sjablonen/media/route.test.ts`
- `src/app/platformbeheer/academy/certificaten/sjablonen/media/route.ts`
- `src/app/platformbeheer/academy/certificaten/sjablonen/page.tsx`
- `src/components/learning/certificate-designer-admin.test.tsx`
- `src/components/learning/certificate-designer.tsx`
- `src/lib/learning/academy-admin-repair.integration.test.ts`
- `src/lib/learning/academy-review-transfer-manifest.json`
- `src/lib/learning/academy-review-transfer.test.ts`
- `src/lib/learning/academy-review-transfer.ts`
- `src/lib/learning/certificate-design-authorization.test.ts`
- `src/lib/learning/certificate-design-authorization.ts`
- `src/lib/learning/certificate-design-gate.test.ts`
- `src/lib/learning/certificate-design-service.ts`
- `src/lib/learning/learning-media-storage.ts`
- `src/lib/learning/learning-runtime-gate.test.ts`
- `src/lib/learning/learning-runtime-policy.ts`
