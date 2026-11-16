# Academy: cursusconcepten bewerken bij gesloten leeromgeving

## Oorzaak en beperkte correctie

Basis: `06a6cb3aee4497286ea2f1ab9b646185c8a9df31`. De cursuspagina gebruikte `isLearningRuntimeEnabled()` voor `readOnly`; zowel `prepareBundleRevision` als `saveAuthoringCourse` vereiste de volledige `requireAuthor()`-vrijgave. Met de terecht gesloten studentruntime waren daarom ook alle inhoudsvelden en opslagacties gesloten. De aparte certificaatschakelaar gaf geen cursusbewerkrechten.

De bestaande volledige bundel-editor en versieopslag zijn hergebruikt. Er zijn geen schema-, cursusbron-, Marketplace- of financiële wijzigingen. De afzonderlijke lokale werkboom voorkomt vermenging met de lopende productie-uitrol en navigatiecorrectie.

## Drie afzonderlijke bevoegdheden

| Handeling | Gesloten Academy-beheer |
| --- | --- |
| Bekijken | `ACADEMY_ADMIN_READ_ENABLED=true` en actuele actieve platformbeheerder met OWNER/ADMIN-membership |
| Nieuwe conceptversie vanuit bestaande bundel voorbereiden en opslaan | Bovendien `ACADEMY_COURSE_DRAFT_ENABLED=true`; standaard uit |
| Review/publicatie, toewijzing, inschrijving, betaling, cursistentoegang, certificaatuitgifte | Blijven achter de bestaande afzonderlijke runtimevrijgave; `LEARNING_RUNTIME_ENABLED=false` blijft gehandhaafd |

Alle gates respecteren de bestaande Preview-isolatie. De server bepaalt accountstatus en platformmembership opnieuw. De conceptvrijgave opent geen nieuwe cursusimport, legacybewerking, media-upload, kortingscode of pilottoewijzing. De bestaande expliciet vrijgegeven volledige authoringroute blijft behouden.

## Gebruik en gegevensbehoud

1. Open WL-001, WL-002 of WL-003 in Platformbeheer → Academy.
2. Kies een ongebruikte conceptversienaam en **Nieuwe conceptversie voorbereiden**.
3. Wijzig bijvoorbeeld hoofdstuktitel, studieduur of leerdoel in de bestaande editor.
4. Kies **Conceptversie opslaan**. De bestaande transactie schrijft een volledige nieuwe DRAFT-versie en auditregistratie.
5. Open deze versie opnieuw. De opgeslagen waarden zijn zichtbaar. Een volgende bewerkronde start opnieuw met **Nieuwe conceptversie voorbereiden**; de suggestie telt `-edit1`, `-edit2`, enzovoort door.

Opgeslagen bundelversies blijven onveranderlijke momentopnamen, ook wanneer ze concept zijn. Dit hergebruikt de bestaande versiearchitectuur; er is geen nieuwe parallelle opslag. Bronversies, importbewijzen en eerdere concepten worden niet overschreven. Alle ongewijzigde teksten, bronnen, hoofdstukken, vragen en antwoorden blijven behouden. Nieuwe vraagversie-identiteiten zijn uitsluitend de bestaande mechaniek voor een onafhankelijke cursusversie. Er worden geen inhoudelijke antwoordsleutels of slagingsnormen aangepast.

Voorbereiden controleert nu ook de bestaande inhoudshash. Opslaan behoudt de bestaande seriële transactie, cursuslock, revisiecontrole en idempotentie. Een conflicterende herhaling overschrijft geen versie. De editor behoudt de invoer bij een fout. Bestaande rollen, auditregistratie en historische relaties blijven intact.

## Gerichte acceptatie

Uitgevoerd op uitsluitend synthetische configuratie en een eigen tijdelijke PostgreSQL 18-container met 105 ongewijzigde migraties. Geen productieverbinding of echte provider gebruikt.

- PostgreSQL: **9/9 PASS**. Alle drie r07-bronbundels geïmporteerd; per cursus nieuwe versie voorbereiden, titel/minuten/leerdoel wijzigen, opslaan, exact herlezen, volledige projectie controleren, bron vergelijken en verder bewerken als opvolger.
- OWNER en ADMIN getest; anoniem, platform-MEMBER, andere organisatie en geblokkeerd account geweigerd bij lezen/voorbereiden/opslaan.
- Herhaald identiek opslaan is idempotent; verouderde revisie en afwijkende bestaande inhoud geweigerd. Twee gelijktijdige verschillende saves leveren precies één versie en één auditgebeurtenis, zonder gedeeltelijke gegevens.
- Publicatie geweigerd; nul inschrijvingen, uitgegeven certificaten, aankopen, wallets en actieve sjabloonkoppelingen. De bestaande conceptcertificaatroute blijft getest.
- Testcontainer met eigen label gecontroleerd opgeruimd. Bestaande containers en gegevens behouden.

- Unit-, component-, pagina- en gesloten-runtime-regressies: **88/88 PASS**, 18 bestanden. Eén nieuwe paginatest had in de eerste uitvoering een ontbrekende authenticatiemock; alleen de testopstelling is gecorrigeerd.
- Afzonderlijke TypeScript-controle: **PASS**.
- `npm run lint`: **PASS**, nul fouten en vier bestaande waarschuwingen in ongewijzigde authenticatiecomponenten (200,30 seconden).
- `npm run build`: **PASS**, standaard Prisma-generatie en Next.js/Turbopack-productiebuild inclusief TypeScript en routegeneratie (213,11 seconden), uitsluitend met synthetische buildinstellingen.
- Eerste buildpoging weigerde de gedeelde dependency-junction buiten de werkmap (`Could not find the Next.js package`). De dependencies zijn daarom ongewijzigd lokaal gekopieerd; geen wijziging aan Next-configuratie, packagebestanden of applicatie voor deze omgevingsfout.

Productie- en menselijke browseracceptatie zijn niet uitgevoerd binnen deze lokale opdracht.

**Technisch lokaal GO** voor deze beperkte correctie. Overdracht naar de actuele productiekandidaat, afzonderlijke autorisatie voor deployment/configuratie en beheeracceptatie op die omgeving blijven nodig. `LEARNING_RUNTIME_ENABLED=false` moet daarbij behouden blijven. De volledige bestandswijziging is gecontroleerd; schema, cursusbundels, packagebestanden, Next-configuratie, Marketplace en financiële code zijn ongewijzigd.

## Productreview en vrijgavegrens

### Gerichte acceptatiecorrectie 16 november 2026

Op basis van `ee9f8d5f1843674a49eb58717dbd88dc3301f83e` is uitsluitend de uitleg en terugmelding in de bestaande bundel-editor verduidelijkt. De Product Owner zag de voorbereidingsknop en wijzigde de versienaam met “tester”, maar kon niet bevestigen welke actie vervolgens is uitgevoerd. Dit bewijst geen fout in de opslagservice. Een versienaam veranderen schrijft niets; de opgeslagen bron blijft bewust alleen-lezen tot de afzonderlijke voorbereidingsactie slaagt. Een spatie in de versienaam wordt door de bestaande servervalidatie geweigerd; een suffix zonder spaties kan wel geldig zijn.

De editor toont nu vóór de inhoud expliciet: voorbereiden → inhoud wijzigen → opslaan. Het versieveld legt het bestaande formaat uit. Zowel succes als een fout bij voorbereiden krijgt toetsenbordfocus boven de inhoud; de invoer blijft bij een fout behouden en de inhoud blijft vergrendeld. De voorbereidingsknop toont zijn eigen voortgang. Versiebeveiliging, opslag, rollen, flags en cursusinhoud zijn niet gewijzigd. Ook een heropende opgeslagen conceptversie blijft een onveranderlijke bron voor een volgende versie.

De gerichte componentproeven omvatten het wijzigen van alleen de versienaam, een geweigerde voorbereiding met herstelpoging, een verbindingsfout en bewerken/opslaan/heropenen voor WL-001, WL-002 en WL-003. Definitieve beheeracceptatie op Vercel blijft afzonderlijk vereist; er is geen productiecursus gewijzigd.

Bestaande Nederlandse editor, labels, knoppen en navigatie behouden. De cursusindex legt de werkelijke volgende stap uit. Alleen relevante conceptacties worden zichtbaar; publicatie en uploads verschijnen niet in gesloten conceptbeheer. Geen extra navigatielaag of fictieve gegevens.

Voor productie is afzonderlijk akkoord nodig voor integratie van deze lokale correctie en de nieuwe conceptschakelaar. Geen deployment, migratie, import of productiedatamutatie uitgevoerd. De nieuwe schakelaar is alleen in de synthetische proef aangezet.

## Gewijzigde bestanden

- `.env.example`
- `docs/README.md`
- `docs/academy-course-draft-editing.md`
- `scripts/acceptance/academy-students/run.py`
- `src/app/platformbeheer/academy/cursussen/page.tsx`
- `src/app/platformbeheer/academy/cursussen/[versionId]/page.tsx`
- `src/app/platformbeheer/academy/cursussen/academy-course-draft-page.test.tsx`
- `src/components/learning/academy-bundle-editor.tsx`
- `src/components/learning/academy-bundle-editor.test.tsx`
- `src/lib/learning/academy-authoring-service.ts`
- `src/lib/learning/academy-admin-read-policy.test.ts`
- `src/lib/learning/academy-admin-repair.integration.test.ts`
- `src/lib/learning/academy-course-draft-gate.test.ts`
- `src/lib/learning/learning-runtime-policy.ts`
- `src/lib/learning/learning-runtime-gate.test.ts`
