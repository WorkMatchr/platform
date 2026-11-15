# Academy-beheer: gerichte productieacceptatiecorrectie

Basis: 6b11a59edaf0fe0044ed6eadf026f9ab3534cc12. Geen deployment of databasewijzigingen uitgevoerd.

## Oorzaak
- De compacte beheernavigatie bevatte geen Academy-hoofdstuk. De dashboardlink en alle beheerroutes waren bovendien gekoppeld aan LEARNING_RUNTIME_ENABLED, dat op productie bewust false blijft.
- De header bevatte letterlijk v0.2 en een vergelijklink naar de oude shell. Die presentatie had geen operationele beheerfunctie.

## Correctie en vrijgave
- Beide bestaande navigatievarianten bevatten Academy: cursussen/resultaten, certificaten en sjablonen. Geen nieuwe beheermodule.
- De afzonderlijke beheerschakelaar scheidt lezen van de leeromgeving.
- Canonieke variabele: `ACADEMY_ADMIN_READ_ENABLED=true`; behoud `LEARNING_RUNTIME_ENABLED=false` en alle bestaande betaalpilotblokkades.
- Bestaande actieve platformoperator vereist bij server-side gegevensgebruik; auditor/MEMBER en cursist krijgen geen beheerrecht.
- Cursusindex, versiegebonden inhoud, hoofdstukken, kennisvragen, eindtoetsen, bestaande deelnemers/resultaten en certificaatlijsten zijn leesbaar. Geen inschrijvingen of certificaten aangemaakt.
- De bestaande bundleviewer toont alle onderdelen zonder concept-, upload- of opslaanknoppen. De bestaande certificaatontwerper biedt alleen sjablooninzage en synthetische PDF/afbeeldingvoorbeelden. Publiceren, koppelen en opslaan blijven server-side via requireAuthor gesloten.
- Uitgegeven certificaatdetails/downloads blijven gesloten: de bestaande routes leggen audit-events vast en zijn niet in deze strikt alleen-lezen vrijgave opgenomen. De lijst met zoeken/paginering blijft beschikbaar.
- Geen nieuw deelnemersbeheer, nieuwe cursus of nieuwe rol toegevoegd. De getoonde cursussen komen uit de bestaande database; geen seed uitgevoerd.

## Werkelijke routes
- /platformbeheer/academy/cursussen
- /platformbeheer/academy/cursussen/[versionId] via bestaande versie links
- /platformbeheer/academy/certificaten
- /platformbeheer/academy/certificaten/sjablonen

## Publieke beperking en prijscontrole
De publieke pagina /e-learning/rie-in-de-praktijk en content blijven byte-ongewijzigd, inclusief Binnenkort beschikbaar en de gesloten koop-/inschrijfmogelijkheid.
De public-learning-prices-bron vermeldt individueel EUR149 en team EUR595 voor vijf deelnemers. EUR149 stemt overeen met het vastgelegde reguliere prijsbeleid. Voor EUR595 is in deze opdracht geen actueel afzonderlijk PO-besluit aangeleverd: commercieel te bevestigen, geen prijs aangepast. De 99%-pilotprijs EUR1,49 wordt niet publiek geactiveerd.

## Resterende acceptatie
Productiedeployment en activering van de afzonderlijke leesvariabele vereisen PO-autorisatie. Daarna met de bestaande beheerder de drie databasecursussen WL-001/002/003 en hun versie-inhoud, toetsnavigatie en certificaatvoorbeelden controleren. Betaalde pilot en studentruntime niet vrijgeven.

## Lokale verificatie
- npm run lint PASS: 0 fouten, 4 bestaande waarschuwingen in ongewijzigde authenticatiecomponenten.
- 39 gerichte leesmodus-, autorisatie-, media-, runtimeblokkade- en cursusviewertests PASS.
- 19 bestaande regressies voor de geraakte beheernavigatie PASS.
- Productiebuild PASS (exit 0): compilatie, TypeScript en 177 statische pagina's. Alleen synthetische, onbereikbare database-URL gebruikt; geen productieverbinding.
- Buildwaarschuwingen: bestaande dynamic filesystem tracing (3 waarschuwingen) en ontbrekend lokaal BETTER_AUTH_SECRET. Geen live loginacceptatie uit deze build afleiden.
- De eerdere buildblokkade door een dependency-junction is opgelost met een zelfstandige npm ci op de ongewijzigde lockfile.
- 105 migraties en publieke cursus- en prijsbestanden ongewijzigd; geen productiegegevens gelezen of gewijzigd voor deze correctie.
- Visuele productieacceptatie met de echte beheerder volgt pas na afzonderlijk geautoriseerde deployment. Geen volledige nieuwe websiteacceptatie geclaimd.

## Gewijzigde bestanden
- `.env.example`
- `docs/README.md`
- `docs/academy-admin-read-acceptance.md`
- `src/app/learning-media/[key]/route.ts`
- `src/app/learning-media/academy-admin-read.test.ts`
- `src/app/platformbeheer/academy/certificaten/page.tsx`
- `src/app/platformbeheer/academy/certificaten/sjablonen/page.tsx`
- `src/app/platformbeheer/academy/certificaten/sjablonen/preview/route.ts`
- `src/app/platformbeheer/academy/cursussen/[versionId]/page.tsx`
- `src/app/platformbeheer/academy/cursussen/page.tsx`
- `src/app/platformbeheer/academy/layout.tsx`
- `src/app/platformbeheer/page.tsx`
- `src/components/learning/academy-bundle-editor.test.tsx`
- `src/components/learning/academy-bundle-editor.tsx`
- `src/components/learning/academy-certificate-list.tsx`
- `src/components/learning/academy-course-editor.tsx`
- `src/components/learning/certificate-designer.tsx`
- `src/components/platform-admin/platform-admin-navigation-menu.test.tsx`
- `src/components/platform-admin/platform-admin-shell-v02.test.tsx`
- `src/components/platform-admin/platform-admin-shell-v02.tsx`
- `src/components/platform-admin/platform-admin-shell.tsx`
- `src/lib/learning/academy-admin-read-policy.test.ts`
- `src/lib/learning/academy-authoring-service.ts`
- `src/lib/learning/academy-certificate-admin-service.ts`
- `src/lib/learning/academy-course-results.test.ts`
- `src/lib/learning/academy-course-results.ts`
- `src/lib/learning/certificate-design-authorization.test.ts`
- `src/lib/learning/certificate-design-service.ts`
- `src/lib/learning/learning-runtime-gate.test.ts`
- `src/lib/learning/learning-runtime-policy.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.test.ts`
- `src/lib/platform-admin/platform-admin-navigation-v02.ts`
- `src/lib/platform-admin/platform-admin-navigation.test.ts`
- `src/lib/platform-admin/platform-admin-navigation.ts`
