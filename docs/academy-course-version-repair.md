# Academy — conceptversies terugvinden en verder bewerken

Basis: e1b21c59117e7025fc98d76e6ed4a2ecae1a1ac8. Alleen lokale correctie, geen productie-uitvoering.

## Productiebevinding: niet opgeslagen

Read-only controle op 17 november 2026 om 18:49 UTC: alleen WL-001 1.2-r07, WL-002 1.3-r07 en WL-003 1.1-r07, alle drie DRAFT met tien hoofdstukken, aanwezig. Geen aanvullende conceptversies en geen ACADEMY_DRAFT_SAVED-gebeurtenissen voor deze opleidingen. De volledige drie oorspronkelijke bundels zijn in geheugen met de Git-bron vergeleken: identiek. Geen productiegegevens of credentials geëxporteerd of gewijzigd.

Conclusie: de beschreven opslagpoging heeft geen concept opgeslagen. De exacte clientfout van die poging is niet geregistreerd en kan niet achteraf als bewezen worden aangewezen. De gerichte codecontrole toont wel drie concrete beperkingen: een gewijzigde cursustitel werd geweigerd door de globale cursusidentiteitscontrole; ieder opgeslagen bundelconcept moest als nieuwe versie worden gekopieerd; de succesmelding verdween door onmiddellijke navigatie. De index filterde concepten niet weg, maar toonde alleen versienummers zonder concepttitel of status.

## Gerichte correctie

- **Nieuwe conceptversie maken** start expliciet de bestaande kopieerroute. Alleen een versienaam invullen schrijft niets. Een gebruikte versienaam wordt bij voorbereiden geweigerd.
- Titel en ondertitel zijn versiegebonden in bestaande sourceMetadata. De globale cursusidentiteit, code, adresnaam en oorspronkelijke versies blijven behouden.
- Nieuwe werkconcepten krijgen een server-side mutableDraft-markering en bron-ID in bestaande metadata. Bestaande importversies en oudere opgeslagen versies krijgen deze markering niet automatisch.
- Titel, omschrijving, hoofdstuktitel, leerdoelen, studieduur en bestaande lestekst kunnen binnen hetzelfde werkconcept worden bijgewerkt. Bestaande hoofdstuk- en blok-ID's blijven behouden. Vragen, antwoorden, bronnen en structuur worden bij die bewerking niet herschreven; voor bewuste wijzigingen daaraan blijft de bestaande expliciete nieuwe-versieroute beschikbaar. De interface legt dit uit.
- Opslaan valideert bevoegdheid, DRAFT-status, inhoudshash, relationele projectie en revisie binnen de bestaande seriële transactie en cursuslock. Concepten met inschrijvingen, pilottoewijzingen of kennisbehouddeelname worden niet aangepast. Conflicterende saves worden geweigerd; een identieke herhaling heeft één effect.
- De oorspronkelijke importregistratie blijft intact; elke echte wijziging krijgt een auditgebeurtenis met vorige en nieuwe hash. Geen schemawijziging of migratie.
- De bevestiging **Conceptversie opgeslagen** blijft zichtbaar, met **Bekijk opgeslagen concept**. Volgende saves gebruiken het opgeslagen ID en de nieuwe revisie. Niet-opgeslagen vervolgwijzigingen worden als zodanig getoond. Kopiëren is geblokkeerd zolang er onbewaarde wijzigingen zijn.
- Index en detailpagina tonen de werkelijk opgeslagen titel, versie en status. Het concept is rechtstreeks te heropenen en bewerkbaar zonder een onbedoelde nieuwe versie.

## Gerichte controle

De geïsoleerde PostgreSQL 18-proef gebruikt de bestaande testopstelling met 105 migraties en een niet-superuser. Zij test behoud van de volledige bron, gekoppelde opleiding, titel/tekst, opslag/heropening, hetzelfde concept-ID, herhaling, gelijktijdige conflicten, verkeerde organisatie, onbevoegde rol, gesloten publicatie en nul inschrijvingen/certificaten/financiële effecten. Alle tien tests PASS. De tijdelijke testcontainer is gecontroleerd opgeruimd.

Gerichte component-/contract-/autorisatieregressies: 68 PASS, nul overgeslagen. Een nieuwe dubbelkliktest vroeg aanvankelijk opnieuw naar de knopnaam terwijl deze reeds op Bezig met opslaan stond; de test houdt nu dezelfde knopreferentie vast en bewijst één opslagaanroep. Geen applicatiebeveiliging aangepast om tests groen te maken.

TypeScript PASS. Lint PASS met nul fouten en vier bestaande waarschuwingen in ongewijzigde authenticatiecomponenten. De standaard Next.js 16.4.5/Turbopack-productiebuild PASS (npm exit 0, 75,4 seconden), met beide publieke origins, een synthetische niet-bereikbare localhostdatabase en LEARNING_RUNTIME_ENABLED=false. Geen productiecredentials of providers in de buildomgeving. De lokale logwrapper kon achteraf een Unicode-teken niet naar de Windows-console afdrukken; het complete buildlog en het afzonderlijke exitresultaat bevestigen de geslaagde build. Geen applicatiefout en geen aangepaste buildmethode.

### Lokale browseracceptatie

Op de lokale productiebuild met een eigen synthetische PostgreSQL 18-database en example.invalid-beheerder: oorspronkelijke WL-003 geopend, expliciet concept 1.1-browser voorbereid, titel en lestekst gewijzigd en opgeslagen. De exacte bevestiging en de directe link bleven zichtbaar. Heropenen toonde de nieuwe titel en tekst. Een tweede tekstwijziging werd onder hetzelfde concept-ID opgeslagen en was na herladen behouden. Het cursusoverzicht toonde titel, werkelijk versienummer en Concept — in bewerking, naast de oorspronkelijke versie.

De afsluitende databasecontrole bevestigt exact één 1.1-browser-versie met revisie 2, volledige gelijkheid van de oorspronkelijke bron en nul inschrijvingen, certificaten en aankopen. De browseropstelling herhaalde de tien PostgreSQL-tests op haar eigen database: opnieuw 10/10 PASS (geen twintig unieke tests). Testserver en de eigen gelabelde container zijn gecontroleerd gestopt en opgeruimd. De browserproef vond uitsluitend lokaal plaats; er is geen productieconcept aangemaakt.

Bewijsbestanden staan lokaal buiten Git: version-repair-regression.json, version-repair-build.json, version-repair-build.log, version-repair-lint.log en version-browser-result.json in .local-storage van de correctiewerkmap. De read-only productiecontrole staat afzonderlijk in de operationele werkmap. Persoonlijke browseracceptatie op de livewebsite blijft afhankelijk van afzonderlijk geautoriseerde deployment en promotie.

## Gewijzigde bestanden

- docs/README.md en dit dossier.
- src/app/platformbeheer/academy/cursussen/page.tsx
- src/app/platformbeheer/academy/cursussen/[versionId]/page.tsx
- src/app/platformbeheer/academy/cursussen/actions.ts
- src/app/platformbeheer/academy/cursussen/academy-course-draft-page.test.tsx
- src/components/learning/academy-bundle-editor.tsx
- src/components/learning/academy-bundle-editor.test.tsx
- src/lib/learning/academy-authoring-service.ts
- src/lib/learning/academy-bundle-authoring.ts
- src/lib/learning/academy-bundle-text-update.ts
- src/lib/learning/academy-bundle-version-policy.ts
- src/lib/learning/academy-bundle-version-policy.test.ts
- src/lib/learning/academy-course-results.ts
- src/lib/learning/academy-admin-repair.integration.test.ts

De productreview volgt PC-035/040/043/052/057/058/062: expliciete handeling, concrete foutmelding, invoerbehoud, bestaande serverautorisatie, onveranderlijke bron, idempotentie, bereikbare opslagbevestiging en bestaande formuliercomponenten. Geen extra navigatieniveau.

## Uitvoeringsgrens

Afzonderlijk Product Owner-akkoord is nodig voor een afgeschermde productiebuild/deployment van de opgeleverde correctiecommit met de bestaande bewezen binding, beide origins https://www.workmatchr.nl en ongewijzigde beheerflags. Daarna afzonderlijke promotie naar www.workmatchr.nl en persoonlijke beheeracceptatie. Geen migratie, import of aanpassing van bestaande cursusgegevens nodig. LEARNING_RUNTIME_ENABLED=false en alle commerciële gates blijven behouden. Geen productie-deployment, merge of push uitgevoerd in deze opdracht.
