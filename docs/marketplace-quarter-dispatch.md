# Kwartierdispatch voor Marketplace

## Contract

De productiecron roept de onderhoudsroute via GET aan om 00, 15, 30 en 45 minuten UTC. De 300 seconden functieduur en het budget van 120 seconden voor het starten van nieuwe batches begrenzen de verwerking. De volgende geplande aanroep neemt resterende verzendklare records en verlopen leases mee. De bestaande worker controleert de actuele toelating en gebruikt dezelfde idempotentiesleutel bij een onzekere verzending. Contactonderhoud behoudt de bestaande gate en retentiecontrole.

Een unieke sleutel per UTC-kwartier in MarketplaceAuditEvent voorkomt dubbele verwerking van dezelfde tick. De bestaande outboxleases met SKIP LOCKED beveiligen overlappende workers op recordniveau. Een harde functie-time-out kan RUNNING achterlaten. De Raspberry blijft de laatste voltooide run meten.

GET /api/maintenance/marketplace/status leest in één consistente database-transactie de laatste succesvolle voltooiing en diens vier uitnodigingstellers, de recentste runstatus, nu verzendklare PENDING-uitnodigingen en afzonderlijk de verlopen PROCESSING-leases. Een nog nooit voltooide run heeft geen tijdstip of tellers. Dit endpoint accepteert uitsluitend MARKETPLACE_MONITOR_SECRET (onafhankelijk gegenereerde 32 bytes, kleine hexletters). De Pi krijgt deze uitsluitend als systemd-credential status-read. Status is privé en ongecachet. De bestaande meldingstoestand en verzendidentiteit blijven bruikbaar.

## Omschakeling na akkoord

1. Controleer project, Pro-abonnement, cronquotum, canonieke domeinroute zonder redirect, runtime INSERT/SELECT op de audit en SELECT op de outbox. Controleer de klok op de Pi. Controleer dat alle onderhouds- en leestokens verschillend zijn. De aparte Marketplace-monitorcredential geeft uitsluitend leesinzage.
2. Bereid de kandidaat met MARKETPLACE_DISPATCH_PLANNER=github voor. In deze stand verwerkt alleen de bestaande geautoriseerde POST. De nieuw geregistreerde Vercel-GET is inactief. Bij off of onbekende waarde zijn beide planners gesloten. Zet de Raspberry-bestanden klaar zonder zijn draaiende timer te vervangen.
3. Zet na akkoord de GitHub-variabele MARKETPLACE_NOTIFICATIONS_ENABLED uit. Blokkeer handmatige triggers en oude directe deploymentroutes naar Marketplace-onderhoud. Controleer wachtrij, actieve en reeds gestarte dispatchjobs, function invocations en nog lopende leases. Wacht op beëindiging. Stop bij onbekende schrijver. Houd de financiële cron en diens secret in stand.
4. Activeer de kandidaat met MARKETPLACE_DISPATCH_PLANNER=vercel. Controleer dat POST op iedere bereikbare versie is afgeschermd. Laat uitsluitend de normale productiecron starten. Registreer voor twee opeenvolgende kwartieren de succesvolle tijdstippen, tellers, verzendklare records en verlopen leases. Onderzoek retry, failed of resterende achterstand vóór sluiting.
5. Vervang op de Pi onder afzonderlijke autorisatie alleen monitor-pi.mjs en workmatchr-monitor.service. Lever status-read via een root-only bestand in /etc/workmatchr-monitor. Behoud timer, alarmstatus, Resend-credential, afzender en journald. Herlaad systemd en controleer na vijf minuten dat de Pi dezelfde tellers rapporteert. Bevestig eventuele herstelmail.
6. Bij rollback eerst Vercel-dispatch afsluiten en alle actieve invocations en leases controleren. Herstel daarna de GitHub-compatibele versie en de eerdere Pi-statusbron, vervolgens de GitHub-planner. Houd het incident open totdat een werkelijk geplande run en verwerking van eventuele achterstand zijn aangetoond.

Pro ondersteunt planning per minuut. Elke aanroep telt als functiegebruik. Een kwartierplanning levert 96 geplande aanroepen per dag op. [Vercel Cron-limieten](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)

## Lokale compute-optimalisatie — publicatie geblokkeerd

De kandidaat wijzigt alleen de Raspberry-monitor, niet de productiecron of statusroute.
De huidige vijfminutenaanroepen zijn in Vercel gemeten; de daadwerkelijk geïnstalleerde
Pi-timer en eventuele lokale overrides zijn nog niet via de operator gecontroleerd.
De meegeleverde timer start dezelfde beveiligde oneshot-service iedere minuut (UTC).
De monitor vraagt status uitsluitend eenmaal per kwartier op, vanaf minuut 02/17/32/47.
Dat is een geplande meting na de normale dispatch, geen bewezen completion-trigger:
een uitzonderlijk lange dispatch kan dan nog RUNNING zijn. Geen extra polling of inhaalrun.
Het aantal remote statusaanroepen daalt van 12 naar 4 per uur, en de vier SELECTs per
aanroep van 48 naar 16. Transactiecontrolestatements zijn niet in deze telling opgenomen.

Het private bestaande statusbestand bewaart een slotclaim vóór de HTTP-aanroep en de
laatste geldige waarneming. Een crash, herstart of HTTP-fout veroorzaakt geen extra poging
binnen hetzelfde slot. De bestaande systemd-service voorkomt gelijktijdige runs; start
geen losse kopieën van het script. Een beschadigd of toekomstig cachetijdstip geeft een
onbekende meting en vereist herstel van de lokale staat, nooit een groen resultaat.
Tussen metingen gebruiken ouderdomsalarmen geen database: waarschuwing vanaf 24 minuten,
kritiek vanaf 54 minuten zonder succesvol verwerkte run. Bekende fouten, backlog en
verlopen leases blijven zichtbaar. Een mislukte statusmeting sluit een incident niet.
De externe watchdog behoudt maximaal één succesvolle heartbeat per vijfminutenslot.

**Product Owner-besluit 30 november 2026:** de detectievertraging voor nieuwe
backlog, leaseproblemen of onbereikbaarheid is expliciet geaccepteerd. Deze worden
pas bij de volgende kwartiermeting zichtbaar (normaal maximaal circa 15 minuten,
voorheen circa 5 minuten; schedulervertraging kan dit verlengen). Dit is geen
bewijs van gelijkwaardige vijfminutendetectie. Bekende fouten en ouderdomsalarmen
blijven iedere minuut lokaal beoordeeld. De bestaande dispatch, authenticatie,
idempotentie, alarmen en financi�le verwerking blijven ongewijzigd.

### Voorwaardelijke publicatieprocedure

1. Verifieer productie-identiteit en dat uitsluitend deze monitorwijziging wordt ge�nstalleerd.
   Het bestaande bewijs van 22 monitortests, lint en build blijft geldig bij ongewijzigde code.
   De expliciet geaccepteerde detectievertraging is geen resterende publicatieblokkade.
2. Laat de bevoegde Pi-operator `systemctl cat workmatchr-monitor.service workmatchr-monitor.timer`
   en `systemctl list-timers workmatchr-monitor.timer` controleren. Bewaar units, drop-ins,
   script en private alarmstaat lokaal beveiligd; lees geen credentialwaarden uit.
3. Stop uitsluitend de monitortimer en wacht tot de oneshot klaar is. Behoud credentials,
   alarmwachtrij, incidentidentiteit en watchdogconfiguratie. Installeer daarna alleen het
   geteste script en de timer; controleer conflicterende timer-overrides vóór herladen.
4. Valideer met `systemd-analyze verify`, `systemctl daemon-reload` en start de timer.
   Geen Vercel-deployment, cron-/firewallwijziging of databasewijziging nodig.
5. Bewijs vier statusrequests per uur, lokale alarmticks en watchdogontvangst. Bij een
   afwijking: monitortimer stoppen, vorige script/timer terugzetten en herladen; behoud
   actuele incidenten en pending notificaties. Verwijder geen alarmstaat bij terugkeer.
6. Observeer na toegestane publicatie minstens drie representatieve dagen de bestaande
   Neon-start/suspendoperaties en CU-tellers. Meet monitoring met control-plane metadata,
   niet met nieuwe periodieke SQL-verzoeken. Extrapoleer met gebruikersverkeer en pieken;
   rapporteer onder 100 CU-uur alleen als die metingen dat ondersteunen.

Geen productiepublicatie of meerdaagse besparingsclaim is met deze lokale wijziging bewezen.

Lokaal bewijs: 22/22 monitortests PASS (inclusief de test die de detectiebeperking
aantoont), lint PASS met vier bestaande waarschuwingen buiten deze wijziging,
productiebuild inclusief TypeScript PASS. Alle HTTP-, provider- en alarmantwoorden
in de tests zijn synthetisch. De applicatiebron, Prisma-migraties en `vercel.json`
zijn gelijk aan productiecommit `231507cf43bcc5de99060f861f830596e11e8f41`.
