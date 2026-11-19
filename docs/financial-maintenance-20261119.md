# Financieel onderhoud — gerichte herstelbesluitkaart, 19 november 2026

## Bewezen oorzaak

Live: c5a5e21b73b14453211ba2b1362fe7e4e8c110a6 / dpl_9MTDgBvZuivQ4hm3tCC8PhCQEYQv.
Vercel Cron hoort `/api/maintenance/finance` dagelijks om 03:00 UTC te starten (nu 04:00 Nederland; zomertijd 05:00).

| Datum | Cron-HTTP | Applicatieregistratie |
| --- | --- | --- |
| 15 november | 200 | SCHEDULER, SUCCEEDED, 03:00:37.094–03:00:40.783 UTC; alle categorieën 0 |
| 16 november | 403 | Geen run gestart/geregistreerd |
| 17 november | 403 | Geen run gestart/geregistreerd |
| 18 november | 403 | Geen run gestart/geregistreerd |
| 19 november | 403 | Geen run gestart/geregistreerd |

De vier weigeringen zijn van `vercel-cron/1.0` en noemen exact firewallregel `rule_workmatchr_cutover_a_WxOQSR` (WORKMATCHR-CUTOVER-A). Actieve firewallversie 17 bevat een onvoorwaardelijke path-deny op de financiële onderhoudsroute. De fout ontstaat vóór applicatie-autorisatie en runregistratie. Er is dus geen nieuwe FAILED-run te tonen. De laatst geregistreerde PARTIAL_FAILURE van 28 september 03:16 UTC is historische informatie, geen actuele mislukkingsdatum.

Tweede afwijking: de projectplanner staat nog op dpl_59ZDiDDHbi9ix8TUPQKCgxmAx9am en host platform-9o1xgkk57-workmatchrs-projects.vercel.app. De livealias wijst inmiddels naar dpl_9MTDgBvZuivQ4hm3tCC8PhCQEYQv. Ook de Marketplace-definitie staat in ditzelfde plannerobject. Een aliaswijziging is dus niet voldoende bewijs dat de scheduler is overgezet. De huidige financecode en cronexpressie zijn niet verdwenen. Geen bewijs voor foutieve opslag van werkelijk geslaagde runs: de requests worden vooraf geblokkeerd.

## Financiële gevolgen op controletijdstip

Read-only productietransactie, 19 november 19:58:48 UTC, juiste bekende productiebranch/database; transaction_read_only=on.

| Uitvoerbare categorie | Aantal |
| --- | ---: |
| PENDING refunds (ook ruimer dan workerselectie) | 0 |
| Te finaliseren Pro-opzeggingen | 0 |
| Toekomstig geplande Pro-opzeggingen | 0 |
| PAST_DUE langer dan één maand, zonder geplande opzegging | 0 |
| Due Jortt PENDING/RETRY_REQUIRED | 0 |

De drie FAILED Jortt-records zijn exact de drie expliciet uitgefaseerde testfacturen, foutcode LEGACY_TEST_DATA, laatst bijgewerkt 6 september. Zij zijn terecht uitgesloten van operationele fouttellers. Niet opnieuw aanbieden. Geen RUNNING-run in de database. Geen financiële achterstand aangetroffen in de door deze taak bediende categorieën; dit is geen algemene providerreconciliatie of garantie over gebeurtenissen na het controletijdstip.

## Minimale lokale statuscorrectie

De bestaande waarschuwing wordt al na drie uur rood terwijl de cron dagelijks draait. Dat is een afzonderlijke fout; de huidige vierdaagse waarschuwing is desondanks terecht. Alleen de lokale drempel wordt 24 uur interval + bestaande drie uur marge = 27 uur sinds de laatste succesvolle afronding. De scheduler, autorisatie, verwerkingsselecties, financiële mutaties en schema's blijven gelijk. Geen succesvolle run blijft direct waarschuwen. Laatste mislukking blijft als historische informatie zichtbaar.

De statuscorrectie is voorbereid vanaf de livecode op `codex/finance-maintenance-cadence`, los van de afgeronde navigatierelease. Productie toont de oude drempel totdat deze lokale correctie afzonderlijk is vrijgegeven en uitgerold.

## Productieherstel — nog niet geautoriseerd of uitgevoerd

1. Leg projectplanner en firewall vast. Bind de financiële cron aan de gecontroleerde actuele productie-runtime met geldige databasebinding en bestaande CRON_SECRET-autorisatie. Houd `0 3 * * *` aan. Start geen tweede planner. Stop als de gekozen Vercel-handeling ook Marketplace, andere aliases of operationele instellingen verplaatst: daarvoor is eerst expliciete uitbreiding van het uitvoeringsbesluit nodig. Een volledige `vercel promote` is niet hetzelfde als uitsluitend de financiële taak ombinden.
2. Pas alleen de financiële firewallconditie aan zodat GET voor de exact vastgestelde finance-cronhost bij de bestaande constante-tijd CRON_SECRET-controle kan komen. Behoud de blokkade voor POST, overige hosts en database-diagnostiek. Geen publiek bypasssecret, geen user-agent als authenticatie. De algemene hostregel moet de nieuwe cronhost eveneens toestaan voor uitsluitend deze route/methode. Hef de blokkade niet op voor de oude runtime.
3. Voor uitvoering opnieuw read-only de vier queues en eventuele RUNNING-lease controleren. Afzonderlijk akkoord is vereist voor één gecontroleerde onderhoudsrun én hervatting van dagelijkse verwerking. Het runnerpad kan bij aanwezige taken refunds, Pro-statusovergangen, Jortt-verzoeken en, indien ingeschakeld, pilotretentie uitvoeren. Geen historische dagen blind viermaal opnieuw afspelen. Bij nieuwe taken eerst de concrete gevolgen voorleggen.
4. Acceptatie: één bedoelde cronaanroep krijgt 200, precies één SUCCEEDED-run met categorietotalen, geen dubbele effecten, juiste actuele runtime, geen wijziging aan Marketplace. Daarna de volgende geplande dagrun afzonderlijk aantonen. Pas dan dagelijks operationeel PASS; nu nog geblokkeerd.

De bewezen fout vereist geen databasewijziging of nieuwe financiële code. De exacte Vercel-bindingsmutatie is nog niet uitgevoerd; de openbare project-update-API biedt geen los finance-cronveld. Een projectbrede promotie mag niet stilzwijgend worden ingezet als vervanging voor finance-only herstel.

## Bewijs en controles

Private lokale bewijsmap: `.local-storage/financial-maintenance-20261119/` in de d2d-worktree. `live-metadata.json`, `cron-http.json`, `database-readonly.json`, `regression.json`, `tests.json`, `lint.json`, `build.json`. Geen credentials, klantnamen of financiële referenties geëxporteerd.

Gerichte regressie: 30/30 tests in vijf suites: dashboard (9), onderhoudsrunner (4), route (5), authenticatie (3), historisch Jortt-retirement (9). Lint: PASS, nul fouten en vier bestaande waarschuwingen. Volledige productiebuild: PASS, Next.js 16.4.5, inclusief TypeScript, 99,85 seconden. Alleen synthetische configuratie, onbereikbare localhost-database en gesloten Academy-runtime gebruikt.

Besluit: oorzaak en gevolgen bewezen; lokale statuscorrectie getest en gereed voor afzonderlijke releasegoedkeuring. Productieonderhoud nog NO-GO totdat het afzonderlijk geautoriseerde planner/firewallherstel en de eerste succesvolle uitvoering zijn bewezen. Geen productieconfiguratie gewijzigd, geen onderhoud gestart, geen financiële gegevens gewijzigd.
