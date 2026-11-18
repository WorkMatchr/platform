# Academy — definitieve UX en interne kwaliteitscontrole

Lokale correctie op productiebron `87721e3f3c8d8e250af9d2c4058724d295f2ac16`, branch `codex/academy-final-ux`. Geen productiehandelingen, cursusimports, publicatie of daadwerkelijke documentuitgifte.

## Bediening en besluit

**Platformbeheer → Academy → Cursussen → versie** toont afzonderlijk de versiestatus, publicatiestatus, beschikbaarheid, huidige interne versie, aanbod voor nieuwe deelnemers en bestaande inschrijvingen. De beschikbaarheid komt uit de bestaande runtime-, publicatie-, pilot- en toegangsregels; een interne vaststelling opent geen cursus. Met `LEARNING_RUNTIME_ENABLED=false` blijven aanbod en deelname gesloten.

Maak vanuit een bestaande bron eerst een nieuwe conceptversie. Kies Kennisvragen, Eindtoetsvragen of Kennisbehoudvragen. Links staan hoofdstuk en volledige vraagteksten; rechts vraag, vraagtype, compacte antwoorden, juiste antwoorden, feedback en **Vraag opslaan**. Radioknoppen gelden voor één antwoord, selectievakjes voor meerdere antwoorden. Toevoegen/verwijderen blijft beperkt tot drie tot vijf opties. Leerdoelen, thema’s, BTA, moeilijkheid, bronnen en technische identifiers staan onder uitklapvelden. Opslaan valideert de volledige bundel. De gekoppelde vraagtekst in het lesblok wordt mee bijgewerkt; tegenstrijdige teksten worden server-side geweigerd.

De Product Owner vervangt de algemene verplichting tot drie afzonderlijke deskundigenakkoorden voor **interne vaststelling** door één bevoegde Academy-beheerder met zes bevestigingen:

1. Feitelijke juistheid.
2. Juiste en actuele wettelijke informatie waar relevant.
3. Begrijpelijke lesinhoud.
4. Juiste antwoorden en feedback.
5. Samenhang tussen lesstof, leerdoelen en toetsen.
6. Correcte bronverwijzingen.

Na opslaan: onderbouwing invullen → **Ter beoordeling aanbieden** → zes controles bevestigen → **Vrijgeven als nieuwe versie**. De server vereist alle zes bevestigingen, actuele bevoegdheid, status, revisie en inhoudshash. De werkelijk aangemelde beheerder en serverdatum worden vastgelegd in de bestaande metadata en audit. Zowel bundelbeheer als de bestaande algemene cursusbeheeractie gebruiken dezelfde controle. Geen fictieve juridische of toetskundige aftekening; oude beoordelingen blijven bewaard. Intern vastgestelde inhoud blijft onveranderlijk. Correcties vereisen een nieuw concept. Commerciële publicatie blijft een afzonderlijk, gesloten proces.

## Gegevensbehoud en documenten

Vraagbewerking geldt uitsluitend voor het eigen ongebruikte werkconcept. Vraagidentiteiten, versie-/hoofdstukkoppelingen en toetsnormen blijven vast. Bij inschrijvingen, resultaten, gedeelde vraagkoppelingen of kennisbehoudtoewijzingen weigert de server wijzigingen. De bestaande cursuslock en seriële transactie beschermen gelijktijdige/verouderde acties; vraag, opties, toetsprojectie, lesblok en audit worden gezamenlijk verwerkt.

Nieuwe documentuitgifte is voorbereid onder template-identiteit `ACADEMY-PARTICIPATION-1`, met een vastgelegde ontwerpsnapshot. UI, nieuwe downloadnamen, nieuwe e-mails en publieke uitleg gebruiken **Bewijs van deelname**. Deelname/afronding en een behaalde kenniscontrole worden onderscheiden; het document verleent geen wettelijke bevoegdheid, accreditatie of beroepskwalificatie. PDF en PNG gebruiken de bestaande generator.

Bestaande certificaatrecords, snapshots, PDF-weergave, bestandsnamen en verificatieroutes behouden hun historische betekenis. Ze worden herkenbaar als historisch certificaat getoond. Een oud actief maatwerkontwerp zonder de nieuwe documenttitel wordt niet stilzwijgend voor toekomstige uitgifte gebruikt: daarvoor is expliciete ontwerpbeoordeling nodig. De huidige uitgifte blijft hoe dan ook gesloten. Er is geen omzetting van historische documenten.

Alle drie bronbundels, leerdoelen, vragen, antwoordsleutels en cursusinhoud zijn ongewijzigd in Git. Alleen synthetische kopieën zijn bewerkt tijdens acceptatie. Geen dependency-, schema- of migratiewijziging; de bestaande **105 migraties** blijven intact. Marketplace, financiën, contactverwerking en BHV zijn niet gewijzigd.

## Acceptatie

- Academy-, component-, autorisatie-, pagina- en API-regressies: **350/350 PASS**, 55 testbestanden, 0 FAIL en 0 overgeslagen. Inclusief navigatie tussen de tien hoofdstukken van elk van de drie bundels, bron-/sleutelconsistentie, stale revision, onvolledige/ongeoorloofde kwaliteitscontrole, PDF/PNG, historische documenten en nieuwe uitgiftepresentatie.
- PostgreSQL 18: **14/14 PASS**, 0 FAIL en 0 overgeslagen; alle 105 migraties toegepast op een eigen tijdelijke database. Drie complete bronbundels en 150 eindtoetsvragen behouden, andere organisaties/rollen/geblokkeerde accounts geweigerd, bewerken/opslaan/heropenen, dubbele en gelijktijdige acties, bronbescherming, gebonden cursistgegevens, audit en interne vaststelling zonder publicatie gecontroleerd.
- Lint: **PASS**, 0 fouten, 4 bestaande waarschuwingen in ongewijzigde authenticatiecomponenten.
- Browseracceptatie op de lokale productiebuild: **7/7 PASS**, 0 FAIL en 0 overgeslagen. Beheerlogin, drie cursussen, concept maken, tien hoofdstukken, kennis-/eindtoetsvragen bewerken, single/multi-antwoorden wijzigen, optie toevoegen/verwijderen, opslaan/heropenen, uitklapvelden via toetsenbord, interne kwaliteitscontrole, echte PDF/PNG-preview, anonieme HTTP-/browsertoegang en bron-/financieel behoud. Desktop 1366px, tablet 768px, mobiel 390px en 200%-reflow (683 CSS-pixels met pixeldichtheid 2, geëmuleerd; geen native browserzoommeting). Geen horizontale overflow; screenshots visueel beoordeeld. De synthetische sessie bleef uitsluitend in geheugen.
- De anonieme HTTP-respons is een Next.js-stream met status 200 en een loginredirect, **zonder beschermde cursusinhoud**. De browser volgt deze naar `/inloggen`. Een HTTP-status op zichzelf is daarom niet als autorisatiebewijs gebruikt.
- Definitieve productiebuild: **PASS**, standaard Next.js 16.4.5/Turbopack, exit 0, 51,6 seconden, inclusief TypeScript. Beide origins `https://www.workmatchr.nl`; `LEARNING_RUNTIME_ENABLED=false`. Geen SecurityFatalError. De afzonderlijke lokale browserbuild op dezelfde applicatiecode slaagde eveneens.

Alle database-/browserproeven gebruiken een eigen tijdelijke PostgreSQL 18-database, synthetische beheerders en lokale origins. Geen productiecredentials of externe providerverzoeken. De runner controleert zijn containerlabel en verwijdert uitsluitend zijn eigen testcontainer. Herhaalde proeven zijn geen extra unieke tests. Eerdere browserharnessfouten betroffen veldselectoren en de aanname van een klassieke HTTP-redirect; de uiteindelijke proef test de toegankelijke veldnamen én de daadwerkelijke Next.js-stream/browserredirect. Een aanvankelijk lege 200%-opname is vervangen door een eigen context voor de reflowproef en visueel opnieuw gecontroleerd. Hiervoor is geen applicatiebeveiliging aangepast. De opgeleverde screenshots zijn de visueel gecontroleerde opnamen uit de voorafgaande proeven op identieke applicatiecode; de laatste 200%-opname was opnieuw leeg door de screenshotvastlegging. De eerdere leesbare 200%-opname blijft het visuele bewijs naast de geslaagde reflow-asserties.

Reproductie: de gerichte Vitest-selectie omvat `src/lib/learning`, `src/components/learning`, `src/app/platformbeheer/academy` en `src/app/api/learning`, met `**/*.integration.test.ts` uitgesloten en uitsluitend synthetische build-/authconfiguratie. PostgreSQL en browser: `python scripts/acceptance/academy-students/run.py --final-ux`, met een lokaal gebouwde applicatie op `http://127.0.0.1:3097`, de beschikbare Edge-installatie en Playwright-runtime. De afsluitende productiebuild gebruikt beide publieke origins en een synthetische onbereikbare localhostdatabase.

## Vrijgavevoorstel

Na technische PASS: afzonderlijke toestemming voor één afgeschermde deployment van de nieuwe correctiecommit met `--prod --skip-domain`, bestaande bewezen Production-configuratie en beide publieke origins `https://www.workmatchr.nl`. Behoud Academy-beheerflags en `LEARNING_RUNTIME_ENABLED=false`; geen migraties, imports, cursistentoegang of uitgifte. Controleer deployment-SHA, READY, afscherming, read-only runtime en ongewijzigde productiealias. Promotie naar `www.workmatchr.nl` vergt daarna een afzonderlijk besluit. Deze lokale opdracht voert geen van die productiehandelingen uit.

## Gewijzigde bestanden

- `docs/README.md`
- `docs/academy-final-ux.md`
- `docs/academy-version-lifecycle.md`
- `scripts/acceptance/academy-students/final-ux.mjs`
- `scripts/acceptance/academy-students/run.py`
- `src/app/api/learning/certificates/[certificateId]/pdf/route.ts`
- `src/app/certificaat/[code]/page.tsx`
- `src/app/e-learning/page.tsx`
- `src/app/e-learning/rie-in-de-praktijk/page.tsx`
- `src/app/e-learnings/[courseSlug]/eindtoets/resultaat/[attemptId]/page.tsx`
- `src/app/e-learnings/certificaat/gegevens/page.tsx`
- `src/app/e-learnings/mijn/page.tsx`
- `src/app/platformbeheer/academy/certificaten/[certificateId]/page.tsx`
- `src/app/platformbeheer/academy/certificaten/page.tsx`
- `src/app/platformbeheer/academy/certificaten/sjablonen/preview/route.ts`
- `src/app/platformbeheer/academy/cursussen/[versionId]/page.tsx`
- `src/app/platformbeheer/academy/cursussen/academy-course-draft-page.test.tsx`
- `src/app/platformbeheer/academy/cursussen/actions.ts`
- `src/app/platformbeheer/academy/cursussen/lifecycle-actions.ts`
- `src/app/platformbeheer/academy/cursussen/page.tsx`
- `src/components/learning/academy-bundle-editor.test.tsx`
- `src/components/learning/academy-bundle-editor.tsx`
- `src/components/learning/academy-bundle-readability.test.tsx`
- `src/components/learning/academy-certificate-list.tsx`
- `src/components/learning/academy-course-editor.tsx`
- `src/components/learning/academy-course-review.tsx`
- `src/components/learning/academy-question-editor.test.tsx`
- `src/components/learning/academy-question-editor.tsx`
- `src/components/learning/academy-version-actions.test.tsx`
- `src/components/learning/academy-version-actions.tsx`
- `src/components/learning/academy-version-status.tsx`
- `src/components/learning/certificate-designer.tsx`
- `src/lib/learning/academy-admin-repair.integration.test.ts`
- `src/lib/learning/academy-authoring-service.ts`
- `src/lib/learning/academy-bundle-text-update.ts`
- `src/lib/learning/academy-bundle-version-policy.ts`
- `src/lib/learning/academy-certificate-admin-model.ts`
- `src/lib/learning/academy-certificate-admin-service.ts`
- `src/lib/learning/academy-content-standard.ts`
- `src/lib/learning/academy-course-results.test.ts`
- `src/lib/learning/academy-course-results.ts`
- `src/lib/learning/academy-internal-review.test.ts`
- `src/lib/learning/academy-internal-review.ts`
- `src/lib/learning/certificate-design-contract.ts`
- `src/lib/learning/certificate-design-pdf.ts`
- `src/lib/learning/learning-certificate-email-worker.ts`
- `src/lib/learning/learning-certificate-pdf.ts`
- `src/lib/learning/learning-certificate-service.test.ts`
- `src/lib/learning/learning-certificate-service.ts`
- `src/lib/learning/participation-document.test.ts`
- `src/lib/learning/participation-document.ts`
- `src/lib/learning/participation-issue.test.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.ts`
- `src/lib/platform-admin/platform-admin-navigation.ts`

## Bewijsbestanden

Het lokale bewijs is verzameld in `.local-storage/academy-final-ux-evidence` van de werkmap `d2d-public-recovery/WorkMatchr`: 350-test-JSON, PostgreSQL-log, 7 browserresultaten, geredigeerde HTTP-uitkomst, desktop/mobile/tablet/200%-opnamen, interne vaststelling en synthetische PDF/PNG. `evidence-note.txt` vermeldt de herkomst van de visueel gecontroleerde opnamen. Geen screenshots, sessies of lokale omgevingswaarden zijn onderdeel van de broncommit.
