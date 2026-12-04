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
