# Kortingscodebeheer — historische vindplaats en begrensd hersteladvies

Datum: 20 november 2026. Vervolgbranch: `codex/discount-management-recovery`, basis `2c676874cfff302d81ca57818e01f0cde925af50`. De bestaande Platformbeheer V2-branch en releasecommit zijn niet gewijzigd. Dit dossier corrigeert de te beperkte historische conclusie in `platformbeheer-v2-release.md`; het voegt geen betaal- of kortingsmodel toe.

## Conclusie en bevestiging Product Owner

De Product Owner heeft het scherm **Academy → Prijzen & kortingen → Nieuwe korting (actiecode/account/organisatie)** herkend. Dit is werkelijk ontwikkeld in `codex/academy-pricing-promotions-v1`, implementatiecommit `f646cc8650aab3938d85987aa44a0d5cd708c8de`, gevolgd door documentatiecommit `821571df27e9c06eb13780f4eb1f956995ecd9db`.

De bron staat nog in `C:/Users/feens/.codex/worktrees/academy-pricing-promotions-v1/WorkMatchr`. Branchreflog, commitobject, bewaarde bronbestanden en verificatiedossier zijn aangetroffen. De servicebron is ook rechtstreeks uit het commitobject gelezen en komt regelinhoudelijk overeen met de bewaarde werkboom. Sommige refs in de gedeelde historische Git-opslag zijn beschadigd; daarom zijn concrete commitobjecten en bestanden gebruikt en is geen algemene claim gedaan dat alle ooit aanwezige objecten onderzocht konden worden.

De eerdere uitspraak dat algemeen beheer niet was gevonden gold voor de live/integratiebasis, maar was als historische conclusie onvolledig. De functie is niet door de nieuwe navigatie verwijderd: de prijzenroute en persistente prototype-services ontbreken al in livecommit `c5a5e21b73b14453211ba2b1362fe7e4e8c110a6`. De Academy- en Prisma-bestanden zijn tussen die livebasis en Platformbeheer V2 ongewijzigd. Het prototype is nooit in deze releaseketen opgenomen.

De concrete prijzenroute is ook in vijftien andere bewaarde worktrees gevonden, waaronder `academy-final-go-readiness-v1`, `academy-certificate-integration`, `lms-20-platform-release` en `wp21-integrated-release`. De services bestaan in drie inhoudsvarianten; alle gebruiken dezelfde aanvullende promotietabellen en `assertAcademyPricingEnvironment`. De nagelezen latere varianten behouden de expliciete productie/Vercel-weigering. Het WP21-dossier noemt prijzen/kortingen onder Academy en niet-klikbare rubrieken bij een gesloten LMS-gate. Ook daar is geen productiegeschikte drop-in voor de huidige kortingsinzage aangetroffen.

Het prototype is **geen uitsluitend gemockt scherm**: het oude dossier rapporteert 13/13 echte PostgreSQL 17.11-servicetests op een geïsoleerde tijdelijke Neon-branch. De browseracceptatie van dát dossier was expliciet BLOCKED/NOT TESTED. De huidige bevestiging van de Product Owner identificeert het scherm, maar levert geen ontbrekende historische browserlogs, exacte testsessiedatum of bewijs van een productieboeking op.

## Concrete historische vindplaatsen

| Onderdeel | Bron in historische worktree |
| --- | --- |
| Scherm, aanmaken, zoeken, bestaande regeling aanpassen | `src/app/platformbeheer/academy/prijzen/page.tsx`, route `/platformbeheer/academy/prijzen` |
| Formulier met CODE/ACCOUNT/ORGANIZATION, percentage, scope, geldigheid, maxima en actiefkeuze | `src/components/learning/academy-pricing-admin-forms.tsx` |
| Sessiegebonden serveracties | `src/app/platformbeheer/academy/prijzen/actions.ts`, `savePromotionAction` |
| Persistente aanmaak/wijziging, revisiecontrole en audit | `src/lib/learning/academy-pricing-service.ts`, `saveAcademyPromotion` |
| Berekening en scopebeleid | `academy-pricing-policy.ts`, `academy-pricing-store.ts` |
| Historisch databasebewijs | `src/lib/learning/academy-pricing-runtime.test.ts`, `docs/academy-pricing-promotions-verification.md` |
| Historische migratie | `prisma/migrations/20261029100000_add_academy_pricing_promotions/migration.sql` |

Afzonderlijke bestaande functie: commit `8d462ed12cac9f748ec5f0dba09056e41f1b084c` bevat **Persoonlijke kortingscode voorbereiden** op een beheerde cursusversie, met `CourseDiscountForm` en `personal-discount.ts`. `scripts/acceptance/academy-students/administration.mjs` bedient het formulier en controleert in PostgreSQL een geblokkeerde code met 25%, één gebruik en nul aankopen. Het bijbehorende dossier is `docs/release-v3/app-final/academy-management-01.md`. Deze functie is behouden, maar is niet het nu door de Product Owner herkende algemene scherm.

## Waarom niet uitsluitend een menulink herstellen?

1. De oude prijzenroute gebruikt `LearningAcademyPriceVersion`, `LearningAcademyPromotion`, `LearningAcademyPromotionUse` en uitbreidingen van `LearningAcademyOrder`. Die staan niet in de actuele 105-migratiebasis. Het is niet dezelfde opslag als `DiscountCode`/`DiscountRedemption`.
2. `assertAcademyPricingEnvironment()` staat alleen het geïsoleerde Academy-testdoel toe en weigert Vercel/productie. Deze veiligheidsgrens mag niet voor een navigatiereparatie worden verwijderd.
3. Het prototype kiest één voordeligste regeling en hangt samen met persoonlijke/organisatiebestellingen, vijf-deelnemerspakketten, prijsversies en alumni. Het overnemen ervan wijzigt Academy-betaalverwerking en prijsbeleid, die deze opdracht expliciet beschermt.
4. De huidige persoonlijke cursuscode is achter `isLearningRuntimeEnabled()` en `requireAuthor()` geplaatst; WL-001/002/003 zijn op die route uitgesloten. Bij de bewust gesloten runtime is het formulier daarom niet zichtbaar. Geen rol- of tenantfout aangetoond.
5. Een dode link naar `/platformbeheer/academy/prijzen` of een schijnknop zou de situatie verslechteren. De nieuwe financiële leesroute is terecht niet als werkend mutatiebeheer voorgesteld.

## Functiematrix

Classificatie: A bestaand/werkend binnen aangegeven context; B bestaande functie niet bereikbaar in actuele release; C gedeeltelijke productie-implementatie; D uitsluitend ontwerp/mock; E niet aangetroffen als ontwikkeling binnen onderzochte bronnen. A op een prototype is geen productie-GO.

| Functie | Huidige release | Teruggevonden implementatie / oordeel |
| --- | --- | --- |
| Algemene kortingscode aanmaken | C: `createDiscountCode` + model, geen algemeen beheerformulier | B: prototype heeft echt formulier/serveractie/service; productie-integratie ontbreekt |
| Bestaande instellingen wijzigen | Geen algemene updatefunctie voor `DiscountCode` gevonden | B: `saveAcademyPromotion`, expectedRevision, onveranderlijke identiteit en gebruiksgrenzen |
| Activeren/deactiveren | C: `setDiscountCodeStatus`, geen bedieningsroute | B: prototype active-keuze; wijziging auditgelogd |
| Percentage | A: creditberekening en gebonden pilot | B: prototype 0–100% voor CODE/ACCOUNT/ORGANIZATION |
| Vast bedrag / bonuscredits | C: bestaand creditmodel/service; geen algemene UI | Geen vaste-bedrag/bonusvariant in het herkende Academy-promotieformulier; niet toevoegen als zogenaamd herstel |
| Geldigheid en gebruikslimieten | A in bestaande credit/pilotverwerking | B: prototype tijdvak, totaal/per-accountlimiet en gebruiksteller |
| Toepassingsgebied | A: creditpakketten en persoonlijke Academy-versie | B: prototype cursus-, account-, organisatie- en hoeveelheidselectie |
| Creditkorting toepassen | A: `financial-purchase-service.ts`, `financial-contract.ts` | Niet vervangen door Academy-prototype |
| Academy-pilotcodes | A in geautoriseerde synthetische pilotcontext; commercieel gesloten | B bewust gesloten in productie; niet openen binnen herstel |
| Gebruik/aankopen bekijken | A lokaal: `/platformbeheer/financien/kortingen` | Prototype heeft RESERVED/COMMITTED-tellers in eigen tabel; andere administratie |
| Beheeraudit | A: bestaande FinancialEvent/MarketplaceAuditEvent voor beperkte services | Prototype AdminActionLog vóór/na, met serialiseerbare transacties en revisiecontrole |
| Pro-abonnementcoupon | E binnen gecontroleerde implementaties | Niet bouwen of suggereren |

De prototypeformuliertests gebruiken mocks (D voor dat afzonderlijke testbewijs). Dat maakt de bijbehorende werkelijk aanwezige SQL-services en historische databaseproeven niet tot mocks.

## Beveiliging en financiële bescherming

- Huidige codeaanmaak en statusservice eisen een actieve platformbeheerder via `requireMarketplacePlatformAdmin`; de nieuwe inzage gebruikt een sessiegebonden actor. Organisatiebeheerders krijgen daarmee geen platformrecht.
- Prototype-serveracties gebruiken `requirePlatformOperator`, services opnieuw de platformgrens, een pricing-lock en serialiseerbare transacties. Organisatiecontext wordt bij prijsvoorbeelden gecontroleerd.
- Prototypeaanmaak gebruikt actor+creationKey+fingerprint; gewijzigde replay wordt geweigerd. Wijzigingen eisen de actuele revisie en respecteren bestaand gebruik. Audit wordt toegevoegd, bestaande ordersnapshots worden niet herschreven.
- Huidige creditaankoop bewaakt ACTIVE, tijdvak, scope en gebruikslimieten; een aankoop-idempotencyKey en aparte kortingsreservering voorkomen opnieuw toepassen bij dezelfde checkout. Dit is bestaand gedrag, niet opnieuw geïmplementeerd.
- Aandachtspunt vóór een nieuwe algemene status-UI: de huidige `setDiscountCodeStatus` gebruikt een audit-idempotencyKey per oud/nieuw-statuspaar. Herhaling van dezelfde overgang na meerdere statuswissels moet expliciet worden getest; het prototype heeft hiervoor een andere revisiegestuurde aanpak. Geen productiegeschiktheid van een nog niet bestaand algemeen formulier geclaimd.
- Geen productiequeries, codes, boekingen, prijzen, cronjobs, providers of gegevens gewijzigd in deze opdracht. Alle 105 migraties behouden.

## Begrensd voorstel — afzonderlijk besluit nodig

De bestaande implementatie bewaren en hergebruiken, maar niet blind cherry-picken: de oorspronkelijke commit bevat ook eerdere Commerce-afhankelijkheden.

1. De Product Owner heeft het **Academy-actiecode/account/organisatiebeheer** geïdentificeerd. Algemeen creditcodebeheer is dus geen vervangende oplossing voor deze vraag.
2. Bestaande `createDiscountCode`/statusservices blijven behouden voor credits. Een nieuw formulier daaromheen zou ontbrekende UI-integratie zijn, niet het teruggevonden Academy-scherm. Geen Academy- of Pro-prijzen wijzigen om dit verschil te maskeren.
3. Voor het herkende Academy-beheer: hergebruik van formulier, validaties en revisie-/auditmechanisme is mogelijk, maar vereist afzonderlijk akkoord voor lokale integratie van de bestaande prototype-opslag en aansluiting op de actuele Academy-betaalketen. Daarbij blijven de huidige prijzen en 105 bestaande migraties onveranderd; noodzakelijke aanvullende schema-integratie en checkoutaansluiting moeten expliciet binnen de vervolgscope worden toegestaan. Geen blinde cherry-pick, nieuwe prijsmodellen of verwijderen van de productiegate. Dit rapport geeft daarvoor nog geen technische GO.
4. Alleen na dat scopebesluit een klein lokaal herstel uitvoeren en aanmaak, wijzigen, uitschakelen, limieten, gelijktijdigheid, account-/tenantgrenzen, audit en ongewijzigde historische snapshots op geïsoleerde PostgreSQL en in desktop/mobiele browser bewijzen.

Er is geen veilig herstel dat uitsluitend een navigatiekoppeling toevoegt en tegelijk alle huidige financiële grenzen bewaart. Daarom geen mutatieknoppen of oude productiemigratie toegevoegd. Dit is een begrensd hergebruikvoorstel, geen toestemmingvraag voor een nieuw kortingsmodel.

## Nieuwe verificatie in deze opdracht

- Actuele ongewijzigde integratiebasis: 198/198 tests PASS, 31 bestanden, inclusief kortinginzage, autorisatie, financiële berekening, Pro- en Academy-prijsregressies.
- Historisch prototype: 59/60 tests PASS, drie bestanden. FAIL: `behoudt gewijzigde prijs bij fout en verplaatst focus naar tekstuele foutmelding`; de foutmelding verschijnt, maar document.activeElement was body in plaats van alert. Niet groen gemarkeerd of stilzwijgend aangepast. Dit is een prototype-formuliercontrole, geen nieuwe regressie van Platformbeheer V2.
- Lint huidige basis: PASS, nul fouten, vier bestaande authenticatiewaarschuwingen.
- TypeScript huidige basis: PASS (`npm run typecheck`).
- Productiebuild: `npm run build -- --webpack` PASS, Next.js 16.4.5, 221,99 seconden, 179 pagina's, publieke origins en uitsluitend synthetische onbereikbare localhost-database. Geen dependency- of configuratiebestand gewijzigd. De gewone Turbopack-build faalde tweemaal bij het starten van de PostCSS-worker (ook buiten de beperkte processandbox); die buildmethode is in deze ronde dus FAIL. Er is geen ongefundeerde claim dat de workerfout is opgelost. Het gegenereerde next-env.d.ts is exact teruggezet; de bestaande releasewerkboom bleef schoon.
- Browsernacontrole huidige leesroute: 6/6 PASS op de nieuwe webpack-productiebuild, met tijdelijke PostgreSQL 18 en alle 105 migraties. Anonieme toegang, bevoegde lege toestand, echte synthetische voorwaarden/gebruik/aankooplink, mobiel/toetsenbord/filter, auditorweigering in HTML én React-serverrespons en ongewijzigde rijhashes van DiscountCode, DiscountRedemption, FinancialPurchase, FinancialEvent en CreditTransaction. Desktop- en mobiele screenshots bekeken; geen horizontale overflow. Containercleanup geverifieerd.
- Browserbewijs: `C:/Users/feens/AppData/Local/Temp/wm-academy-admin-integration/.local-storage/academy-students-c880117cd4a949d7a4995566e4dc37b1`, met `discounts-results.json`, `discounts-desktop.png`, `discounts-mobile.png` en uitvoerlog. Dit bewijst de huidige inzage; niet het ontbrekende prototypebeheer.
- Historische 13 PostgreSQL-tests worden uitsluitend als bestaand bewijs geciteerd, niet als nieuw uitgevoerd. De oude tijdelijke Neon-testbranch is niet opnieuw gebruikt.

Bewijs nieuwe runs: `.local-storage/discount-recovery-evidence` in de d2d-worktree. Alleen dit document en de documentatie-index behoren tot de vervolgcommit; geen applicatie- of financiële codewijzigingen.

### Grenzen van de acceptatie

| Gevraagde proef | Bewijs en beperking |
| --- | --- |
| Aanmaken, wijzigen en deactiveren in herkend scherm | Bron en historische PostgreSQL-proef aanwezig; niet opnieuw end-to-end uitgevoerd op huidige release, want route/model ontbreken. BLOCKED voor integratieacceptatie. |
| Ongeldige invoer, geldigheid, bedrag en scope | Nieuwe prototype-policy/service-unittests en huidige financiële regressies uitgevoerd. Dit is geen bewijs van een geïntegreerde productiebeheeractie. |
| Limieten, gelijktijdige aanmaak en herhaalde checkout | Historische 13/13 databaseproeven omvatten quota, replay, revisie, deactivering en snapshots. Niet als nieuw databasebewijs opgevoerd. |
| Onbevoegd beheer | Actuele autorisatietests PASS; prototype autorisatie- en productiedoelweigeringen eveneens in de nieuwe unitset. |
| Bestaande codes en gekoppelde aankopen bekijken | Huidige leesroute getest; mag na de afzonderlijke V2-vrijgave worden gebruikt. Geen schrijfknoppen gefingeerd. |
| Financiële historie en desktop/mobiel | Bestaande geïsoleerde browser-/databaseproef opnieuw uitgevoerd; uitkomst hieronder. Nieuwe browseracceptatie van prototype-aanmaak blijft BLOCKED. |

### Vrijgavebesluit

**Historische verklaring: afgerond en door de Product Owner herkend. Productieherstel van het algemene promotiebeheer: NO-GO binnen de huidige afbakening.** De concrete blokkade is de niet-geïntegreerde prototype-opslag/bestelketen, niet een onbekende menuknop of ontbrekend beheerdersrecht. De afzonderlijke Platformbeheer V2-kandidaat blijft intact. Alleen documentatie is gereed voor integratie; dit is geen applicatieherstelcommit. Geen deployment geautoriseerd of uitgevoerd.
