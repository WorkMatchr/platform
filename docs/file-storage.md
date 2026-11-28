# Bestandsopslag WorkMatchr

## Organisatielogo’s

Logo-upload is optioneel en standaard uit. Alleen de serverinstelling
`ORGANIZATION_LOGO_UPLOAD_ENABLED=true` activeert het bestaande uploadformulier en de uploadservice.
Bij ontbrekende of andere waarden verschijnt geen uploadveld; rechtstreekse uploadaanroepen worden
na autorisatie geweigerd vóór beeldverwerking, opslag of gegevenswijziging. Organisaties zonder logo
krijgen een bedrijfsicoon. Bestaande logo's, leesroutes en de geautoriseerde verwijderactie blijven behouden.
Profielvoltooiing en matching vereisen geen logo. Activering vereist afzonderlijk bewezen veilige opslagbinding.

Versie 1 accepteert PNG, JPEG en WebP tot 2 MB. SVG is uitgesloten wegens actieve inhoud en sanitizationrisico. Sharp decodeert de werkelijke inhoud, controleert MIME, formaat en dimensies, verwijdert metadata en codeert opnieuw naar WebP met maximaal 1024 × 1024 pixels en behoud van beeldverhouding.

## Lokale ontwikkeling

`OrganizationLogoStorage` abstraheert `save`, `delete`, `read` en de publieke URL. De lokale adapter gebruikt willekeurige UUID-v4-sleutels onder `.local-storage/organization-logos`. Git negeert `.local-storage`. `/media/organization-logos/[storageKey]` accepteert alleen geldige storage keys, geeft uitsluitend WebP terug en voorkomt directory traversal en absolute-padlekken. De server laadt Sharp pas wanneer daadwerkelijk een logo wordt verwerkt. De Vercel-build houdt Sharp extern en neemt de bijbehorende Linux-libvips-runtime expliciet op in de organisatiefuncties; gewone organisatieroutes laden daardoor geen native beeldverwerking.

## Productie

Lokale schijf is niet geschikt voor Vercel-productie. De lokale correctie ondersteunt Vercel Private Blob met de bestaande SDK en kortlevende OIDC-authenticatie. Zonder expliciete binding weigert productie opslag veilig. Lokale ontwikkellogo’s hoeven niet te worden gemigreerd.

### Knowledge-bronbestanden

Knowledge Source Upload v1 gebruikt een afzonderlijke `KnowledgeSourceUploadStorage`-adapter omdat bron-PDF's private, immutable artifacts zijn. De productieadapter gebruikt Vercel Private Blob met OIDC; tests gebruiken uitsluitend een in-memory adapter. Het originele document blijft private en wordt alleen server-side gelezen na platformbeheer-autorisatie.

Knowledge Upload UX v2 gebruikt voor batches van één tot tien PDF's een kortlevende, request-scoped OIDC-presign per deterministische checksumkey. De browser schrijft ieder document rechtstreeks naar de private Blob-store; de applicatieruntime buffert daardoor geen volledige batch. De limieten zijn 10 MB per document en 50 MB per batch. Analyse draait met maximaal twee documenten tegelijk. Een checksum die al in de batch of store voorkomt maakt nooit een tweede Blob-object.

Object keys zijn deterministisch en checksumgebonden: `knowledge-source-uploads/v1/sha256/<prefix>/<sha256>.pdf`. De adapter gebruikt `access: private`, schakelt overschrijven en willekeurige suffixen uit en verifieert bij iedere read opnieuw contenttype, grootte en SHA-256. Een identieke herupload hergebruikt hetzelfde object; afwijkende bytes onder dezelfde identiteit falen gesloten. In PostgreSQL staat uitsluitend de interne locator en de immutable bronmetadata, nooit een publieke of private Blob-URL.

De Vercel serverbundle houdt `pdfjs-dist` en de noodzakelijke native `@napi-rs/canvas`-runtime extern en neemt die runtime expliciet mee voor de uploadroute. Daardoor gebruikt Preview dezelfde bestaande deterministische PDF-extractor als lokale en database-ingests.

Preview en Production moeten ieder een eigen private Blob-store hebben. De runtime vereist `KNOWLEDGE_UPLOAD_BLOB_STORE_ID`, `KNOWLEDGE_UPLOAD_BLOB_ENVIRONMENT` en een door Vercel verstrekt `VERCEL_OIDC_TOKEN`; een omgevingsmismatch of ontbrekende configuratie schakelt uploaden fail-closed uit. De stores worden alleen aan hun eigen Vercel-environment gekoppeld. Er is in v1 bewust geen deletefunctie: bronartifacts blijven immutable en retentie/verwijdering vereist een afzonderlijk besluit.

## Private providerbewijzen

Module 6A.2 modelleert alleen versioned private metadata, SHA-256 en een afzonderlijk immutable scanbesluit. Bestandsbytes, publieke URLs en lokale paden worden niet in PostgreSQL opgeslagen en de bestaande logo-opslag wordt niet hergebruikt.

De productieadapter voor providerbewijs is bewust nog niet geactiveerd. Voor productie zijn minimaal nodig: private object storage binnen vastgestelde datalocatie, staged upload, MIME/signaturevalidatie, limieten, malwarecontrole, quarantine, korte geautoriseerde reads, encryptie, toegangslogging, retention delete, legal hold, orphan cleanup en hersteltests. Tot die configuratie bestaat, is alleen metadataregistratie vanuit een vertrouwde toekomstige opslagketen toegestaan en faalt inhoudelijk gebruik zonder `CLEAN` scanbesluit gesloten.

### Bedrijfsprofiel V2: expliciete logo-opslagbinding

De serveradapter vereist `ORGANIZATION_LOGO_STORAGE=vercel-private-blob`,
`ORGANIZATION_LOGO_BLOB_STORE_ID` en `ORGANIZATION_LOGO_BLOB_ENVIRONMENT` (`preview` of `production`).
De omgeving moet exact overeenkomen met `VERCEL_ENV`. Geen impliciete overname van de Knowledge-store;
hergebruik van een bestaande private store vereist vooraf bevestigde project-/omgevingsrechten via OIDC.
Alle logo-objecten gebruiken uitsluitend `organization-logos/v1/<uuid>.webp`. Geen publieke schrijfrechten,
geen uploadtoken voor browsers, geen wijziging aan bestaande Knowledge-objecten. De bestaande logomediaroute
blijft bewust publiek leesbaar; organisatielogo's zijn publieke profielmedia. Writes lopen uitsluitend via
bestaande server-side membership- en organisatiestatuscontrole en Sharp-validatie.

Preview gebruikt een afzonderlijke testbinding. Een geschikte store is in deze lokale opdracht niet extern
geverifieerd of aangemaakt. Vóór staging: bevestig een bestaande private teststore en OIDC-rechten voor put/get/del,
configureer uitsluitend de drie bovenstaande variabelen na akkoord en voer een synthetische opslagproef uit.
Is zo'n voorziening niet beschikbaar, dan is afzonderlijke toestemming vereist voordat deze wordt aangemaakt.
Productie krijgt pas na afzonderlijk besluit een eigen gecontroleerde binding. Geen lokale-schijf-fallback op Vercel.
