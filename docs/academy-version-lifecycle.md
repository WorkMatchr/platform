# Academy — concept verwijderen en intern vaststellen

Lokale correctie op `10fd1790e4aebf626885b0c641973b0ff452c139`. Geen productiegegevens gewijzigd, geen deployment en geen migratie.

> De nieuwe Product Owner-opdracht vervangt uitsluitend de normale interne vrijgave door één zesdelige kwaliteitscontrole door een bevoegde Academy-beheerder. Zie [definitieve UX en interne kwaliteitscontrole](academy-final-ux.md). De eerdere testresultaten hieronder zijn historisch bewijs van de vorige procedure.

## Bestaande situatie en bediening

Concept maken, tekst bewerken, opslaan en heropenen bestonden. Een verwijderactie voor ongebruikte werkconcepten ontbrak. De bestaande beoordelingsstatussen DRAFT, REVIEW en APPROVED waren alleen bereikbaar via de commerciële runtimevrijgave. Die wordt niet geopend voor deze beheercorrectie.

Bevoegdheid: actieve platformbeheerder met actieve OWNER- of ADMIN-membership van de WorkMatchr-platformorganisatie. De bestaande Academy-lees- en conceptbeheerflags blijven vereist. Andere organisaties, gewone leden en geblokkeerde accounts krijgen geen schrijfrecht. Er komen geen nieuwe rollen of autorisatiemodellen bij.

Ga naar **Platformbeheer → Academy → Cursussen → de opgeslagen werkconceptversie**:

- **Concept verwijderen** toont eerst de versie, gevolgen en een afzonderlijke bevestigingsknop. Alleen ongepubliceerde werkconcepten zonder inschrijvingen, pilottoewijzingen, kennisbehouddeelname of opvolgende versies kunnen worden verwijderd. Een oorspronkelijke importversie of intern vastgestelde versie is beschermd.
- Verwijderen is een logische verwijdering: het concept verdwijnt uit het normale overzicht en wordt onbewerkbaar. Alle inhoud, bronrelaties, importregistraties en auditgegevens blijven aanwezig. Een reeds bekende detail-URL blijft voor bevoegde beheerders alleen-lezen beschikbaar. Er wordt geen fysieke rij verwijderd.
- Sla wijzigingen eerst op. Geef een onderbouwing en kies **Ter beoordeling aanbieden**. In beoordeling is de opgeslagen inhoud alleen-lezen. **Terug naar concept** maakt correctie mogelijk; daarna is een nieuwe beoordeling nodig.
- Leg voor **Vrijgeven als nieuwe versie** de zes interne kwaliteitscontroles vast: feiten, toepasselijke wettelijke informatie, begrijpelijkheid, juiste antwoorden, samenhang en bronnen. Alle zes bevestigingen en een onderbouwing zijn verplicht. De server registreert de werkelijk aangemelde bevoegde beheerder, het tijdstip en de inhoudshash. Voor deze interne vaststelling zijn geen drie afzonderlijke formele deskundigenakkoorden meer verplicht. Eerdere aftekeningen blijven ongewijzigd bewaard.
- Het cursusoverzicht markeert één **Huidige intern vastgestelde versie** per cursus. Vorige vastgestelde versies blijven ongewijzigd beschikbaar. Voor verdere wijzigingen wordt een nieuw concept gekopieerd, zonder de goedkeuringen mee te nemen.

## Integriteit en afbakening

De bestaande revisie, server-side inhoudshash, relationele bundelcontrole, seriële database-transactie en cursuslock beschermen elke overgang. Goedkeuringsbewijs, hash, registrerende beheerder en tijdstip worden in bestaande metadata én audit opgeslagen. Er is geen tweede beleids- of publicatiemodel. Gelijklopende of verouderde beslissingen kunnen geen nieuwere inhoud stilzwijgend goedkeuren. Een herhaalde verwijdering heeft één effect en één auditgebeurtenis. Onopgeslagen clientwijzigingen verbergen de versieacties.

Interne vaststelling verandert geen cursus-, toets- of vraagpublicatiestatus. De bestaande databaseversie blijft DRAFT; uitsluitend de bestaande authoring-status wordt APPROVED. De globale cursusidentiteit, historische bronnen, inschrijvingen, resultaten, certificaten en financiële historie worden niet aangepast. De volgorde van interne vaststelling wordt in bestaande metadata vastgelegd onder dezelfde cursuslock.

`LEARNING_RUNTIME_ENABLED=false` blijft leidend. Cursistentoegang, commerciële publicatie, inschrijvingen, betalingen en certificaatuitgifte blijven gesloten. Eerdere juridische en toetskundige beoordelingsdossiers blijven behouden; er worden geen fictieve deskundigenaftekeningen geregistreerd. De nieuwe interne kwaliteitscontrole vervangt volgens het Product Owner-besluit de algemene verplichting tot drie afzonderlijke akkoorden voor intern vaststellen. Zij geeft geen commerciële publicatietoestemming.

## Gerichte acceptatie

Alleen lokale, synthetische gegevens en een eigen PostgreSQL 18-testdatabase; geen echte aftekeningen of productie-ingrepen.

- PostgreSQL 18, bestaande 105 migraties, beperkte testrol: **13/13 PASS**, geen overslagen. Behoud van volledige bronbundels, inhoud en audit; autorisatie; inschrijvings- en bronkoppeling; herhaalde en gelijktijdige verwijdering; expliciete goedkeuring; stale revision; bewerken tijdens beoordeling; opvolgende interne versie; nul publicatie, inschrijvingen, certificaten, aankopen en creditmutaties na de proef. De tijdelijke testcontainer is gecontroleerd verwijderd.
- Productiebuild: **PASS**, standaard Next.js 16.4.5/Turbopack, exit 0, 246,7 seconden, inclusief TypeScript. Beide origins `https://www.workmatchr.nl`, Academy-runtime gesloten, uitsluitend synthetische onbereikbare localhostdatabase voor de build. Geen productiecredentials.
- Lint: **PASS**, nul fouten, vier bestaande waarschuwingen in ongewijzigde authenticatiecomponenten.
- Component-/contract-/autorisatie-/paginatests: **83 unieke tests PASS**, nul FAIL, nul overgeslagen. De oorspronkelijke 68 regressies blijven groen; aanvullende dekking omvat ontbrekende/afgekeurde/toekomstige aftekeningen, verwijderbevestiging en annuleren, dubbelklikken, onopgeslagen inhoud, en de echte pagina voor DRAFT/REVIEW/APPROVED/verwijderd.
- Lokale browser op de productiebuild, synthetische beheerder en eigen PostgreSQL 18: **PASS** voor verwijderen van ongebruikt `1.1-child` na expliciete bevestiging en verdwijnen uit het overzicht; bron `1.1-r07` blijft zichtbaar. `1.1-working` via toetsenbord ter beoordeling aangeboden; vrijgave uitgeschakeld bij open beoordelingen. Daarna drie uitsluitend als synthetisch gemarkeerde aftekeningen ingevoerd en expliciet bevestigd; interne vaststelling slaagt, inhoud is niet meer bewerkbaar en verwijderen wordt niet aangeboden. Het overzicht toont reeds de juiste huidige en voorgaande intern vastgestelde WL-002-testversies.
- Desktop, 200% browserzoom en 390px-emulatie gecontroleerd. De nieuwe teksten en knoppen blijven leesbaar en bereikbaar. Mobiel verschijnt de verwijderbevestiging volledig; een poging de bron `1.1-linked` met een opvolgende versie te verwijderen wordt begrijpelijk geweigerd, met behoud van gegevens. De toetsbediening voor beoordeling, datumvelden, besluiten, bevestiging en vrijgave werkt.
- De browseropstelling herhaalde dezelfde 13 PostgreSQL-tests op haar eigen database: opnieuw 13/13 PASS, geen 26 unieke tests. De afsluitende databasecontrole en opruiming zijn uitgevoerd. Na het uitschakelen van mobiele emulatie blokkeerde de browsertool verdere UI-besturing bij het afsluiten wegens onvoldoende betrouwbare URL-detectie. Geen verdere browseracties uitgevoerd; het bestaande lokale stopsignaal beëindigde de testserver en ruimde de eigen gelabelde databasecontainer op (`cleanup verified`). Dit was een beperking van de browserbesturing na de acceptatie, geen geconstateerde applicatiefout.

Bewijs staat buiten Git in `.local-storage`: `lifecycle-regression.json`, `lifecycle-ui-tests.json`, `lifecycle-page-tests.json`, `version-lifecycle-build.json`, `version-lifecycle-build.log`, `version-lifecycle-lint.log` en de gelabelde `academy-students-*`-proefmappen. Gegenereerde wijzigingen in `next-env.d.ts` zijn niet opgenomen.

De productcontrole volgt PC-035/036/040/043/052/057/058/062/063: expliciete acties, afzonderlijke verwijderbevestiging, bronbehoud, actuele serverautorisatie, invoerbehoud, geen dubbele gevolgen en de bestaande responsive componenten. De React-best-practices-controle bevestigt dat autorisatie server-side blijft en dat de client geen beslissende bevoegdheidscontrole overneemt.

## Gewijzigde bestanden

- `docs/README.md` en `docs/academy-version-lifecycle.md`.
- `src/app/platformbeheer/academy/cursussen/page.tsx` en `[versionId]/page.tsx`.
- `src/app/platformbeheer/academy/cursussen/lifecycle-actions.ts` en `academy-course-draft-page.test.tsx`.
- `src/components/learning/academy-bundle-editor.tsx` en `academy-bundle-editor.test.tsx`.
- `src/components/learning/academy-version-actions.tsx` en `academy-version-actions.test.tsx`.
- `src/lib/learning/academy-authoring-service.ts`, `academy-bundle-authoring.ts` en `academy-course-results.ts`.
- `src/lib/learning/academy-bundle-version-policy.ts` en `academy-bundle-version-policy.test.ts`.
- `src/lib/learning/academy-internal-review.ts`, `academy-internal-review.test.ts` en `academy-version-lifecycle.ts`.
- `src/lib/learning/academy-admin-repair.integration.test.ts`.

## Vrijgavegrens

Deze functies staan pas op productie na afzonderlijk geautoriseerde deployment en promotie van de correctiecommit. Er zijn geen schemawijzigingen, imports of automatische aanpassingen aan bestaande cursusversies nodig.
