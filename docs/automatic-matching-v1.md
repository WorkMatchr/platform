# Automatische matching V1 — lokale werkversie

Product Owner-besluit: publicatie mag met expliciete dienstkeuze en toestemming de latere matching autoriseren. Dit vervangt voor deze nieuwe flow de afzonderlijke startactie uit ADR-015. Historische opdrachten krijgen geen toestemming of backfill.

De werkversie gebruikt een onveranderlijk AUTOMATIC_MATCHING_AUTHORIZED-auditrecord in de publicatietransactie. Een beperkte worker controleert actuele opdrachtgeverrechten, opdrachtversie en scope. Vrije teksten blijven beoordelingsplichtig. De bestaande beoordelingsqueue en beslisregistratie blijven leidend. Het matchingresultaat benoemt het systeemproces en de autorisatiereferentie. Er zijn geen nieuwe externe provider-aanroepen of migraties toegevoegd.

## Scopebewijs en hervatten

De geldige scope bevat expliciet de deskundigheidscodes uit de gecontroleerde publicatie en de harde eisen. Dezelfde helper controleert selectie, uitnodiging, deelname, offerte en gunning. Een actuele capability onder een andere dienst is alleen bruikbaar als zijn specialisme expliciet onder deze scope valt; hij verleent geen algemene dienstverleningstoestemming. Geldigheid, zakelijke toelating en kwalificatieblokkades blijven vereist.

De bestaande kwartierdispatch verwerkt maximaal vijf intents per batch. Wachtende en mislukte intents krijgen een afzonderlijk pogingrecord; oudste nog niet beoordeelde pogingen gaan voor, zodat één geblokkeerde opdracht andere niet blokkeert. Matching herleest binnen zijn transactie autorisatie, versie, scope en actuele rechten. De bestaande unieke matching- en uitnodigingssleutels en financiële transacties blijven leidend. Het proces verstuurt zelf geen mail en schrijft geen credits af; notificaties lopen via de bestaande outbox.

Lokale verificatie: 171 gerichte tests PASS; TypeScript en lint PASS (vier bestaande waarschuwingen), productiebuild PASS. Bestaande PostgreSQL-concurrencyproef PASS voor acceptatie, deelname, reservering, offerte, gunning, tenantisolatie en ingetrokken membership. De aanvullende ketentest `npm run test:db:automatic-matching` gebruikt een expliciete lokale PostgreSQL-URL, een tijdelijke database, beperkte runtime-rechten en synthetische gegevens. Hij doorloopt Better Auth-registratie en verificatie, publicatie met toestemming, automatische matching, gesimuleerde mail, acceptatie, offerte, gunning en ledger. Ook dienst/specialismen-ontdubbeling, ongeschiktheid, scopebeoordeling/-afwijzing, expliciete intrekking en hervatten na een geïnjecteerde transactiefout worden gecontroleerd. De database en testrollen worden in finally verwijderd.

Publicatie vereist afzonderlijke releaseacceptatie van deze commit op de actuele productiebron, controle van de bestaande geauthenticeerde kwartierdispatch en de herstelroute. De nieuwe intent wordt pas bij de volgende bestaande dispatch verwerkt; er is geen extra cronjob. Intrekking is beschikbaar via de server-side service en voorkomt verdere automatische matching; zij trekt reeds verzonden uitnodigingen niet stilzwijgend terug. Geen historische toestemming afleiden; geen productiebackfill en geen automatische herpublicatie van bestaande opdrachten. Geen migratie nodig.

Geen bestaande HVK-registraties wijzigen. EMERGENCY_RESPONSE is BHV/ontruiming en is geen generieke vervanging voor SAFETY_ADVICE.

De ketentest vond en verholp twee concrete fouten: toestemming en voltooiingsaudit deelden één unieke sleutel (P2002); de uitvoeringssleutel heeft nu suffix `:run`. De mailworker eiste ten onrechte de oude lifecycle QUALIFIED; de actuele zakelijke toelating en scopecontrole blijven vereist. Fouten krijgen een veilige fase/foutcode in de pogingregistratie.


## Vereenvoudigde opdrachtselectie (lokale correctie 4 december 2026)
Nieuwe publicaties leggen expliciete toestemming v2 vast zonder dienstkeuze door de opdrachtgever. De server leidt een begrensde set mogelijke diensten af uit de canonieke deskundigheden en de opdrachtomschrijving. Dit is alleen routering, nooit goedkeuring. Alle afgeleide diensten moeten afzonderlijk een geldig actueel scopebewijs hebben voordat één matchingrun start. De gezamenlijke digest wordt bij uitnodiging, deelname, offerte en gunning opnieuw gecontroleerd. Harde deskundigheidseisen, regio/sector, organisatie-ontdubbeling en de bestaande offertelimiet blijven behouden.

De selectiepagina toont een begrijpelijke status en voor oudere open opdrachten een expliciete toestemmingsactie. De actie verifieert actuele opdrachtgeverrechten, tenant, versie, reactietermijn en publicatiestatus, onder een opdrachtlock. Dubbele bevestiging maakt geen tweede toestemming. Ingetrokken toestemming wordt niet stilzwijgend opnieuw geactiveerd. Historische publicaties en HVK-koppelingen blijven ongewijzigd.

Gerichte productie-inspectie (read-only): er waren nul PUBLISHED-rijen in ProviderCapabilityRequirementConfig, niet uitsluitend een ontbrekende Incidentonderzoek-regel. De runtime vereist een geldige gepubliceerde, actuele configuratie plus de juiste SERVICE-v2/kwalificatiereferenties. In de onderzochte bron staan schrijfroutes hiervoor alleen in synthetische fixtures/verificatiescripts, niet in een bevoegd beheerscherm met publicatiegoedkeuring. Deze scripts mogen niet als productieherstel worden gebruikt. Ontbrekende configuratie verschijnt in de interne beoordelingsqueue, zonder goedkeuringsknop; eerst is een afzonderlijk bevoegde configuratiepublicatieprocedure nodig. Deze lokale correctie publiceert of wijzigt geen configuratie en kan deze operationele blokkade niet opheffen.


Lokale gerichte acceptatie: 153 unieke tests PASS (scope, routes, worker, formulier, selectiepagina, drie-offertelimiet en bestaande relevante credit/offertecontroles). De geïsoleerde PostgreSQL-proef is PASS tot offerte/gunning en één credittransactie, ook voor de gezamenlijke Safety Advice-/Incident Investigation-scope. Ontbrekende configuratie, onbevoegde beoordeling, tenantoverschrijding, dubbele toestemming en dubbele uitvoering worden geweigerd of idempotent afgehandeld. Automatische selectie is begrensd op drie organisaties; ook een interventie blijft binnen de vastgelegde runlimiet. Bestaande slot- en prijsgegevens worden niet herschreven.

Gewijzigde bestanden voor deze lokale correctie:
- `src/app/opdrachten/[assignmentId]/selectie/page.tsx` en `page.test.tsx`
- `src/app/beheer/marktplaats/page.tsx`
- `src/app/marktplaats/actions.ts`
- `src/components/requests/simple-advice-form.tsx`
- `src/lib/requests/simple-advice-contract.ts`
- `src/lib/marketplace/assignment-scope.ts`, `assignment-scope-service.ts`, `assignment-scope-workflow.ts`
- `src/lib/marketplace/automatic-matching.ts`, `automatic-matching.test.ts`, `automatic-matching-client.ts`
- `src/lib/marketplace/matching-routes.ts`, `matching-service.ts`, `assignment-selection.test.ts`
- `scripts/test-automatic-matching-chain.ts`
- `docs/automatic-matching-v1.md`

Eindcontrole lokale correctie: TypeScript PASS via de productiebuild; lint PASS (nul fouten, vier bestaande waarschuwingen); productiebuild PASS in 385,6 seconden, met synthetische localhostconfiguratie en zonder externe providers. Geen productiegegevens gewijzigd en geen deployment uitgevoerd.
