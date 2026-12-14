// Contenuti strutturati di tutte le viste di UnderTheSun.
// Per far crescere la documentazione col progetto basta aggiornare questo file e ricompilare i .d2 con ./compila.sh.
window.UTS_DATA = {
  navOrder: [
    { id: 'generale', label: 'Vista generale' },
    { id: 'database', label: 'Database' },
    { id: 'backend', label: 'Backend' },
    { id: 'flusso_llm', label: 'Flusso LLM' },
    { id: 'frontend', label: 'Frontend' },
    { id: 'dati', label: 'Pipeline dati' },
    { id: 'devops', label: 'CI & DevOps' },
    { id: 'sprint1', label: 'Sprint 1' },
    { id: 'storico', label: 'Storico GitHub' }
  ],

  calendario: [
    { date: 'ven 6 nov', title: '1 · Kickoff', desc: 'Creazione del repo su brief Buby Green; due team: WSA e data analyst', stato: 'fatto' },
    { date: '6 → 23 nov', title: '2 · Sprint 0 · Fondamenta', desc: 'Bozza docs 6 nov · piano v0.1 13 nov · DB in Docker 16 nov · campione dati 19 nov · backend, mappa e Pages 23 nov', stato: 'fatto' },
    { date: 'lun 23 nov', title: '3 · SAL 1 · schema e API congelati', desc: 'Schema e contratto API congelati; #6, #8, #9 su main (presentazione rimandata)', stato: 'fatto' },
    { date: '23 nov → 4 dic', title: '4 · Sprint 1', desc: '11 Issue, 10 chiuse · unite CI, login, verbali, area socio (#32, #36, #37), dataset 2 anni (#34), DB relazionale (#24), segnalazioni LLM (#35, #38, #41), lista impianti (#30), pagine del socio (#31) e frontend in Compose (#46, chiude #20) · aperta solo #19', stato: 'sprint1', link: 'sprint1' },
    { date: 'ven 27 nov', title: '5 · Mini SAL col cliente', desc: 'Svolto; unica richiesta del cliente: segnalazioni solo dentro il portale, niente email', stato: 'fatto' },
    { date: 'ven 4 dic', title: '6 · Tappa interna', desc: 'Dataset 2 anni, classificazione testi e prototipo Sprint 1 su main (il SAL col cliente passa a gennaio 2027)', stato: 'fatto' },
    { date: '4 → 14 dic', title: '7 · Sprint 2', desc: 'Tutte le pagine, simulatore, operatore e admin: PR #44, #45, #47, #48, #49, #50 unite (batch delle previsioni nello Sprint 3)', stato: 'fatto' },
    { date: '15 dic → inizio gennaio', title: '8 · Sprint 3', desc: 'Si chiudono le storie indispensabili e utili: batch delle previsioni (US-11), verbali con sintesi LLM (US-14), US-15, storico bollette (US-16)', stato: 'sprint2' },
    { date: 'gennaio 2027', title: '9 · SAL col cliente', desc: 'Prototipo con le 5 storie complete (a gennaio 2027)', stato: 'sprint2' },
    { date: 'gennaio 2027', title: '10 · Sprint 4 e presentazione finale', desc: 'Solo rifinitura e demo; presentazione nell\'ultima lezione', stato: 'sprint2' }
  ],

  views: {
    generale: {
      title: 'UnderTheSun — Architettura della piattaforma',
      subtitle: 'Portale della <strong>Comunità Energetica Rinnovabile Buby Green</strong> · team <strong>PlusUltra</strong> · stato al <strong>14 dicembre 2026</strong>. Clicca qualunque blocco nel diagramma qui sotto per aprirne i dettagli con zoom-in.',
      badges: [
        { cls: 'fatto', text: '37 PR unite su main · il 14 dic #44 e #45 (endpoint e pagine Sprint 2), #50 (regola CO2), #51 (mappa) e #52 (guida di avvio)' },
        { cls: 'sprint1', text: 'Sprint 1 · 11 Issue, 10 chiuse · aperta solo #19 (dati)' },
        { cls: 'sprint2', text: 'Sprint 3 · 15 dic → inizio gennaio · SAL e presentazione a gennaio 2027' }
      ],
      diagrams: [
        {
          id: 'generale',
          caption: 'Vista semplificata · architettura e collegamenti principali',
          hint: 'Clicca un blocco per esplorarlo'
        }
      ],
      showCalendar: true,
      choicesTitle: 'Le 6 scelte che reggono l\'architettura (e perché)',
      choices: [
        {
          title: '1 · Il database è il punto d\'incontro',
          body: 'Frontend e pipeline Python <strong>non si parlano mai</strong>: si incontrano nelle tabelle del database (27 dopo la PR #24). Lo schema SQL e <code>docs/api.md</code>, congelati al SAL 1, sono il contratto tra WSA e team dati.',
          why: 'Due gruppi con competenze diverse lavorano in parallelo senza aspettarsi; se una parte cambia, la CI (job integrazione) se ne accorge subito.'
        },
        {
          title: '2 · Niente calcoli pesanti al clic',
          body: 'Previsioni, anomalie e ripartizione dell\'incentivo le calcolano <strong>batch Python offline</strong> e le salvano nel DB. Al volo si fanno solo il simulatore e la classificazione di una nuova segnalazione.',
          why: 'Pagine veloci, Python resta separato da Node, e i modelli si possono rifare senza toccare il backend.'
        },
        {
          title: '3 · Tempo sempre in UTC',
          body: 'Colonne <code>timestamptz</code>, contenitori con <code>TZ=UTC</code>, API in ISO 8601 con la <code>Z</code>. Solo il browser converte in ora italiana (<code>Europe/Rome</code>).',
          why: 'Col cambio dell\'ora legale un giorno può avere 23 o 25 ore: in UTC le serie orarie non hanno buchi né doppioni.'
        },
        {
          title: '4 · Permessi decisi dal server',
          body: 'Il token JWT porta solo <code>ruolo</code> e <code>socio_id</code>. Nell\'area socio il backend usa <strong>sempre</strong> il <code>socio_id</code> del token, mai un id mandato dal browser. L\'operatore vede i consumi solo aggregati.',
          why: 'Il frontend si può manomettere, il server no; e il GDPR chiede minimizzazione dei dati.'
        },
        {
          title: '5 · L\'LLM aiuta ma non blocca',
          body: 'La chiave dell\'LLM vive solo nel <code>.env</code> del backend. La segnalazione si salva e il socio riceve subito il <code>201</code>; la classificazione arriva dopo, in sottofondo (PR #38, su main dal 7 dic). Se il servizio gratuito è lento o finisce la quota, la riga resta da classificare e la recupera <code>npm run classifica</code>.',
          why: 'Una segnalazione persa è peggio di una non classificata. Le colonne <code>*_llm</code> restano immutate per misurare l\'accuratezza (US-12).'
        },
        {
          title: '6 · Riproducibile su ogni PC',
          body: 'Docker Compose (Docker Desktop su Windows, Podman su Fedora), dati generati da script con <strong>seed fisso 42</strong>. Nel repo vanno solo script e campione di giugno, mai i 2 anni completi.',
          why: 'Chiunque del team rigenera gli stessi file e lo stesso database con due comandi, e il repo resta leggero.'
        }
      ]
    },

    database: {
      title: 'Database · PostgreSQL 17 + dbmate',
      subtitle: '<strong>Unito su main</strong> (PR #6 di <strong>Luca (@lufo-336)</strong>, approvata da <strong>Mirko (@mirkodivincenzo)</strong> e provata da <strong>Stefano (@stefanospadaccini-888)</strong> su Docker Desktop/Windows 11 e da <strong>Luca (@lufo-336)</strong> su Podman/Fedora). Schema <strong>congelato al SAL 1</strong> con <strong>14 tabelle</strong>, a cui la PR #24 di <strong>Giuseppe (@ASTROBLAST25)</strong> (unita il 27 nov) aggiunge <strong>9 tabelle di riferimento</strong> (comuni, tipi, categorie, urgenze, stati), <strong>4 tabelle nuove</strong> (<code>segnalazione_anomalia</code>, <code>storico_segnalazione</code>, <code>tecnico</code>, <code>intervento</code>) e 4 trigger: <strong>27 tabelle</strong> in tutto. Le 14 tabelle principali: anagrafiche (<code>socio</code>, <code>utente</code>, <code>impianto</code>, <code>parametro</code>, <code>verbale</code>), serie e bollette (<code>produzione_oraria</code>, <code>meteo_orario</code>, <code>consumo_orario</code>, <code>bolletta</code>), derivate (<code>previsione_produzione</code>, <code>previsione_consumo</code>, <code>ripartizione_mensile</code>, <code>anomalia</code>) e <code>segnalazione</code>.',
      badges: [
        { cls: 'fatto', text: 'PR #6 unita su main · dbmate:2.38.1' },
        { cls: 'fatto', text: '27 tabelle · 3 migrazioni · TZ=UTC · 13 CSV' },
        { cls: 'fatto', text: 'PR #24 unita (27 nov): riferimenti, storico, trigger, indici' },
        { cls: 'fatto', text: 'Dataset 2 anni caricato in locale: 4,2 M righe orarie in ~3 min' }
      ],
      links: [
        { label: 'PR #6 su GitHub ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/6' },
        { label: 'PR #24 (design relazionale) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/24', secondary: true },
        { label: 'Issue #18 (dataset 2 anni) ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/18', secondary: true }
      ],
      diagrams: [
        { id: 'database_avvio', caption: 'Avvio in Docker Compose · healthcheck e depends_on' },
        { id: 'database', caption: 'Modello relazionale · le 14 tabelle principali (le 13 della PR #24 sono descritte sopra)', hint: 'Usa "Espandi" per leggere tutte le colonne a schermo intero' }
      ],
      fatto: {
        title: 'Già fatto in quest\'area',
        items: [
          { date: '9 → 13 nov', who: 'Luca (@lufo-336)', what: 'Correzioni al modello dati (previsioni, stato anomalie, correzioni operatore) nei documenti di progetto', ref: 'PR #2', href: 'https://github.com/lufo-336/under-the-sun/pull/2', stato: 'fatto' },
          { date: '16 nov', who: 'Luca (@lufo-336)', what: 'Database PostgreSQL 17 in Compose con <code>dbmate:2.38.1</code>, 14 tabelle e caricamento atomico di 13 CSV (commit <code>542728c</code>)', ref: 'PR #6', href: 'https://github.com/lufo-336/under-the-sun/pull/6', stato: 'fatto' },
          { date: '17 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Approvazione della PR #6', ref: 'PR #6', href: 'https://github.com/lufo-336/under-the-sun/pull/6', stato: 'fatto' },
          { date: '22 nov', who: 'Luca (@lufo-336)', what: 'Schema SQL allineato al data dictionary v1 del team dati (commit <code>5f1ec52</code>)', ref: 'PR #6', href: 'https://github.com/lufo-336/under-the-sun/pull/6', stato: 'fatto' },
          { date: '23 nov', who: 'Stefano (@stefanospadaccini-888) · Luca (@lufo-336)', what: 'Prova del commit finale con i 13 CSV della PR #8: avvio, migrazioni e seed su Docker Desktop/Windows 11 (Stefano) e su Podman/Fedora (Luca)', ref: 'PR #6', href: 'https://github.com/lufo-336/under-the-sun/pull/6', stato: 'fatto' },
          { date: '23 nov', who: 'Luca (@lufo-336)', what: 'Merge su <code>main</code> (<code>31dfa21</code>); schema iniziale congelato al SAL 1', ref: 'PR #6', href: 'https://github.com/lufo-336/under-the-sun/pull/6', stato: 'fatto' },
          { date: '23 → 27 nov', who: 'Giuseppe (@ASTROBLAST25)', what: 'Seconda migrazione relazionale: 9 tabelle di riferimento, <code>segnalazione_anomalia</code>, <code>storico_segnalazione</code>, <code>tecnico</code>, <code>intervento</code>, 4 trigger e indici, con prove SQL/Python. Provata su PostgreSQL 17 (migrazione, rollback, seed, test backend), approvata da Luca (@lufo-336) e unita il 27 nov (<code>bcfbc99</code>)', ref: 'PR #24', href: 'https://github.com/lufo-336/under-the-sun/pull/24', stato: 'fatto' },
          { date: '30 nov', who: 'Luca (@lufo-336)', what: 'Dataset completo di 2 anni caricato in un Postgres locale con <code>CARTELLA_CSV=output</code>: 240 soci e 4,2 milioni di righe orarie in circa 3 minuti', ref: 'Issue #18', href: 'https://github.com/lufo-336/under-the-sun/issues/18', stato: 'fatto' },
          { date: '30 nov → 3 dic', who: 'Luca (@lufo-336)', what: 'Terza migrazione: lo storico delle segnalazioni non registra la prima classificazione automatica dell\'LLM (<code>20261130090000_storico_ignora_classificazione.sql</code>)', ref: 'PR #35', href: 'https://github.com/lufo-336/under-the-sun/pull/35', stato: 'fatto' }
        ]
      },
      choices: [
        {
          title: 'Vincoli nel database, non solo nel codice',
          body: '<code>CHECK</code> su ruoli, categorie, urgenze, canali, stati, <code>score</code> tra 0 e 1, <code>kwp &gt; 0</code>, <code>inclinazione_gradi</code> 0–90, <code>azimut_gradi</code> −180..180, <code>mese</code> sempre il giorno 1; chiavi esterne ovunque.',
          why: 'I dati arrivano da due strade (CSV di Python e API di Node): un solo guardiano nel DB ferma gli errori di entrambe.'
        },
        {
          title: 'Migrazioni versionate con dbmate',
          body: 'Un file SQL con <code>-- migrate:up</code> e <code>-- migrate:down</code>; il servizio <code>migrate</code> (<code>dbmate:2.38.1</code>) applica solo i file nuovi.',
          why: 'È SQL puro (lo legge anche il team dati), gira uguale in locale e in CI e non lega lo schema a un ORM di Node.'
        },
        {
          title: 'Caricamento atomico con HEADER match',
          body: '<code>\\copy ... WITH (FORMAT csv, HEADER match)</code> dentro <code>--single-transaction</code>: se un CSV ha colonne diverse o in altro ordine si ferma senza lasciare dati a metà.',
          why: 'È il controllo automatico del contratto dati tra team dati e WSA.'
        },
        {
          title: 'Valori LLM separati da quelli in uso',
          body: 'In <code>segnalazione</code> coesistono <code>categoria_llm</code>/<code>categoria</code>, <code>urgenza_llm</code>/<code>urgenza</code> e <code>impianto_id_llm</code>/<code>impianto_id</code>.',
          why: 'L\'operatore corregge solo i valori in uso: il confronto diretto misura l\'accuratezza dell\'LLM (US-12).'
        },
        {
          title: 'ID dai CSV, contatori riallineati',
          body: 'Solo <code>utente</code>, <code>anomalia</code> e <code>segnalazione</code> generano ID da sole; dopo il seed <code>setval</code> sposta le sequenze dopo l\'ultimo ID caricato.',
          why: 'Stessi ID tra campione e dataset completo, senza collisioni quando scrive il backend.'
        },
        {
          title: 'Cross-platform Windows + Fedora SELinux',
          body: 'Porte esposte solo su <code>127.0.0.1</code> (<code>5433</code> di default); volumi del repo montati con <code>:ro,z</code> (necessario su Fedora SELinux, ignorato altrove; mai <code>:Z</code>).',
          why: 'Lo stesso <code>compose.yaml</code> funziona sia su Docker Desktop Windows 11 sia su Podman Fedora.'
        }
      ],
      codeBlocks: [
        {
          file: 'db/migrations/20261116090000_schema_iniziale.sql · utente',
          lang: 'sql',
          code: `CREATE TABLE utente (
  id            integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  ruolo         text NOT NULL CHECK (ruolo IN ('socio', 'operatore', 'admin')),
  socio_id      integer UNIQUE REFERENCES socio (id),
  -- un socio ha sempre il suo socio_id, un dipendente mai
  CHECK ((ruolo = 'socio') = (socio_id IS NOT NULL))
);`,
          note: '<strong>Nota:</strong> l\'ultimo <code>CHECK</code> confronta due booleani: un socio deve avere <code>socio_id</code>, un operatore o admin non può averlo.'
        },
        {
          file: 'db/migrations/20261116090000_schema_iniziale.sql · segnalazione',
          lang: 'sql',
          code: `CREATE TABLE segnalazione (
  id              integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  socio_id        integer REFERENCES socio (id),      -- null per le comunicazioni interne
  impianto_id     integer REFERENCES impianto (id),   -- valore in uso, l'operatore può correggerlo
  impianto_id_llm integer REFERENCES impianto (id),   -- dall'LLM, mai modificato
  ts              timestamptz NOT NULL DEFAULT now(),
  canale          text NOT NULL CHECK (canale IN ('email', 'portale', 'interno')),
  testo           text NOT NULL,
  categoria_llm   text,   -- dall'LLM, mai modificata
  urgenza_llm     text,   -- dall'LLM, mai modificata
  categoria       text,   -- valore in uso, l'operatore può correggerlo
  urgenza         text,   -- valore in uso, l'operatore può correggerlo
  stato           text NOT NULL DEFAULT 'aperta' CHECK (stato IN ('aperta', 'in_corso', 'chiusa')),
  CHECK (categoria_llm IN ('guasto_impianto', 'bolletta_pagamenti', 'incentivi_ripartizione',
                           'adesione_recesso', 'informazioni', 'reclamo')),
  CHECK (categoria     IN ('guasto_impianto', 'bolletta_pagamenti', 'incentivi_ripartizione',
                           'adesione_recesso', 'informazioni', 'reclamo')),
  CHECK (urgenza_llm IN ('alta', 'media', 'bassa')),
  CHECK (urgenza     IN ('alta', 'media', 'bassa'))
);`,
          note: '<strong>Nota:</strong> in SQL un <code>CHECK</code> su <code>NULL</code> passa: così una segnalazione arrivata con l\'LLM irraggiungibile si salva comunque, mentre una categoria inventata viene rifiutata.'
        },
        {
          file: 'db/seed/carica.sql · caricamento atomico e setval',
          lang: 'sql',
          code: `\\copy impianto             FROM '/csv/impianto.csv'             WITH (FORMAT csv, HEADER match)
\\copy socio                FROM '/csv/socio.csv'                WITH (FORMAT csv, HEADER match)
-- ... tutte le 13 tabelle in ordine di chiave esterna ...
\\copy ripartizione_mensile FROM '/csv/ripartizione_mensile.csv' WITH (FORMAT csv, HEADER match)

SELECT setval(pg_get_serial_sequence('segnalazione', 'id'), max(id)) FROM segnalazione;
SELECT setval(pg_get_serial_sequence('anomalia', 'id'), max(id)) FROM anomalia;`,
          note: '<strong>Nota:</strong> <code>utente</code> resta fuori dai CSV (password hashate dal backend via <code>npm run crea-utenti</code>). Per ricaricare da zero serve <code>docker compose down -v</code>.'
        }
      ]
    },

    backend: {
      title: 'Backend · Node 22 + Express 5 + pg',
      subtitle: 'Scheletro <strong>unito su main</strong> (PR #9 di <strong>Stefano (@stefanospadaccini-888)</strong>, merge <code>c0adefd</code>): Express <code>^5.3.0</code>, <code>pg ^8.23.1</code>, <code>jsonwebtoken ^9.0.3</code>, <code>bcryptjs ^3.0.3</code>, <strong>22 endpoint su main</strong> e <strong>155 test</strong> verdi. Dal 27 nov <code>/api/verbali</code> (PR #28 di <strong>Geoffrey (@geoffreyagwasim)</strong>); dal 30 nov al 2 dic l\'area socio <code>/api/me/riepilogo</code> e <code>/api/me/consumi</code> (PR #32, #36, #37 di <strong>Stefano (@stefanospadaccini-888)</strong>); dal 3 dic le segnalazioni classificate dall\'LLM (PR #35 di <strong>Luca (@lufo-336)</strong>), dal 7 dic con Gemini e classificazione in sottofondo (PR #38). Dal 9 dic al massimo 5 segnalazioni all\'ora per socio (PR #41) e la funzione comune <code>leggiId</code> per gli id nell\'URL (PR #42), tutte e due di <strong>Stefano (@stefanospadaccini-888)</strong>. Dal 14 dic su <code>main</code> la <strong>PR #44</strong> di <strong>Mirko (@mirkodivincenzo)</strong> con gli endpoint Sprint 2: impianti, anomalie, segnalazioni dell\'operatore, comunità, soci e simulatore (formula di <code>data/batch/simulatore_riferimento.py</code>).',
      badges: [
        { cls: 'fatto', text: 'Su main: 22 endpoint · 155 test (anche su PostgreSQL vero con PGlite)' },
        { cls: 'fatto', text: 'Issue #14, #16, #25 e #40 chiuse' },
        { cls: 'fatto', text: 'PR #38 (Gemini), #41 (limite 429) e #42 (leggiId) unite' },
        { cls: 'fatto', text: 'PR #44 unita (14 dic): endpoint Sprint 2 (impianti, anomalie, segnalazioni, comunità, soci, simulatore)' }
      ],
      links: [
        { label: 'PR #9 su GitHub ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/9' },
        { label: 'PR #44 (Sprint 2, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/44', secondary: true },
        { label: 'PR #28 (verbali, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/28', secondary: true },
        { label: 'PR #37 (consumi socio) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/37', secondary: true },
        { label: 'PR #35 (segnalazioni LLM) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/35', secondary: true },
        { label: 'Flusso segnalazione + LLM →', internal: 'flusso_llm', secondary: true },
        { label: 'Issue #14 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/14', secondary: true },
        { label: 'Issue #16 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/16', secondary: true },
        { label: 'Issue #25 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/25', secondary: true }
      ],
      diagrams: [
        { id: 'backend', caption: 'Percorso di una richiesta dentro Express 5' }
      ],
      fatto: {
        title: 'Già fatto in quest\'area',
        items: [
          { date: '6 → 23 nov', who: 'Luca (@lufo-336)', what: 'Contratto API in <code>docs/api.md</code>: bozza del 6 nov (<code>29c89c6</code>), correzioni nella PR #2 (13 nov), congelato al SAL 1 nella PR #22 (21 endpoint su 6 aree e 3 ruoli)', ref: 'Storia di api.md', href: 'https://github.com/lufo-336/under-the-sun/commits/main/docs/api.md', stato: 'fatto' },
          { date: '23 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Scheletro Express 5 + <code>pg</code> + JWT HS256: 4 endpoint (<code>/api/salute</code>, <code>/api/auth/login</code>, <code>/api/auth/me</code>, <code>/api/impianti</code>), script <code>crea-utenti</code> e 7 test con <code>node:test</code> + <code>supertest</code>', ref: 'PR #9', href: 'https://github.com/lufo-336/under-the-sun/pull/9', stato: 'fatto' },
          { date: '23 nov', who: 'Luca (@lufo-336)', what: 'Approvazione PR #9 (verificati 7/7 test, build su Podman Fedora, <code>crea-utenti</code> e 200/403) e merge su <code>main</code> (<code>c0adefd</code>)', ref: 'PR #9', href: 'https://github.com/lufo-336/under-the-sun/pull/9', stato: 'fatto' },
          { date: '25 → 27 nov', who: 'Geoffrey (@geoffreyagwasim)', what: 'Endpoint <code>GET /api/verbali</code> e <code>GET /api/verbali/:id</code> per ruolo <code>admin</code> con test (9/9 verdi) e controllo dell\'id; approvata da Luca (@lufo-336) e unita su <code>main</code> il 27 nov (<code>99606de</code>), chiude #25', ref: 'PR #28', href: 'https://github.com/lufo-336/under-the-sun/pull/28', stato: 'fatto' },
          { date: '25 → 30 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Query del riepilogo annuale e <code>GET /api/me/riepilogo</code> per il socio loggato (12 test); approvata da Luca (@lufo-336) e unita il 30 nov (<code>0a0e019</code>)', ref: 'PR #32', href: 'https://github.com/lufo-336/under-the-sun/pull/32', stato: 'fatto' },
          { date: '1 → 2 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Riepilogo dalla data di adesione del socio e primi test su PostgreSQL vero con PGlite; approvata da Luca (@lufo-336) e unita il 2 dic (<code>4016fad</code>)', ref: 'PR #36', href: 'https://github.com/lufo-336/under-the-sun/pull/36', stato: 'fatto' },
          { date: '1 → 2 dic', who: 'Stefano (@stefanospadaccini-888)', what: '<code>GET /api/me/consumi</code>: serie dei consumi reali e previsti del socio con controllo dei parametri; approvata da Luca (@lufo-336) e unita il 2 dic (<code>ce67675</code>), chiude #14', ref: 'PR #37', href: 'https://github.com/lufo-336/under-the-sun/pull/37', stato: 'fatto' },
          { date: '30 nov → 3 dic', who: 'Luca (@lufo-336)', what: 'Modulo LLM, <code>GET</code> / <code>POST /api/me/segnalazioni</code>, filtro dei dati personali e comando <code>npm run classifica</code>; approvata da Stefano (@stefanospadaccini-888) e unita il 3 dic (<code>aaf6f2b</code>), chiude #16', ref: 'PR #35', href: 'https://github.com/lufo-336/under-the-sun/pull/35', stato: 'fatto' },
          { date: '3 → 7 dic', who: 'Luca (@lufo-336)', what: 'Gemini come fornitore LLM e classificazione in sottofondo: il <code>POST</code> risponde subito', ref: 'PR #38', href: 'https://github.com/lufo-336/under-the-sun/pull/38', stato: 'fatto' },
          { date: '7 → 9 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Al massimo 5 segnalazioni all\'ora per socio, poi 429 <code>TROPPE_RICHIESTE</code> con <code>Retry-After</code> (chiude #40)', ref: 'PR #41', href: 'https://github.com/lufo-336/under-the-sun/pull/41', stato: 'fatto' },
          { date: '7 → 9 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Funzione comune <code>leggiId</code> per gli id nell\'URL, usata da <code>GET /api/verbali/:id</code>', ref: 'PR #42', href: 'https://github.com/lufo-336/under-the-sun/pull/42', stato: 'fatto' },
          { date: '9 → 14 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Endpoint Sprint 2 del backend: impianti, anomalie, segnalazioni dell\'operatore, comunità, soci e simulatore (unita il 14 dic; simulatore con la formula del team dati)', ref: 'PR #44', href: 'https://github.com/lufo-336/under-the-sun/pull/44', stato: 'fatto' }
        ]
      },
      table: {
        title: 'Endpoint di docs/api.md (21 + /api/salute) · stato di avanzamento',
        headers: ['Stato', 'Endpoint', 'Ruoli ammessi', 'Responsabile / rif.'],
        rows: [
          ['<span class="badge fatto">Su main</span>', '<code>GET /api/salute</code>', 'pubblico', 'Stefano (@stefanospadaccini-888) · PR #9 (healthcheck DB)'],
          ['<span class="badge fatto">Su main</span>', '<code>POST /api/auth/login</code> · <code>GET /api/auth/me</code>', 'pubblico / tutti i loggati', 'Stefano (@stefanospadaccini-888) · PR #9'],
          ['<span class="badge fatto">Su main</span>', '<code>GET /api/impianti</code>', 'operatore, admin', 'Stefano (@stefanospadaccini-888) · PR #9 (403 al socio)'],
          ['<span class="badge fatto">Su main</span>', '<code>GET /api/verbali</code> · <code>GET /api/verbali/:id</code>', 'admin', 'Geoffrey (@geoffreyagwasim) · Issue #25 · PR #28 (US-14)'],
          ['<span class="badge fatto">Su main</span>', '<code>GET /api/me/riepilogo</code> · <code>GET /api/me/consumi</code>', 'socio', 'Stefano (@stefanospadaccini-888) · Issue #14 · PR #32, #36, #37 (US-02)'],
          ['<span class="badge fatto">Su main</span>', '<code>GET</code> / <code>POST /api/me/segnalazioni</code>', 'socio', 'Luca (@lufo-336) · Issue #16 · PR #35 (US-05 + LLM) · PR #38 (Gemini) · PR #41 (limite 5/ora)'],
          ['<span class="badge fatto">Su main</span>', '<code>POST /api/me/simulazione</code>', 'socio', 'Mirko (@mirkodivincenzo) · <a href="https://github.com/lufo-336/under-the-sun/pull/44" target="_blank" rel="noopener">PR #44</a> unita il 14 dic (US-04)'],
          ['<span class="badge fatto">Su main</span>', '<code>GET /api/impianti/:id</code> · <code>/api/impianti/:id/produzione</code> · <code>GET</code> / <code>PATCH /api/anomalie</code>', 'operatore, admin', 'Mirko (@mirkodivincenzo) · <a href="https://github.com/lufo-336/under-the-sun/pull/44" target="_blank" rel="noopener">PR #44</a> unita il 14 dic (US-06, US-07)'],
          ['<span class="badge fatto">Su main</span>', '<code>GET</code> / <code>PATCH /api/segnalazioni</code> · <code>GET /api/comunita/kpi</code> · <code>/api/comunita/energia</code>', 'operatore, admin', 'Mirko (@mirkodivincenzo) · <a href="https://github.com/lufo-336/under-the-sun/pull/44" target="_blank" rel="noopener">PR #44</a> unita il 14 dic (US-08, US-09)'],
          ['<span class="badge fatto">Su main</span>', '<code>GET /api/soci</code> · <code>GET /api/soci/:id/riepilogo</code>', 'admin', 'Mirko (@mirkodivincenzo) · <a href="https://github.com/lufo-336/under-the-sun/pull/44" target="_blank" rel="noopener">PR #44</a> unita il 14 dic (/api/soci)']
        ]
      },
      choices: [
        {
          title: 'Dependency injection per test istantanei',
          body: '<code>creaApp({ db, config })</code> riceve pool e config dall\'esterno: <code>server.js</code> passa Postgres, i test un DB finto in memoria.',
          why: '<code>npm test</code> (120 test con <code>node:test</code> + <code>supertest</code>; le query più delicate anche su PostgreSQL vero in memoria con PGlite) gira in pochi secondi senza database acceso.'
        },
        {
          title: 'Login anti-enumerazione e JWT HS256',
          body: 'Email inesistente e password sbagliata danno lo stesso <code>401 CREDENZIALI_ERRATE</code> e confrontano comunque contro un <code>HASH_FITTIZIO</code> bcrypt. Algoritmo JWT fissato a <code>HS256</code> (scadenza default <code>8h</code>).',
          why: 'Risposte e tempi uniformi non rivelano quali email sono registrate; niente algoritmi JWT inattesi.'
        },
        {
          title: 'Numeri JSON veri e container non-root',
          body: '<code>pg.types.setTypeParser(NUMERIC, Number)</code> converte gli euro in numeri reali; Dockerfile <code>node:22-alpine</code> con <code>USER node</code> e shutdown pulito su <code>SIGTERM</code>/<code>SIGINT</code>.',
          why: 'Risposte conformi a <code>docs/api.md</code>, immagine snella e meno superficie d\'attacco.'
        }
      ],
      codeBlocks: [
        {
          file: 'backend/src/auth.js · verifica JWT HS256 e ruoli',
          lang: 'js',
          code: `export function autentica(config) {
  return (req, res, next) => {
    const [schema, token] = (req.get('authorization') ?? '').split(' ');
    if (schema !== 'Bearer' || !token) return next(nonAutenticato());
    try {
      const dati = jwt.verify(token, config.jwtSegreto, { algorithms: ['HS256'] });
      req.utente = { id: Number(dati.sub), ruolo: dati.ruolo, socio_id: dati.socio_id ?? null };
      next();
    } catch {
      next(nonAutenticato('Token non valido o scaduto'));
    }
  };
}

export function richiediRuolo(...ruoli) {
  return (req, res, next) => {
    if (!ruoli.includes(req.utente?.ruolo)) return next(vietato());
    next();
  };
}`,
          note: '<strong>Nota:</strong> tutte le rotte di <code>/api/me/*</code> (Sprint 1) leggono <code>req.utente.socio_id</code> da qui, mai da un parametro del client.'
        },
        {
          file: 'backend/src/routes/impianti.js · modello per i nuovi endpoint (anche #25)',
          lang: 'js',
          code: `router.use(autentica(config), richiediRuolo('operatore', 'admin'));

router.get('/', async (req, res) => {
  const { rows } = await db.query(\`
    SELECT i.id, i.nome, i.comune, i.lat, i.lon, i.kwp,
           to_char(i.data_attivazione, 'YYYY-MM-DD') AS data_attivazione,
           count(a.id)::int AS anomalie_aperte
    FROM impianto i
    LEFT JOIN anomalia a ON a.impianto_id = i.id AND a.stato = 'aperta'
    GROUP BY i.id
    ORDER BY i.id\`);
  res.json(rows);
});`,
          note: '<strong>Nota:</strong> <code>to_char</code> formatta la data esattamente in <code>YYYY-MM-DD</code> e <code>::int</code> evita che il conteggio arrivi come stringa.'
        }
      ]
    },

    flusso_llm: {
      title: 'Percorso di una segnalazione · LLM in sottofondo',
      subtitle: '<strong>Su main dal 3 dic</strong> (PR #35 di <strong>Luca (@lufo-336)</strong>, approvata da <strong>Stefano (@stefanospadaccini-888)</strong>): modulo LLM su due strati, <code>GET</code> / <code>POST /api/me/segnalazioni</code>, filtro dei dati personali e comando di recupero <code>npm run classifica</code>. <strong>Dal 7 dic (PR #38)</strong>: fornitore <strong>Gemini</strong> (<code>gemini-3.5-flash-lite</code>, piano gratuito) e classificazione <strong>in sottofondo</strong>, con il <code>201</code> che arriva subito. Dal 9 dic al massimo 5 invii all\'ora per socio (PR #41) e la pagina del socio collegata (PR #31). <strong>Dal 13 dic</strong> prompt v2 e script di misura del team dati (PR #49).',
      badges: [
        { cls: 'fatto', text: 'Su main: modulo LLM, endpoint, migrazione e npm run classifica (PR #35)' },
        { cls: 'fatto', text: 'Su main: Gemini e sottofondo (#38) · limite 5/ora (#41) · pagina socio (#31)' },
        { cls: 'fatto', text: 'Su main dal 13 dic: script di misura (data/batch/classifica_llm.py) e prompt v2 (PR #49)' },
        { cls: 'sprint1', text: 'Issue #19 ancora aperta: prompt definitivo e misura dell\'accuratezza' }
      ],
      links: [
        { label: 'PR #35 (su main) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/35' },
        { label: 'PR #38 (su main) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/38', secondary: true },
        { label: 'PR #49 (misura prompt, su main) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/49', secondary: true },
        { label: 'docs/llm.md ↗', href: 'https://github.com/lufo-336/under-the-sun/blob/main/docs/llm.md', secondary: true },
        { label: 'Vai al Backend →', internal: 'backend', secondary: true },
        { label: 'Issue #17 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/17', secondary: true },
        { label: 'Issue #19 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/19', secondary: true }
      ],
      diagrams: [
        { id: 'flusso_llm', caption: 'Flusso su main · il socio riceve subito il 201, l\'LLM classifica dopo' }
      ],
      fatto: {
        title: 'Già fatto in quest\'area',
        items: [
          { date: '6 → 23 nov', who: 'Luca (@lufo-336)', what: 'Flusso documentato in <code>docs/architettura.md</code> e contratto <code>POST /api/me/segnalazioni</code> / <code>PATCH /api/segnalazioni/:id</code> fissato in <code>docs/api.md</code>', ref: 'PR #2', href: 'https://github.com/lufo-336/under-the-sun/pull/2', stato: 'fatto' },
          { date: '16 → 23 nov', who: 'Luca (@lufo-336)', what: 'Tabella <code>segnalazione</code> su PostgreSQL con colonne <code>*_llm</code> immutabili e <code>CHECK</code> su canali, categorie, urgenze e stati (<code>NULL</code> ammessi se manca la classificazione)', ref: 'PR #6', href: 'https://github.com/lufo-336/under-the-sun/pull/6', stato: 'fatto' },
          { date: '25 → 27 nov', who: 'Francesco (@francescocolohan)', what: '282 segnalazioni nel dataset completo, con etichette per la misura dell\'accuratezza', ref: 'PR #34', href: 'https://github.com/lufo-336/under-the-sun/pull/34', stato: 'fatto' },
          { date: '30 nov → 3 dic', who: 'Luca (@lufo-336)', what: 'Modulo LLM su due strati (<code>completa()</code> con fornitori <code>openai</code> e <code>finto</code>; <code>classificaSegnalazione()</code>), prompt in <code>backend/prompts/</code>, filtro di email, telefoni, IBAN, codici fiscali e POD, <code>GET</code> / <code>POST /api/me/segnalazioni</code>, migrazione dello storico e <code>npm run classifica</code>; unita il 3 dic, chiude #16', ref: 'PR #35', href: 'https://github.com/lufo-336/under-the-sun/pull/35', stato: 'fatto' },
          { date: '3 dic', who: 'Luca (@lufo-336)', what: 'Fornitore Gemini al posto di Mistral (che non ha più un piano API gratuito) e classificazione in sottofondo dopo il salvataggio', ref: 'PR #38', href: 'https://github.com/lufo-336/under-the-sun/pull/38', stato: 'fatto' },
          { date: '3 → 9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Pagina socio per invio e storico segnalazioni, con il badge «In attesa di classificazione»', ref: 'PR #31', href: 'https://github.com/lufo-336/under-the-sun/pull/31', stato: 'fatto' },
          { date: '9 → 13 dic', who: 'Giuseppe (@ASTROBLAST25)', what: 'Script di misura del prompt LLM (<code>data/batch/classifica_llm.py</code>, con prova in <code>prova_classifica_llm.py</code> e guida <code>README-llm.md</code>) e prompt v2 delle segnalazioni in <code>backend/prompts/</code>; approvata da Luca (@lufo-336), unita il 13 dic (<code>363aa6d</code>)', ref: 'PR #49', href: 'https://github.com/lufo-336/under-the-sun/pull/49', stato: 'fatto' },
          { date: 'Sprint 1', who: 'Francesco (@francescocolohan)', what: 'Prompt definitivo e misura dell\'accuratezza sulle segnalazioni etichettate (Issue ancora aperta)', ref: 'Issue #19', href: 'https://github.com/lufo-336/under-the-sun/issues/19', stato: 'sprint1' },
          { date: 'Sprint 2', who: 'Stefano (@stefanospadaccini-888) · Team dati', what: 'Coda operatore (<code>GET</code> / <code>PATCH /api/segnalazioni</code>) e misura dell\'accuratezza LLM (US-08, US-12)', ref: 'Piano v0.2', href: 'https://github.com/lufo-336/under-the-sun/blob/main/docs/piano-di-progetto.md', stato: 'sprint2' }
        ]
      },
      choices: [
        {
          title: 'Il socio non aspetta l\'LLM',
          body: 'Il <code>POST</code> fa l\'<code>INSERT</code> e risponde subito con <code>categoria</code> e <code>urgenza</code> a <code>null</code>. La classificazione parte dopo e la si vede al <code>GET</code> successivo (PR #38).',
          why: 'Sul piano gratuito di Gemini una risposta arriva in meno di 1 s come in oltre 15 s: misurate 27 chiamate il 3 dic, da 0,7 a 18 s.'
        },
        {
          title: 'Un solo UPDATE, che riempie solo ciò che è vuoto',
          body: 'La classificazione in sottofondo e <code>npm run classifica</code> scrivono con la stessa query: le colonne <code>*_llm</code> solo se sono ancora nulle, <code>categoria</code>, <code>urgenza</code> e <code>impianto_id</code> solo se vuote (<code>COALESCE</code>).',
          why: 'L\'impianto indicato dal socio e le correzioni dell\'operatore non si perdono mai, e la prima classificazione automatica non sporca lo storico.'
        },
        {
          title: 'All\'LLM solo testo mascherato e comune',
          body: 'Prima dell\'invio email, telefoni, IBAN, codici fiscali e codici POD diventano segnaposto (<code>[EMAIL]</code>, <code>[TELEFONO]</code>…); nel database resta il testo originale. Mai nome, email o id del socio. La risposta vale solo se categoria e urgenza sono negli elenchi del database.',
          why: 'Minimizzazione dei dati (GDPR), e un testo che prova a «comandare» il modello produce al massimo una classificazione scartata.'
        },
        {
          title: 'Fornitore intercambiabile, finto per test e CI',
          body: 'Il client parla il formato <em>chat completions</em> di OpenAI: si passa da Gemini a Mistral o a un modello locale cambiando solo il <code>.env</code>. Con <code>LLM_PROVIDER=finto</code> le risposte sono deterministiche, senza rete né chiave.',
          why: 'La CI non dipende da un servizio esterno, e per soci reali nell\'UE i termini di Gemini chiedono il piano a pagamento: il codice non cambia.'
        }
      ],
      codeBlocks: [
        {
          file: 'docs/api.md · POST /api/me/segnalazioni (PR #38)',
          lang: 'json',
          code: `// Richiesta (dal socio: solo testo, impianto facoltativo)
{ "testo": "Da ieri l'app non mostra più i consumi di marzo", "impianto_id": null }

// Risposta 201 Created: subito, senza aspettare l'LLM
{
  "id": 318,
  "ts": "2026-11-06T15:02:11Z",
  "canale": "portale",
  "testo": "Da ieri l'app non mostra più i consumi di marzo",
  "categoria": null,
  "urgenza": null,
  "stato": "aperta",
  "impianto_id": null
}`,
          note: '<strong>Nota:</strong> categoria e urgenza compaiono al <code>GET /api/me/segnalazioni</code> successivo. Al socio non vengono mai esposti i campi <code>*_llm</code>, visibili solo a operatore e admin.'
        }
      ]
    },

    frontend: {
      title: 'Frontend · React + Vite + Tailwind + Recharts',
      subtitle: 'La cartella <code>frontend/</code> è <strong>su <code>main</code></strong> dal 25 nov con la <strong>PR #23</strong> di <strong>Mirko (@mirkodivincenzo)</strong> (merge <code>387953b</code>, +4059 righe in 34 file, chiude #12 e #13): setup React + Vite, wireframe delle 8 viste e restyling (PR #4, #5 e #7 chiuse perché inglobate), login JWT, <code>AuthContext</code>, <code>ProtectedRoute</code>, <code>UserBar</code> e proxy <code>/api</code>. Dal 3 dic su <code>main</code> anche la <strong>#30</strong> di Mirko: la lista impianti dell\'operatore usa <code>GET /api/impianti</code> (dal 14 dic grafico e anomalie dalle API, con la #45). Dal 9 dic su <code>main</code> la <strong>#31</strong> di Mirko (dashboard socio, segnalazioni e verbali dalle API) e la <strong>#46</strong> (Docker con <code>nginx</code> su <code>http://localhost:8080</code> e proxy <code>/api</code> in Compose, chiude #20). Dal 14 dic su <code>main</code> la <strong>PR #45</strong> di Mirko: pagine Sprint 2 collegate alle API (simulatore, impianti, segnalazioni, KPI), anno predefinito 2026.',
      badges: [
        { cls: 'fatto', text: 'PR #23 unita su main · login JWT e 8 viste' },
        { cls: 'fatto', text: 'PR #30 unita (3 dic): lista impianti da GET /api/impianti' },
        { cls: 'fatto', text: 'PR #31 unita (9 dic): dashboard socio, segnalazioni e verbali dalle API' },
        { cls: 'fatto', text: 'PR #46 unita (9 dic): frontend in Compose (nginx :8080, proxy /api · chiude #20)' },
        { cls: 'fatto', text: 'PR #45 unita (14 dic): pagine Sprint 2 collegate alle API (simulatore, impianti, segnalazioni, KPI)' },
        { cls: 'sprint2', text: 'PR #4, #5, #7 chiuse (inglobate in #23)' }
      ],
      links: [
        { label: 'PR #23 (unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/23' },
        { label: 'PR #46 (Compose/nginx, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/46', secondary: true },
        { label: 'PR #45 (pagine Sprint 2, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/45', secondary: true },
        { label: 'PR #30 (impianti, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/30', secondary: true },
        { label: 'PR #31 (area socio, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/31', secondary: true },
        { label: 'PR #4 (chiusa) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/4', secondary: true },
        { label: 'PR #5 (chiusa) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/5', secondary: true },
        { label: 'PR #7 (chiusa) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/7', secondary: true },
        { label: 'Issue #15 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/15', secondary: true },
        { label: 'Issue #17 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/17', secondary: true }
      ],
      diagrams: [
        { id: 'frontend', caption: 'Struttura dell\'app React (su main dalla PR #23)' }
      ],
      fatto: {
        title: 'Già fatto in quest\'area',
        items: [
          { date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Setup iniziale React + Vite con Router e Recharts (<code>6710a4c</code>, 16 file); PR chiusa il 23 nov perché inglobata in #23', ref: 'PR #4', href: 'https://github.com/lufo-336/under-the-sun/pull/4', stato: 'sprint2' },
          { date: '15 → 23 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Bozza wireframe delle 8 viste per ruolo e allineamento mock al contratto API (29 file); PR chiusa il 24 nov perché confluita in #23', ref: 'PR #5', href: 'https://github.com/lufo-336/under-the-sun/pull/5', stato: 'sprint2' },
          { date: '17 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Restyling UI responsive con Tailwind (<code>3cbe968</code>, 33 file); PR chiusa il 23 nov perché integrata in #5 e #23', ref: 'PR #7', href: 'https://github.com/lufo-336/under-the-sun/pull/7', stato: 'sprint2' },
          { date: '23 → 25 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Login JWT reale, <code>AuthContext</code>, <code>ProtectedRoute</code>, <code>UserBar</code>, <code>authService</code>, <code>apiClient</code> con proxy <code>/api</code> e logout (34 file, chiude #12 e #13); approvata da Luca (@lufo-336) e unita su <code>main</code> il 25 nov (<code>387953b</code>)', ref: 'PR #23', href: 'https://github.com/lufo-336/under-the-sun/pull/23', stato: 'fatto' },
          { date: '25 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Lista impianti dell\'operatore collegata a <code>GET /api/impianti</code> (2 file, +120/−6); badge «Dati di esempio» su grafico e anomalie, approvata da Luca (@lufo-336) e unita il 3 dic (<code>b665754</code>)', ref: 'PR #30', href: 'https://github.com/lufo-336/under-the-sun/pull/30', stato: 'fatto' },
          { date: '25 nov → 9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Dashboard socio con <code>/api/me/riepilogo</code> e <code>/api/me/consumi</code> (KPI e grafico caricati a parte, «Ora» sugli ultimi 7 giorni con dati), invio e storico delle segnalazioni, verbali dell\'admin dall\'API (6 file, +429/−89, US-02 e US-05); approvata da Luca (@lufo-336) e unita il 9 dic (<code>0c14933</code>)', ref: 'PR #31', href: 'https://github.com/lufo-336/under-the-sun/pull/31', stato: 'fatto' },
          { date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Frontend in Docker (<code>frontend/Dockerfile</code> multi-stage <code>node:22-alpine</code> → <code>nginx:1.27-alpine</code>, <code>frontend/nginx.conf</code> con fallback SPA e proxy <code>/api</code>) in <code>compose.yaml</code> su <code>http://localhost:8080</code> (<code>FRONTEND_PORT</code>); approvata da Luca (@lufo-336), unita il 9 dic (<code>c7ab262</code>), chiude #20', ref: 'PR #46', href: 'https://github.com/lufo-336/under-the-sun/pull/46', stato: 'fatto' },
          { date: '9 → 14 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Pagine Sprint 2 collegate alle API (simulatore, impianti, segnalazioni, KPI); unita il 14 dic, anno predefinito 2026', ref: 'PR #45', href: 'https://github.com/lufo-336/under-the-sun/pull/45', stato: 'fatto' }
        ]
      },
      choices: [
        {
          title: 'Le 8 viste per ruolo (PR #23, su main)',
          body: '<code>LoginPage</code>; area socio (<code>SocioDashboardPage</code>, <code>SocioSimulatorePage</code>, <code>SocioSegnalazioniPage</code>); area operatore (<code>OperatoreImpiantiPage</code>, <code>OperatoreSegnalazioniPage</code>); area admin (<code>AdminKpiPage</code>, <code>AdminAssembleePage</code>), più <code>AppLayout</code>, <code>SidebarNav</code>, <code>KpiCard</code>, <code>Panel</code>, <code>StatusBadge</code> e <code>UrgencyBadge</code>.',
          why: 'Copre tutte le storie del piano; i mock si sostituiscono pagina per pagina (#30 e #31 unite).'
        },
        {
          title: 'Proxy Vite /api e auth centralizzata (PR #23, su main)',
          body: 'In <code>vite.config.js</code> le chiamate <code>/api</code> passano dal proxy Vite; <code>apiClient.js</code> e <code>authService.js</code> gestiscono token <code>Bearer</code> e errori <code>{ errore: { codice, messaggio } }</code> con <code>AuthContext</code> e <code>ProtectedRoute</code>.',
          why: 'Zero problemi CORS in sviluppo e gestione uniforme di sessione, logout e 401.'
        },
        {
          title: 'Mock allineati al contratto e ora italiana a schermo',
          body: '<code>mockData.js</code> usa ID numerici, <code>score</code> 0–1 e le 6 categorie del data dictionary; <code>formatters.js</code> converte le date UTC in ora italiana (<code>Europe/Rome</code>).',
          why: 'Nello Sprint 1 passare dai mock alle API vere non richiede di riscrivere i componenti.'
        }
      ],
      codeBlocks: [
        {
          file: 'frontend/src/services/apiClient.js · su main (PR #23)',
          lang: 'js',
          code: `const accessToken = token || localStorage.getItem('under_the_sun_token')
if (accessToken) {
  config.headers.Authorization = \`Bearer \${accessToken}\`
}
const response = await fetch(\`\${API_BASE_URL}\${endpoint}\`, config)
if (!response.ok) {
  const errore = data?.errore
  if (response.status === 401) window.dispatchEvent(new CustomEvent('auth:unauthorized'))
  throw new ApiError(errore?.codice || 'ERRORE_API', errore?.messaggio || 'Errore API', response.status)
}`,
          note: '<strong>Nota:</strong> estratto da PR #23; intercetta il formato JSON ufficiale del backend e notifica <code>AuthContext</code> in caso di token scaduto (401).'
        },
        {
          file: 'frontend/src/components/ProtectedRoute.jsx · su main (PR #23)',
          lang: 'jsx',
          code: `export default function ProtectedRoute({ allowedRole, children }) {
  const { isAuthenticated, loading, user } = useAuth()
  if (loading) return <div>Caricamento…</div>
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (allowedRole && user.ruolo !== allowedRole) {
    return <Navigate to={roleHomes[user.ruolo] || '/login'} replace />
  }
  return children
}`,
          note: '<strong>Nota:</strong> estratto da PR #23; protegge la navigazione lato UI mentre la sicurezza effettiva resta garantita lato server dal backend (403).'
        }
      ]
    },

    dati: {
      title: 'Pipeline dati · Python (pandas 3.1.1, numpy 2.5.5)',
      subtitle: 'Generatore e <strong>123 controlli automatici</strong> uniti su <code>main</code> (<strong>PR #8</strong> di <strong>Francesco (@francescocolohan)</strong> con <strong>Giuseppe (@ASTROBLAST25)</strong> e <strong>Cecilia (@ceciliamontebello)</strong>): campione di giugno 2026 con <strong>15 CSV</strong> in <code>data/esempi/</code> (13 per il DB + 2 file di lavoro) e seed fisso <code>42</code>. Dal 27 nov su <code>main</code> anche il <strong>generatore del dataset completo</strong> (PR #34: 2 anni, 8 impianti, 240 soci, 282 segnalazioni e 8 verbali; i CSV restano fuori dal repo) e dal 10 dic gli script di riferimento del simulatore e dei numeri per la presentazione (<strong>PR #48</strong>). Dal 13 dic su <code>main</code> anche lo script di misura del prompt LLM e il prompt v2 (<strong>PR #49</strong>); nello Sprint 1 resta aperta la <code>#19</code>.',
      badges: [
        { cls: 'fatto', text: 'PR #8 unita su main · 15 CSV · 123/123 controlli' },
        { cls: 'fatto', text: 'Seed fisso 42 · Python >= 3.11' },
        { cls: 'fatto', text: 'PR #34 unita: dataset 2 anni · PR #24 unita: DB relazionale' },
        { cls: 'fatto', text: 'PR #48 unita (10 dic): simulatore di riferimento e numeri presentazione' },
        { cls: 'fatto', text: 'PR #49 unita (13 dic): misura prompt LLM e prompt v2' },
        { cls: 'sprint1', text: 'Sprint 1: #19 ancora aperta (prompt LLM, modelli e formule)' }
      ],
      links: [
        { label: 'PR #8 su GitHub ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/8' },
        { label: 'PR #48 (simulatore e numeri, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/48', secondary: true },
        { label: 'PR #49 (misura LLM, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/49', secondary: true },
        { label: 'PR #34 (dataset completo) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/34', secondary: true },
        { label: 'PR #24 (DB relazionale) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/24', secondary: true },
        { label: 'Issue #18 (2 anni) ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/18', secondary: true },
        { label: 'Issue #19 (testi e modelli) ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/19', secondary: true }
      ],
      diagrams: [
        { id: 'dati', caption: 'genera.py · dai dati reali ai CSV validati e ai batch offline' }
      ],
      fatto: {
        title: 'Già fatto in quest\'area',
        items: [
          { date: '13 nov', who: 'Luca (@lufo-336)', what: 'Brief iniziale del team dati allineato ai ruoli del piano (<code>docs/team-dati.md</code>)', ref: 'PR #3', href: 'https://github.com/lufo-336/under-the-sun/pull/3', stato: 'fatto' },
          { date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Guida al dataset v1.1 → v1.3, data dictionary v1, struttura pipeline Python e intestazioni CSV con seed <code>42</code> (<code>44ab791</code>, <code>6080a00</code>, <code>58c545a</code>, <code>e9f662e</code>)', ref: 'PR #8', href: 'https://github.com/lufo-336/under-the-sun/pull/8', stato: 'fatto' },
          { date: '19 nov', who: 'Francesco (@francescocolohan)', what: '15 segnalazioni, anagrafiche, meteo Open-Meteo, produzione, consumi provvisori e bolletta del campione giugno 2026 (<code>b63bb2b</code> → <code>93c43b4</code>)', ref: 'PR #8', href: 'https://github.com/lufo-336/under-the-sun/pull/8', stato: 'fatto' },
          { date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Guida v1.8, verbale del 9 luglio 2026 (id 7), <code>controlli.py</code> (123 controlli) e grafici in <code>data/notebook/</code> (<code>70c4e29</code>)', ref: 'PR #8', href: 'https://github.com/lufo-336/under-the-sun/pull/8', stato: 'fatto' },
          { date: '20 → 23 nov', who: 'Mirko (@mirkodivincenzo) · Luca (@lufo-336)', what: 'Approvazioni PR #8 (20 e 23 nov) e merge su <code>main</code> (<code>e0d80d0</code>): 13 dei 15 CSV di <code>data/esempi/</code> caricati in Postgres (gli altri 2 sono file di lavoro)', ref: 'PR #8', href: 'https://github.com/lufo-336/under-the-sun/pull/8', stato: 'fatto' },
          { date: '23 → 27 nov', who: 'Giuseppe (@ASTROBLAST25)', what: 'Seconda migrazione relazionale del DB (tabelle di riferimento, storico, trigger, indici e prove SQL/Python); approvata da Luca (@lufo-336) e unita il 27 nov (<code>bcfbc99</code>)', ref: 'PR #24', href: 'https://github.com/lufo-336/under-the-sun/pull/24', stato: 'fatto' },
          { date: '25 → 27 nov', who: 'Francesco (@francescocolohan)', what: 'Generatore del dataset completo di 2 anni (8 impianti, 240 soci, taratura PVGIS, consumi su profili ARERA, bollette, ripartizione), 282 segnalazioni, 8 verbali e guida v1.10; approvata da Luca (@lufo-336) e unita il 27 nov (<code>44ae898</code>). I CSV completi restano sul Drive', ref: 'PR #34', href: 'https://github.com/lufo-336/under-the-sun/pull/34', stato: 'fatto' },
          { date: '9 → 10 dic', who: 'Francesco (@francescocolohan)', what: 'Script di riferimento del simulatore (<code>data/batch/simulatore_riferimento.py</code>) e script dei numeri per la presentazione (<code>data/batch/numeri_presentazione.py</code>); approvata da Luca (@lufo-336) e unita il 10 dic (<code>8701134</code>)', ref: 'PR #48', href: 'https://github.com/lufo-336/under-the-sun/pull/48', stato: 'fatto' },
          { date: '9 → 13 dic', who: 'Giuseppe (@ASTROBLAST25)', what: 'Script di misura del prompt LLM (<code>data/batch/classifica_llm.py</code>, con prova in <code>prova_classifica_llm.py</code> e guida <code>README-llm.md</code>) e prompt v2 delle segnalazioni in <code>backend/prompts/</code>; approvata da Luca (@lufo-336), unita il 13 dic (<code>363aa6d</code>)', ref: 'PR #49', href: 'https://github.com/lufo-336/under-the-sun/pull/49', stato: 'fatto' },
          { date: 'Sprint 1', who: 'Francesco (@francescocolohan)', what: 'Prompt LLM definitivo, primi modelli e formule CER/simulatore', ref: 'Issue #19', href: 'https://github.com/lufo-336/under-the-sun/issues/19', stato: 'sprint1' }
        ]
      },
      table: {
        title: 'Le due configurazioni di genera.py (config.py)',
        headers: ['Voce', 'piccola · campione SAL 1 (su main)', 'completa · dataset SAL 2 (#18)'],
        rows: [
          ['Periodo', 'giugno 2026 · 720 ore', 'nov 2024 → ott 2026 · 17.520 ore (730 giorni)'],
          ['Impianti / Soci', '3 impianti (id 1–3) · 20 soci (14 famiglie, 4 imprese, 2 enti)', '8 impianti (950 kWp) · 240 soci (200 famiglie, 30 imprese, 10 enti)'],
          ['Volumi consumi', 'provvisori (2.700 / 15.000 / 40.000 kWh/anno)', 'profili mensili ARERA (Torino 2025)'],
          ['Resa PVGIS', '<code>k_impianto = 1</code> (senza taratura)', 'tarata su PVGIS 5.3 (2023)'],
          ['Anomalie', 'guasto fisso del 1° giugno 11–15 UTC (impianto 3)', 'guasto fisso + <code>guasto</code>, <code>stringa</code>, <code>sporcizia</code>, <code>neve</code>'],
          ['Cartella e file', '<code>data/esempi/</code> (15 CSV nel repo)', '<code>data/output/</code> (esclusa da Git) + <code>segnalazione_etichette.csv</code>']
        ]
      },
      choices: [
        {
          title: 'Seed dedicato per ogni entità',
          body: '<code>default_rng([42, 0, impianto_id])</code>, <code>default_rng([42, 1, socio_id])</code> e <code>default_rng([42, 2])</code> per l\'anagrafica: ogni impianto e socio ha il suo generatore (Faker <code>40.54.0</code> con seed 42).',
          why: 'Passare da 3 a 8 impianti o da 20 a 240 soci non altera i numeri dei primi elementi: campione e dataset completo restano coerenti.'
        },
        {
          title: 'Storia coerente per la demo',
          body: 'Il 1° giugno 2026 l\'impianto <em>Tetto scuola Pinerolo</em> si ferma (11:00–15:00 UTC, 442 kWh persi): anomalia, segnalazioni e verbale del 9 luglio 2026 coincidono.',
          why: 'Verificato automaticamente da <code>controlli.py</code> (123 controlli su formato, serie orarie, integrità, resa PVGIS, coerenza verbale e riproducibilità bit a bit).'
        },
        {
          title: 'Energia condivisa ora per ora (regola GSE)',
          body: 'Ogni ora <code>condivisa = min(immessa, prelevata)</code>, ripartita tra i soci attivi (<code>ts >= data_adesione</code>) in proporzione ai loro prelievi in quell\'ora; tariffa premio <code>0,130 €/kWh</code> + valorizzazione ARERA <code>0,008 €/kWh</code> e CO2 ISPRA <code>0,4133 kg/kWh</code>.',
          why: 'Chi sposta i consumi nelle ore di sole riceve più incentivo, dando base reale al simulatore.'
        }
      ],
      codeBlocks: [
        {
          file: 'data/generazione/genera.py · scrivi_csv (metà Python del contratto)',
          lang: 'python',
          code: `def scrivi_csv(df: pd.DataFrame, nome: str, cartella: Path) -> Path:
    """UTF-8 senza BOM, fine riga \\n su ogni OS, colonne identiche a Postgres."""
    attese = config.COLONNE[nome]
    if list(df.columns) != attese:
        raise ValueError(f"{nome}: colonne {list(df.columns)}, attese {attese}")
    cartella.mkdir(parents=True, exist_ok=True)
    percorso = cartella / f"{nome}.csv"
    df.to_csv(percorso, index=False, encoding="utf-8", lineterminator="\\n", na_rep="")
    return percorso`,
          note: '<strong>Nota:</strong> con <code>lineterminator="\\n"</code> e <code>data/.gitattributes</code> (<code>*.csv text eol=lf</code>) lo stesso CSV ha identico hash su Windows, macOS e Linux, e rispetta al 100% <code>HEADER match</code>.'
        },
        {
          file: 'data/generazione/config.py · seed per entità',
          lang: 'python',
          code: `SEED = 42

def rng_impianto(impianto_id: int) -> np.random.Generator:
    return np.random.default_rng([SEED, 0, impianto_id])

def rng_socio(socio_id: int) -> np.random.Generator:
    return np.random.default_rng([SEED, 1, socio_id])`,
          note: '<strong>Nota:</strong> con le versioni fissate in <code>data/requirements.txt</code>, due rilanci producono file identici bit per bit (verificato da <code>controlli.py</code>).'
        }
      ]
    },

    devops: {
      title: 'CI, DevOps e processo Git',
      subtitle: 'Su <code>main</code> ci sono <code>compose.yaml</code> (5 servizi: <code>db</code> Postgres 17, <code>migrate</code> dbmate, <code>seed</code>, <code>backend</code> Node 22 e <code>frontend</code> nginx su <code>http://localhost:8080</code> da PR #6, #9 e #46), la mappa (PR #21, #22, #26, #29), il deploy su GitHub Pages (<strong>PR #27</strong>, <code>.github/workflows/pages.yml</code>) e la <strong>CI</strong> (<strong>PR #10</strong>, <code>.github/workflows/ci.yml</code>, 3 job, estesa con frontend e proxy <code>/api/salute</code> nella PR #46). Dal 30 nov su <code>protezione-main</code> servono un\'approvazione e i check CI verdi per unire (Issue #11 chiusa; Issue #20 chiusa il 9 dic). Dal 13 dic su <code>main</code> l\'<strong>avvio con un comando</strong> (<strong>PR #47</strong>: script, Codespace e prova in CI su bash e PowerShell) e i check obbligatori passano da 3 a 5.',
      badges: [
        { cls: 'fatto', text: 'Compose (5 servizi, con frontend nginx :8080) e GitHub Pages (PR #27) su main' },
        { cls: 'fatto', text: 'CI su main (PR #10, #46, #47) · 5 check: backend, frontend, Compose, avvio demo bash e pwsh' },
        { cls: 'fatto', text: 'Check CI obbligatori dal 30 nov (#11) · 5 dal 13 dic · Issue #20 chiusa (9 dic)' },
        { cls: 'fatto', text: 'PR #47 unita (13 dic): avvio con un comando, Codespace e prova CI' }
      ],
      links: [
        { label: 'PR #46 (frontend in Compose, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/46' },
        { label: 'Guida: provare il portale ↗', href: 'https://github.com/lufo-336/under-the-sun/blob/main/docs/provare-il-portale.md', secondary: true },
        { label: 'PR #47 (avvio demo + Codespace, unita) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/47', secondary: true },
        { label: 'PR #10 (CI, su main) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/10', secondary: true },
        { label: 'PR #27 (Pages, su main) ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/27', secondary: true },
        { label: 'Mappa live su Pages ↗', href: 'https://lufo-336.github.io/under-the-sun/', secondary: true },
        { label: 'Issue #11 (chiusa) ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/11', secondary: true },
        { label: 'Issue #20 (chiusa 9 dic) ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/20', secondary: true }
      ],
      diagrams: [
        { id: 'devops', caption: 'Giro di una modifica e stato dei merge di fondazione' }
      ],
      fatto: {
        title: 'Già fatto in quest\'area',
        items: [
          { date: '16 → 23 nov', who: 'Luca (@lufo-336)', what: '<code>compose.yaml</code> con PostgreSQL 17, <code>migrate</code> (<code>dbmate:2.38.1</code>) e <code>seed</code> (profilo <code>strumenti</code>, 13 CSV in transazione)', ref: 'PR #6', href: 'https://github.com/lufo-336/under-the-sun/pull/6', stato: 'fatto' },
          { date: '23 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Servizio <code>backend</code> in <code>compose.yaml</code> con <code>Dockerfile</code> <code>node:22-alpine</code> e healthcheck <code>/api/salute</code>', ref: 'PR #9', href: 'https://github.com/lufo-336/under-the-sun/pull/9', stato: 'fatto' },
          { date: '23 nov', who: 'Luca (@lufo-336)', what: 'Mappa interattiva D2 (<code>docs/mappa/</code>, script <code>compila.sh</code>) pubblicata e aggiornata con storico GitHub e barra rapida', ref: 'PR #21 · #22 · #26', href: 'https://github.com/lufo-336/under-the-sun/pull/26', stato: 'fatto' },
          { date: '23 nov', who: 'Luca (@lufo-336)', what: 'Workflow <code>.github/workflows/pages.yml</code> unito su <code>main</code> (<code>ac7e13b</code>) per pubblicare la mappa D2 su GitHub Pages', ref: 'PR #27', href: 'https://github.com/lufo-336/under-the-sun/pull/27', stato: 'fatto' },
          { date: '25 nov', who: 'Luca (@lufo-336)', what: 'Mappa web animata (questa pagina) al posto degli SVG statici: <code>pages.yml</code> pubblica <code>docs/mappa/out/</code>', ref: 'PR #29', href: 'https://github.com/lufo-336/under-the-sun/pull/29', stato: 'fatto' },
          { date: '23 → 27 nov', who: 'Luca (@lufo-336)', what: 'Workflow <code>.github/workflows/ci.yml</code> (3 job: backend, frontend, Compose + seed, +126 righe); approvato da Mirko (@mirkodivincenzo) e unito su <code>main</code> il 27 nov (<code>f8c2b71</code>)', ref: 'PR #10', href: 'https://github.com/lufo-336/under-the-sun/pull/10', stato: 'fatto' },
          { date: '30 nov', who: 'Luca (@lufo-336)', what: 'Ruleset <code>protezione-main</code>: per unire servono un\'approvazione e i 3 check CI verdi; chiusa la Issue #11', ref: 'Issue #11', href: 'https://github.com/lufo-336/under-the-sun/issues/11', stato: 'fatto' },
          { date: '27 nov → 14 dic', who: 'Luca (@lufo-336)', what: 'Mappa aggiornata passo passo: stato al 27 nov (PR #33), al 3 dic (PR #39), al 10 e al 14 dic (PR #51)', ref: 'PR #33 · #39 · #51', href: 'https://github.com/lufo-336/under-the-sun/pull/39', stato: 'fatto' },
          { date: '27 nov → 9 dic', who: 'Geoffrey (@geoffreyagwasim)', what: 'Review PR #10 (CI) e prova pratica PR #23; Issue #20 chiusa il 9 dic con la PR #46', ref: 'Issue #20', href: 'https://github.com/lufo-336/under-the-sun/issues/20', stato: 'fatto' },
          { date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Servizio <code>frontend</code> in <code>compose.yaml</code> su <code>http://localhost:8080</code> (<code>FRONTEND_PORT</code>) con <code>frontend/Dockerfile</code> multi-stage (<code>node:22-alpine</code> → <code>nginx:1.27-alpine</code>), <code>frontend/nginx.conf</code> (SPA + proxy <code>/api</code>), healthcheck e <code>depends_on</code> dal backend sano; smoke test pagina e <code>/api/salute</code> in CI. Approvata da Luca (@lufo-336), unita il 9 dic (<code>c7ab262</code>), chiude #20', ref: 'PR #46', href: 'https://github.com/lufo-336/under-the-sun/pull/46', stato: 'fatto' },
          { date: '9 dic', who: 'Luca (@lufo-336)', what: 'Avvio del portale con un comando (<code>avvia-demo.sh</code>, <code>avvia-demo.ps1</code>), Codespace con <code>.devcontainer/</code>, guida <code>docs/provare-il-portale.md</code> e prova in CI su bash e PowerShell; approvata da Stefano (@stefanospadaccini-888), unita il 13 dic (<code>53eeb24</code>)', ref: 'PR #47', href: 'https://github.com/lufo-336/under-the-sun/pull/47', stato: 'fatto' },
          { date: '13 dic', who: 'Luca (@lufo-336)', what: 'Ruleset <code>protezione-main</code>: i check obbligatori passano da 3 a 5 con «Avvio demo (bash)» e «Avvio demo (pwsh)»', ref: 'PR #47', href: 'https://github.com/lufo-336/under-the-sun/pull/47', stato: 'fatto' }
        ]
      },
      table: {
        title: 'Workflow CI e deploy GitHub Pages (entrambi su main)',
        headers: ['Job / Workflow', 'Cosa verifica / esegue', 'Stato e nota tecnica'],
        rows: [
          ['<strong>Pubblica mappa D2</strong> (<code>pages.yml</code>)', 'Deploy di <code>docs/mappa/out/index/</code> su <code>lufo-336.github.io/under-the-sun/</code>', '<span class="badge fatto">Su main</span> · PR #27 (<code>actions/deploy-pages@v4</code>)'],
          ['<strong>Backend (test)</strong> (<code>ci.yml</code>)', 'Node 22 · <code>npm ci</code> · lint · <code>npm test</code> (9 test)', '<span class="badge fatto">Su main (PR #10)</span> · salta pulitamente se <code>backend/</code> manca'],
          ['<strong>Frontend (lint e build)</strong> (<code>ci.yml</code>)', 'Node 22 · <code>npm ci</code> · <code>oxlint</code> · <code>vite build</code>', '<span class="badge fatto">Su main (PR #10)</span> · intercetta lockfile rotti e import case-sensitive'],
          ['<strong>Database, seed e Compose</strong> (<code>ci.yml</code>)', '<code>up --build</code> (backend + frontend) · <code>seed</code> 13 CSV · <code>crea-utenti</code> · verifica pagina e proxy <code>/api/salute</code>', '<span class="badge fatto">Su main (PR #10 · #46)</span> · verifica contratto schema ↔ CSV e stack completo; <code>down -v</code>'],
          ['<strong>Avvio demo (bash · pwsh)</strong> (<code>ci.yml</code>)', 'Prova <code>avvia-demo.sh</code> su Linux e <code>avvia-demo.ps1</code> su PowerShell, come chi prova il portale da zero', '<span class="badge fatto">Su main (PR #47)</span> · obbligatori su <code>protezione-main</code> dal 13 dic']
        ]
      },
      choices: [
        {
          title: 'Compose a 5 servizi su main (con frontend nginx)',
          body: '<code>compose.yaml</code> orchestra <code>db</code> (<code>postgres:17</code>), <code>migrate</code> (<code>dbmate:2.38.1</code>), <code>seed</code> (profilo <code>strumenti</code>), <code>backend</code> (Node 22, porta <code>127.0.0.1:3000</code>) e <code>frontend</code> (<code>nginx:1.27-alpine</code> su <code>http://localhost:8080</code>, <code>FRONTEND_PORT</code>, proxy <code>/api</code> al backend, healthcheck e <code>depends_on</code> dal backend sano, PR #46).',
          why: 'Chiunque avvia DB, API e portale con un solo comando; le porte su <code>127.0.0.1</code> evitano esposizioni involontarie in rete.'
        },
        {
          title: 'La CI prova il contratto dati, non solo la build',
          body: 'Nella CI (PR #10, su <code>main</code>), il job integrazione avvia Postgres 17, applica le migrazioni e carica i 13 CSV reali con <code>HEADER match</code>.',
          why: 'Se una PR rompe l\'allineamento tra schema SQL e CSV, il controllo fallisce prima del merge.'
        },
        {
          title: 'La CI non sostituisce la prova umana',
          body: '<code>ci.yml</code> usa <code>permissions: contents: read</code> e <code>concurrency</code>; <strong>Geoffrey (@geoffreyagwasim)</strong> esegue poi il giro manuale end-to-end sulle PR (Issue #20 chiusa il 9 dic).',
          why: 'I test automatici verificano build e contratto, la prova pratica verifica l\'interfaccia dal vivo.'
        }
      ],
      codeBlocks: [
        {
          file: '.github/workflows/ci.yml · estratto dalla PR #10 (su main)',
          lang: 'yaml',
          code: `- name: Avvia stack completo (database, migrazioni e backend)
  if: steps.presente.outputs.compose == 'true' && steps.presente.outputs.backend == 'true'
  run: docker compose up -d --build --wait backend

- name: Carica i CSV di esempio (controllo contratto schema <-> dati)
  if: steps.presente.outputs.compose == 'true' && steps.presente.outputs.csv == 'true'
  run: docker compose run --rm seed

- name: Crea account di prova e verifica /api/salute
  if: steps.presente.outputs.compose == 'true' && steps.presente.outputs.backend == 'true'
  run: |
    docker compose exec -T backend npm run crea-utenti
    curl --fail --silent --show-error --retry 5 --retry-delay 2 --retry-all-errors http://127.0.0.1:3000/api/salute`,
          note: '<strong>Nota:</strong> estratto da PR #10 (su main); si usa <code>--wait backend</code> (non <code>--wait</code> su tutto) perché <code>migrate</code> è un container one-shot che esce con 0.'
        }
      ]
    },

    sprint1: {
      title: 'Piano Sprint 1 · Primo percorso completo (23 nov → 4 dic)',
      subtitle: '<strong>Stato al 14 dicembre 2026 · obiettivo della tappa di ven 4 dic</strong> (il SAL col cliente passa a gennaio 2027): un socio accede con login reale, vede la dashboard con dati veri dal DB e invia una segnalazione classificata dall\'LLM (US-01, US-02, US-05). <strong>Il percorso completo è su main</strong> (backend, frontend dalla PR #31 e frontend in Compose dalla PR #46, che chiude #20); delle 11 Issue dello Sprint 1 ne resta aperta <strong>solo una (#19)</strong>.',
      badges: [
        { cls: 'fatto', text: 'Su main: CI, login, verbali, area socio, dataset 2 anni, DB relazionale, segnalazioni LLM, Compose frontend' },
        { cls: 'fatto', text: 'Unite: #38 · #31 · #41 · #42 · #46 (chiude #20) · #48 · #47 · #49 · #50' },
        { cls: 'sprint1', text: '11 Issue · 10 chiuse · aperta solo #19 (dati)' },
        { cls: 'sprint2', text: 'Tappa interna: ven 4 dic · SAL col cliente a gennaio 2027' }
      ],
      links: [
        { label: 'Milestone Sprint 1 su GitHub ↗', href: 'https://github.com/lufo-336/under-the-sun/milestone/1' },
        { label: 'Storico GitHub →', internal: 'storico', secondary: true }
      ],
      diagrams: [
        { id: 'sprint1', caption: 'Grafo delle dipendenze delle 11 Issue (clicca un blocco per aprire la Issue su GitHub)' }
      ],
      table: {
        title: 'Stato delle 11 Issue al 14 dic',
        headers: ['Issue', 'Responsabile', 'PR collegata', 'Stato'],
        rows: [
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/11" target="_blank" rel="noopener">#11</a> · Merge di base (#6, #8, #9, #10) e check CI su main', 'Luca (@lufo-336)', '<a href="https://github.com/lufo-336/under-the-sun/pull/10" target="_blank" rel="noopener">PR #10</a> (unita 27 nov) · check obbligatori dal 30 nov', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/12" target="_blank" rel="noopener">#12</a> · Riunire wireframe e restyling allineati al contratto API', 'Mirko (@mirkodivincenzo)', '<a href="https://github.com/lufo-336/under-the-sun/pull/23" target="_blank" rel="noopener">PR #23</a> (unita 25 nov)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/13" target="_blank" rel="noopener">#13</a> · [US-01] Frontend: login reale JWT e gestione errori', 'Mirko (@mirkodivincenzo)', '<a href="https://github.com/lufo-336/under-the-sun/pull/23" target="_blank" rel="noopener">PR #23</a> (unita 25 nov)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/14" target="_blank" rel="noopener">#14</a> · [US-02] Backend: endpoint area socio (riepilogo e consumi)', 'Stefano (@stefanospadaccini-888)', '<a href="https://github.com/lufo-336/under-the-sun/pull/32" target="_blank" rel="noopener">PR #32</a>, <a href="https://github.com/lufo-336/under-the-sun/pull/36" target="_blank" rel="noopener">#36</a>, <a href="https://github.com/lufo-336/under-the-sun/pull/37" target="_blank" rel="noopener">#37</a> (unite 30 nov e 2 dic)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/15" target="_blank" rel="noopener">#15</a> · [US-02] Frontend: dashboard socio collegata alle API reali', 'Mirko (@mirkodivincenzo)', '<a href="https://github.com/lufo-336/under-the-sun/pull/31" target="_blank" rel="noopener">PR #31</a> (unita 9 dic)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/16" target="_blank" rel="noopener">#16</a> · [US-05] Backend: segnalazioni socio con LLM e fallback', 'Luca (@lufo-336) · review Stefano (@stefanospadaccini-888)', '<a href="https://github.com/lufo-336/under-the-sun/pull/35" target="_blank" rel="noopener">PR #35</a> (unita 3 dic) · <a href="https://github.com/lufo-336/under-the-sun/pull/38" target="_blank" rel="noopener">PR #38</a> (unita 7 dic)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/17" target="_blank" rel="noopener">#17</a> · [US-05] Frontend: invio e storico segnalazioni socio', 'Mirko (@mirkodivincenzo)', '<a href="https://github.com/lufo-336/under-the-sun/pull/31" target="_blank" rel="noopener">PR #31</a> (unita 9 dic)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/18" target="_blank" rel="noopener">#18</a> · [Dati] Dataset completo di 2 anni (seed fisso e compatibilità)', 'Francesco (@francescocolohan)', '<a href="https://github.com/lufo-336/under-the-sun/pull/34" target="_blank" rel="noopener">PR #34</a> (unita 27 nov)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/19" target="_blank" rel="noopener">#19</a> · [Dati] 200-300 segnalazioni etichettate, prompt LLM e formule', 'Francesco (@francescocolohan)', '—', '<span class="badge sprint1">Aperta</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/20" target="_blank" rel="noopener">#20</a> · [QA / DevOps] Review PR #10, prova PR #23 e frontend in Compose', 'Geoffrey (@geoffreyagwasim) · Mirko (@mirkodivincenzo)', '<a href="https://github.com/lufo-336/under-the-sun/pull/46" target="_blank" rel="noopener">PR #46</a> (unita 9 dic)', '<span class="badge fatto">Chiusa</span>'],
          ['<a href="https://github.com/lufo-336/under-the-sun/issues/25" target="_blank" rel="noopener">#25</a> · [US-14] Backend: endpoint verbali assemblee', 'Geoffrey (@geoffreyagwasim)', '<a href="https://github.com/lufo-336/under-the-sun/pull/28" target="_blank" rel="noopener">PR #28</a> (unita 27 nov)', '<span class="badge fatto">Chiusa</span>']
        ]
      },
      choicesTitle: 'Regole di lavoro dello Sprint 1',
      choices: [
        {
          title: 'Review entro 48 ore, zero conflitti',
          body: 'Chi apre una PR indica subito il revisore; una PR approvata si unisce lo stesso giorno, senza bypass.',
          why: 'Nello Sprint 0 il collo di bottiglia è stato far entrare il codice su <code>main</code>, non scriverlo.'
        },
        {
          title: 'Un responsabile chiaro per ogni Issue',
          body: 'Backend e frontend delle stesse storie sono separati (#14/#15, #16/#17), e Geoffrey (@geoffreyagwasim) ha compiti autonomi non bloccati (#20, #25).',
          why: 'Così nessuno lavora sugli stessi file di un altro né resta fermo senza sapere da dove partire.'
        },
        {
          title: 'Stato due volte a settimana',
          body: 'Lunedì e giovedì 3 righe sul gruppo (<em>fatto · prossimo · bloccato</em>). Il mini SAL col cliente del 27 nov si è svolto: l\'unica richiesta è stata tenere le segnalazioni dentro il portale.',
          why: 'Alimenta lo stato settimanale senza riunioni lunghe.'
        }
      ]
    },

    storico: {
      title: 'Storico del repository GitHub',
      subtitle: 'Linea temporale verticale di tutte le <strong>Pull Request</strong> di <code>lufo-336/under-the-sun</code> dal 6 novembre al 14 dicembre 2026: <strong>37 PR unite su main</strong>, <strong>3 chiuse senza merge</strong>.',
      badges: [
        { cls: 'fatto', text: '37 PR unite su main (fino alla #52)' },
        { cls: 'sprint2', text: '3 chiuse senza merge (#4, #5, #7)' }
      ],
      links: [
        { label: 'Tutte le PR su GitHub ↗', href: 'https://github.com/lufo-336/under-the-sun/pulls?q=is%3Apr' },
        { label: 'Milestone Sprint 1 (#11–#20, #25) ↗', href: 'https://github.com/lufo-336/under-the-sun/milestone/1', secondary: true }
      ],
      isTimeline: true,
      timeline: [
        {
          id: 'pr52',
          order: 40,
          date: '14 dic',
          pr: 'PR #52',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'README: guida breve per provare il portale, in alto',
          desc: 'Guida breve «Provare il portale» spostata in cima al <code>README.md</code>, con il rimando a <code>docs/provare-il-portale.md</code> (+26/−9 righe). Unita il 14 dic con bypass admin (27479a9).',
          files: [
            'README.md'
          ],
          commits: [
            { hash: '3967aca', date: '14 dic', who: 'Luca (@lufo-336)', what: 'README: guida breve per provare il portale, in alto' }
          ],
          links: [
            { label: 'Apri PR #52 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/52' }
          ]
        },
        {
          id: 'pr51',
          order: 39,
          date: '10 → 14 dic',
          pr: 'PR #51',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Mappa: stato al 14 dic (#46–#50 unite; #44 e #45 in revisione)',
          desc: 'Mappa portata allo stato del 10 dic e poi del 14 dic (+469/−225 righe in 10 file). Unita il 14 dic con bypass admin (ca91832); GitHub Pages aggiornato.',
          files: [
            'docs/mappa/'
          ],
          commits: [
            { hash: '998ca75', date: '10 dic', who: 'Luca (@lufo-336)', what: 'Mappa: stato al 10 dic (#46 e #48 unite; #44, #45, #47, #49, #50 in r…' },
            { hash: '32039ae', date: '13 dic', who: 'Luca (@lufo-336)', what: 'Merge branch \'main\' into docs/mappa-10dic' },
            { hash: 'd2027f2', date: '14 dic', who: 'Luca (@lufo-336)', what: 'Mappa: stato al 14 dic (#47, #49, #50 unite; 5 check obbligatori)' }
          ],
          links: [
            { label: 'Apri PR #51 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/51' }
          ]
        },
        {
          id: 'pr50',
          order: 38,
          date: '9 → 14 dic',
          pr: 'PR #50',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Luca (@lufo-336)',
          title: 'docs/api.md: regola della CO2 evitata (comunità e socio)',
          desc: 'Aggiornamento di <code>docs/api.md</code> con la regola della CO2 evitata della comunità (produzione totale × fattore ISPRA) e del socio (energia condivisa × fattore). Approvata da Stefano (@stefanospadaccini-888), unita il 14 dic (d573131).',
          review: '<strong>Approvazioni:</strong> approvata da Stefano (@stefanospadaccini-888), unita il 14 dic (d573131).',
          files: [
            'docs/api.md'
          ],
          commits: [
            { hash: '36870fe', date: '9 dic', who: 'Luca (@lufo-336)', what: 'api.md: regola della CO2 della comunità e del socio' },
            { hash: '2e546ca', date: '13 dic', who: 'Luca (@lufo-336)', what: 'Merge branch \'main\' into docs/co2-comunita' }
          ],
          links: [
            { label: 'Apri PR #50 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/50' }
          ]
        },
        {
          id: 'pr49',
          order: 37,
          date: '9 → 13 dic',
          pr: 'PR #49',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Giuseppe (@ASTROBLAST25)',
          title: 'Script di misura del prompt LLM e prompt v2 delle segnalazioni',
          desc: 'Script di misura del prompt LLM in <code>data/batch/classifica_llm.py</code> (con prova e guida) e prompt v2 delle segnalazioni in <code>backend/prompts/classifica-segnalazione.txt</code> (+1685/−11 righe in 5 file). Approvata da Luca (@lufo-336), unita il 13 dic (363aa6d).',
          review: '<strong>Approvazioni:</strong> approvata da Luca (@lufo-336), unita il 13 dic (363aa6d).',
          files: [
            'backend/prompts/classifica-segnalazione.txt',
            'data/batch/README-llm.md',
            'data/batch/classifica_llm.py',
            'data/batch/prompt/sintesi_sistema.md',
            'data/batch/prova_classifica_llm.py'
          ],
          commits: [
            { hash: 'a36cc87', date: '9 dic', who: 'Giuseppe (@ASTROBLAST25)', what: 'Aggiunge lo script che misura il prompt LLM del backend' },
            { hash: 'c2436e0', date: '9 dic', who: 'Giuseppe (@ASTROBLAST25)', what: 'Prompt v2: regole su urgenza, categoria e impianto del team dati' },
            { hash: '3a3066b', date: '10 dic', who: 'Giuseppe (@ASTROBLAST25)', what: 'Corregge lo script di misura dopo la review' }
          ],
          links: [
            { label: 'Apri PR #49 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/49' }
          ]
        },
        {
          id: 'pr47',
          order: 36,
          date: '9 → 13 dic',
          pr: 'PR #47',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Luca (@lufo-336)',
          title: 'Avvio del portale con un comando, Codespace e prova CI (bash e PowerShell)',
          desc: 'Avvio del portale con un comando tramite <code>avvia-demo.sh</code> e <code>avvia-demo.ps1</code>, configurazione Codespace con <code>.devcontainer/</code>, guida <code>docs/provare-il-portale.md</code> e prova in CI su bash e PowerShell (+462/−1 righe in 6 file). Approvata da Stefano (@stefanospadaccini-888), unita il 13 dic (53eeb24); dallo stesso giorno i due job «Avvio demo» sono check obbligatori su <code>main</code>.',
          review: '<strong>Approvazioni:</strong> approvata da Stefano (@stefanospadaccini-888), unita il 13 dic (53eeb24).',
          files: [
            '.devcontainer/devcontainer.json',
            '.github/workflows/ci.yml',
            'README.md',
            'avvia-demo.ps1',
            'avvia-demo.sh',
            'docs/provare-il-portale.md'
          ],
          commits: [
            { hash: 'b447c7c', date: '9 dic', who: 'Luca (@lufo-336)', what: 'Avvio del portale con un comando: script, Codespace e prova in CI' },
            { hash: 'b5b425d', date: '10 dic', who: 'Luca (@lufo-336)', what: 'Avvio: zip con percorso relativo, niente avviso .env, pipefail in CI' }
          ],
          links: [
            { label: 'Apri PR #47 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/47' }
          ]
        },
        {
          id: 'pr45',
          order: 35,
          date: '9 → 14 dic',
          pr: 'PR #45',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Mirko (@mirkodivincenzo)',
          title: 'Frontend: pagine Sprint 2 collegate alle API (simulatore, impianti, segnalazioni, KPI)',
          desc: 'Pagine Sprint 2 del frontend collegate alle API: simulatore, impianti e anomalie, coda delle segnalazioni, KPI della comunità (+769/−210 righe in 9 file). Anno predefinito 2026, con selettore 2026/2025 nei KPI e negli impianti. Approvata da Luca (@lufo-336), unita il 14 dic subito dopo la #44 (bb559ca).',
          review: '<strong>Approvazioni:</strong> approvata da Luca (@lufo-336), unita il 14 dic (bb559ca).',
          files: [
            'frontend/src/pages/admin/AdminKpiPage.jsx',
            'frontend/src/pages/operatore/OperatoreImpiantiPage.jsx',
            'frontend/src/pages/operatore/OperatoreSegnalazioniPage.jsx',
            'frontend/src/pages/socio/SocioSimulatorePage.jsx',
            'frontend/src/services/anomalieService.js',
            'frontend/src/services/comunitaService.js',
            'frontend/src/services/impiantiService.js',
            'frontend/src/services/segnalazioniService.js',
            'frontend/src/services/socioService.js'
          ],
          commits: [
            { hash: '2581464', date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Frontend: collega simulatore, impianti, segnalazioni e KPI alle API S…' },
            { hash: '6f6bd76', date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Merge remote-tracking branch \'origin/main\' into frontend/sprint2-coll…' },
            { hash: '29851fc', date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'fix(frontend): address PR 45 review feedback' },
            { hash: '158f892', date: '13 dic', who: 'Luca (@lufo-336)', what: 'Merge branch \'main\' into frontend/sprint2-collegamento' },
            { hash: 'c4fe833', date: '14 dic', who: 'Mirko (@mirkodivincenzo)', what: 'fix(frontend): usa il 2026 come anno demo' }
          ],
          links: [
            { label: 'Apri PR #45 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/45' }
          ]
        },
        {
          id: 'pr44',
          order: 34,
          date: '9 → 14 dic',
          pr: 'PR #44',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Mirko (@mirkodivincenzo)',
          title: 'Backend: endpoint Sprint 2 (impianti, anomalie, segnalazioni, comunità, soci, simulatore)',
          desc: 'Endpoint Sprint 2 del backend: impianti, anomalie, segnalazioni dell\'operatore, comunità, soci e simulatore (+1491/−25 righe in 24 file). Il simulatore segue la formula del team dati (<code>data/batch/simulatore_riferimento.py</code>), la CO2 della comunità è produzione × fattore, l\'anno predefinito è il 2026. Approvata da Luca (@lufo-336), unita il 14 dic (9cfee89).',
          review: '<strong>Approvazioni:</strong> approvata da Luca (@lufo-336), unita il 14 dic (9cfee89).',
          files: [
            'backend/src/app.js',
            'backend/src/paginazione.js',
            'backend/src/parametri.js',
            'backend/src/routes/anomalie.js',
            'backend/src/routes/comunita.js',
            'backend/src/routes/impianti.js',
            'backend/src/routes/me.js',
            'backend/src/routes/segnalazioni.js',
            'backend/src/routes/soci.js',
            'backend/src/servizi/anomalie.js',
            'backend/src/servizi/comunita.js',
            'backend/src/servizi/consumi.js',
            'backend/src/servizi/impianti.js',
            'backend/src/servizi/segnalazioni.js',
            'backend/src/servizi/simulazione.js',
            'backend/src/servizi/soci.js',
            'backend/test/anomalie.sql.test.js',
            'backend/test/comunita.sql.test.js',
            'backend/test/db-vero.js',
            'backend/test/impianti.sql.test.js',
            'backend/test/nuove-rotte.test.js',
            'backend/test/segnalazioni-operatore.sql.test.js',
            'backend/test/simulazione.sql.test.js',
            'backend/test/soci.sql.test.js'
          ],
          commits: [
            { hash: '8d6d395', date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Backend: endpoint Sprint 2 (impianti, anomalie, segnalazioni, comunit…' },
            { hash: '9d0c484', date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'fix(backend): filtra energia comunita per data_adesione e limita pagi…' },
            { hash: '10d69dd', date: '13 dic', who: 'Luca (@lufo-336)', what: 'Merge branch \'main\' into backend/sprint2-endpoints' },
            { hash: 'daf755f', date: '14 dic', who: 'Mirko (@mirkodivincenzo)', what: 'fix(backend): aggiorna simulatore e KPI comunità' }
          ],
          links: [
            { label: 'Apri PR #44 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/44' }
          ]
        },
        {
          id: 'pr48',
          order: 33,
          date: '10 dic',
          pr: 'PR #48',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Francesco (@francescocolohan)',
          title: 'Script di riferimento del simulatore e script dei numeri per la presentazione',
          desc: 'Script di riferimento del simulatore (<code>data/batch/simulatore_riferimento.py</code>) e script dei numeri per la presentazione (<code>data/batch/numeri_presentazione.py</code>). Approvata da Luca (@lufo-336), unita il 10 dic (8701134).',
          review: '<strong>Approvazioni:</strong> approvata da Luca (@lufo-336), unita il 10 dic (8701134).',
          files: [
            'data/batch/simulatore_riferimento.py',
            'data/batch/numeri_presentazione.py'
          ],
          commits: [
            { hash: '3c83a90', date: '9 dic', who: 'Francesco (@francescocolohan)', what: 'Aggiunge lo script di riferimento del simulatore e lo script dei nume…' }
          ],
          links: [
            { label: 'Apri PR #48 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/48' }
          ]
        },
        {
          id: 'pr46',
          order: 32,
          date: '9 dic',
          pr: 'PR #46',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Mirko (@mirkodivincenzo)',
          title: 'Compose: frontend in Docker (nginx + proxy /api) e smoke test in CI',
          desc: '<code>frontend/Dockerfile</code> multi-stage (<code>node:22-alpine</code> → <code>nginx:1.27-alpine</code>), <code>frontend/nginx.conf</code> (SPA con fallback su <code>index.html</code>, inoltro di <code>/api</code> al backend), servizio <code>frontend</code> in <code>compose.yaml</code> su <code>http://localhost:8080</code> (<code>FRONTEND_PORT</code>), healthcheck e <code>depends_on</code> dal backend sano; la CI (job «Database, seed e Compose») costruisce il frontend e verifica pagina e proxy <code>/api/salute</code>. Approvata da Luca (@lufo-336), unita il 9 dic (c7ab262); chiude la Issue #20.',
          review: '<strong>Approvazioni:</strong> approvata da Luca (@lufo-336), unita il 9 dic (c7ab262).',
          files: [
            'frontend/Dockerfile',
            'frontend/nginx.conf',
            'compose.yaml'
          ],
          commits: [
            { hash: '3708327', date: '9 dic', who: 'Mirko (@mirkodivincenzo)', what: 'Compose: aggiunge il frontend (nginx + proxy /api) e il check in CI' }
          ],
          links: [
            { label: 'Apri PR #46 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/46' },
            { label: 'Issue #20 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/20', secondary: true }
          ]
        },
        {
          id: 'pr43',
          order: 31.5,
          date: '9 dic',
          pr: 'PR #43',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Mappa: stato al 9 dic (PR #31, #38, #41, #42 unite; nessuna PR aperta)',
          desc: 'Mappa portata allo stato del 9 dic (+253/−144 righe in 7 file). Unita il 9 dic (33c80b7).',
          files: [
            'docs/mappa/'
          ],
          commits: [
            { hash: 'b001c80', date: '9 dic', who: 'Luca (@lufo-336)', what: 'Mappa: stato al 9 dic (PR #31, #38, #41, #42 unite; nessuna PR aperta)' }
          ],
          links: [
            { label: 'Apri PR #43 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/43' }
          ]
        },
        {
          id: 'pr42',
          order: 31,
          date: '7 → 9 dic',
          pr: 'PR #42',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Stefano (@stefanospadaccini-888)',
          title: 'Parametri: leggiId, controllo comune degli id nell\'URL (seguito della #28)',
          desc: 'Funzione comune <code>leggiId</code> in <code>backend/src/parametri.js</code> per gli id nell\'URL: solo cifre, da 1 al massimo di <code>integer</code>, altrimenti 400; usata da <code>GET /api/verbali/:id</code>. Branch backend/leggi-id (+53/−8 righe in 4 file). Approvata da Luca (@lufo-336), unita il 9 dic (cb50161).',
          files: [
            'backend/src/parametri.js',
            'backend/src/routes/verbali.js',
            'backend/test/api.test.js',
            'backend/test/parametri.test.js'
          ],
          commits: [
            { hash: '575e697', date: '7 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Parametri: leggiId, controllo comune degli id nell\'URL' },
            { hash: 'ab9dcfe', date: '7 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Verbali: GET /api/verbali/:id usa leggiId' }
          ],
          links: [
            { label: 'Apri PR #42 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/42' }
          ]
        },
        {
          id: 'pr41',
          order: 30,
          date: '7 → 9 dic',
          pr: 'PR #41',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Stefano (@stefanospadaccini-888)',
          title: 'Segnalazioni: massimo 5 invii all\'ora per socio, poi 429 (#40)',
          desc: 'Al massimo 5 segnalazioni all\'ora per socio (<code>SEGNALAZIONI_MAX_ORA</code>), poi 429 <code>TROPPE_RICHIESTE</code> con <code>Retry-After</code>, prima di salvare e di chiamare l\'LLM. Branch backend/limite-segnalazioni (+167/−8 righe in 12 file). Approvata da Luca (@lufo-336), unita il 9 dic (87b30d7), chiude #40.',
          files: [
            '.env.example',
            'backend/src/config.js',
            'backend/src/errori.js',
            'backend/src/routes/me.js',
            'backend/src/servizi/segnalazioni.js',
            'backend/test/api.test.js',
            'backend/test/llm-client.test.js',
            'backend/test/segnalazioni.sql.test.js',
            'backend/test/segnalazioni.test.js',
            'compose.yaml',
            'docs/api.md',
            'docs/llm.md'
          ],
          commits: [
            { hash: '899c49b', date: '7 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Config: SEGNALAZIONI_MAX_ORA, segnalazioni per socio in un\'ora (#40)' },
            { hash: 'c9bfdee', date: '7 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Errori: troppeRichieste (429 TROPPE_RICHIESTE) con Retry-After (#40)' },
            { hash: 'f5c5037', date: '7 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Segnalazioni: massimo SEGNALAZIONI_MAX_ORA invii per socio in un\'ora (#40)' },
            { hash: 'bf31812', date: '7 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Documentazione del limite di segnalazioni: api.md e llm.md (#40)' }
          ],
          links: [
            { label: 'Apri PR #41 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/41' },
            { label: 'Issue #40 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/40', secondary: true }
          ]
        },
        {
          id: 'pr39',
          order: 29,
          date: '3 dic',
          pr: 'PR #39',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Mappa: stato al 3 dic (area socio, lista impianti, dataset, DB relazionale e segnalazioni LLM)',
          desc: 'Mappa (questa pagina) aggiornata allo stato del 3 dic: area socio, lista impianti, dataset completo, DB relazionale e segnalazioni LLM. Branch docs/mappa-stato-3-dic (+665/−353 righe in 16 file), unita il 3 dic (06562c3).',
          files: [
            'docs/mappa/d2/backend.d2',
            'docs/mappa/d2/database.d2',
            'docs/mappa/d2/devops.d2',
            'docs/mappa/d2/flusso_llm.d2',
            'docs/mappa/d2/frontend.d2',
            'docs/mappa/d2/generale.d2',
            'docs/mappa/d2/sprint1.d2',
            'docs/mappa/out/contenuti.js',
            'docs/mappa/out/svg-bundle.js',
            'docs/mappa/out/svg/backend.svg',
            'docs/mappa/out/svg/database.svg',
            'docs/mappa/out/svg/devops.svg',
            'docs/mappa/out/svg/flusso_llm.svg',
            'docs/mappa/out/svg/frontend.svg',
            'docs/mappa/out/svg/generale.svg',
            'docs/mappa/out/svg/sprint1.svg'
          ],
          commits: [
            { hash: 'bf988d5', date: '3 dic', who: 'Luca (@lufo-336)', what: 'Mappa: stato al 3 dic (area socio, dataset, DB relazionale e segnalazioni LLM)' },
            { hash: 'be8f8fd', date: '3 dic', who: 'Luca (@lufo-336)', what: 'Mappa: PR #30 unita (22 unite, 2 in revisione)' }
          ],
          links: [
            { label: 'Apri PR #39 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/39' }
          ]
        },

        {
          id: 'pr38',
          order: 28,
          date: '3 → 7 dic',
          pr: 'PR #38',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Segnalazioni: Gemini come fornitore e classificazione in sottofondo',
          desc: 'Fornitore LLM predefinito Gemini (<code>gemini-3.5-flash-lite</code>, endpoint compatibile OpenAI) al posto di Mistral, nuova variabile <code>LLM_REASONING_EFFORT</code>; il <code>POST</code> salva e risponde subito, la classificazione arriva dopo in sottofondo con lo stesso <code>UPDATE</code> del recupero. 112 test, branch backend/llm-gemini (+334/−122 righe in 15 file). Approvata da Stefano (@stefanospadaccini-888), unita il 7 dic (9cc14e2).',
          files: [
            '.env.example',
            'README.md',
            'backend/README.md',
            'backend/src/config.js',
            'backend/src/server.js',
            'backend/src/servizi/llm/client.js',
            'backend/src/servizi/recupero.js',
            'backend/src/servizi/segnalazioni.js',
            'backend/test/db-vero.js',
            'backend/test/llm-client.test.js',
            'backend/test/segnalazioni.sql.test.js',
            'backend/test/segnalazioni.test.js',
            'compose.yaml',
            'docs/api.md',
            'docs/llm.md'
          ],
          commits: [
            { hash: '72f9102', date: '3 dic', who: 'Luca (@lufo-336)', what: 'LLM: Gemini come fornitore predefinito e LLM_REASONING_EFFORT' },
            { hash: '0892920', date: '3 dic', who: 'Luca (@lufo-336)', what: 'Segnalazioni: classificazione in sottofondo dopo il salvataggio (#17)' }
          ],
          links: [
            { label: 'Apri PR #38 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/38' },
            { label: 'Issue #17 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/17', secondary: true }
          ]
        },
        {
          id: 'pr37',
          order: 27,
          date: '1 → 2 dic',
          pr: 'PR #37',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Stefano (@stefanospadaccini-888)',
          title: 'Aggiunge GET /api/me/consumi: consumi reali e previsti del socio (#14)',
          desc: 'Serie dei consumi reali e previsti del socio con controllo dei parametri, test su PostgreSQL vero (PGlite) e documentazione su branch backend/me-consumi (+386/−7 righe in 11 file). Approvata da Luca (@lufo-336), unita il 2 dic (ce67675).',
          files: [
            'backend/package-lock.json',
            'backend/package.json',
            'backend/src/routes/me.js',
            'backend/src/servizi/consumi.js',
            'backend/src/servizi/riepilogo.js',
            'backend/test/consumi.sql.test.js',
            'backend/test/consumi.test.js',
            'backend/test/db-vero.js',
            'backend/test/me.test.js',
            'backend/test/riepilogo.sql.test.js',
            'docs/api.md'
          ],
          commits: [
            { hash: 'd1fa3b1', date: '1 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Consumi del socio: lettura e controllo dei parametri (#14)' },
            { hash: 'c3b9549', date: '1 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'GET /api/me/consumi: serie dei consumi reali e previsti del socio (#14)' },
            { hash: '3dc1e13', date: '1 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'docs: regole dei parametri e della risposta di /api/me/consumi' }
          ],
          links: [
            { label: 'Apri PR #37 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/37' },
            { label: 'Issue #14 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/14', secondary: true }
          ]
        },
        {
          id: 'pr36',
          order: 26,
          date: '1 → 2 dic',
          pr: 'PR #36',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Stefano (@stefanospadaccini-888)',
          title: 'Riepilogo socio: conta i consumi solo dalla data di adesione (#14)',
          desc: 'Il riepilogo annuale parte dalla <code>data_adesione</code> del socio; primi test su PostgreSQL vero con PGlite (<code>test/db-vero.js</code>), su branch backend/riepilogo-adesione (+124/−7 righe in 6 file). Approvata da Luca (@lufo-336), unita il 2 dic (4016fad).',
          files: [
            'backend/package-lock.json',
            'backend/package.json',
            'backend/src/servizi/riepilogo.js',
            'backend/test/db-vero.js',
            'backend/test/riepilogo.sql.test.js',
            'docs/api.md'
          ],
          commits: [
            { hash: 'e4eb623', date: '1 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Riepilogo: conta i consumi solo dalla data di adesione del socio' },
            { hash: 'de03942', date: '1 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Documenta in api.md che kwh_consumati parte dalla data di adesione' },
            { hash: '6e4418a', date: '1 dic', who: 'Stefano (@stefanospadaccini-888)', what: 'Test del riepilogo su PostgreSQL vero con PGlite (socio che aderisce a metà anno)' }
          ],
          links: [
            { label: 'Apri PR #36 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/36' },
            { label: 'Issue #14 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/14', secondary: true }
          ]
        },
        {
          id: 'pr35',
          order: 25,
          date: '30 nov → 3 dic',
          pr: 'PR #35',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Segnalazioni classificate dall\'LLM: modulo, endpoint e migrazione (#16)',
          desc: 'Modulo LLM su due strati (trasporto <code>completa()</code> con fornitori <code>openai</code> e <code>finto</code>, caso d\'uso <code>classificaSegnalazione()</code>), filtro dei dati personali, <code>GET</code>/<code>POST /api/me/segnalazioni</code>, migrazione dello storico, comando <code>npm run classifica</code> e <code>docs/llm.md</code>; 106 test, su branch backend/segnalazioni-llm (+2460/−12 righe in 27 file). Approvata da Stefano (@stefanospadaccini-888), unita il 3 dic (aaf6f2b); chiude la Issue #16.',
          files: [
            '.env.example',
            'README.md',
            'backend/Dockerfile',
            'backend/README.md',
            'backend/package.json',
            'backend/prompts/classifica-segnalazione.txt',
            'backend/scripts/classifica-segnalazioni.js',
            'backend/src/app.js',
            'backend/src/config.js',
            'backend/src/errori.js',
            'backend/src/routes/me.js',
            'backend/src/server.js',
            'backend/src/servizi/llm/classifica.js',
            'backend/src/servizi/llm/client.js',
            'backend/src/servizi/llm/finto.js',
            'backend/src/servizi/llm/maschera.js',
            'backend/src/servizi/recupero.js',
            'backend/src/servizi/segnalazioni.js',
            'backend/test/llm-classifica.test.js',
            'backend/test/llm-client.test.js',
            'backend/test/recupero.test.js',
            'backend/test/segnalazioni.sql.test.js',
            'backend/test/segnalazioni.test.js',
            'compose.yaml',
            'db/migrations/20261130090000_storico_ignora_classificazione.sql',
            'docs/api.md',
            'docs/llm.md'
          ],
          commits: [
            { hash: 'bb25eba', date: '2 dic', who: 'Luca (@lufo-336)', what: 'Modulo LLM: configurazione, client OpenAI-compatibile e fornitore finto' },
            { hash: '97cdd26', date: '2 dic', who: 'Luca (@lufo-336)', what: 'Classificazione delle segnalazioni: prompt v0, maschera dei dati personali' },
            { hash: 'daf6f5a', date: '2 dic', who: 'Luca (@lufo-336)', what: 'GET e POST /api/me/segnalazioni con classificazione LLM' },
            { hash: '279b1ed', date: '2 dic', who: 'Luca (@lufo-336)', what: 'Storico delle segnalazioni: non registra la prima classificazione automatica' },
            { hash: '6c9b661', date: '2 dic', who: 'Luca (@lufo-336)', what: 'Comando npm run classifica per le segnalazioni senza classificazione' },
            { hash: '213a50c', date: '2 dic', who: 'Luca (@lufo-336)', what: 'Documentazione dell\'LLM: docs/llm.md, api.md e README (#16)' },
            { hash: '59fea08', date: '2 dic', who: 'Luca (@lufo-336)', what: 'Test delle query delle segnalazioni su PostgreSQL vero (PGlite) (#16)' },
            { hash: 'aa2ceb0', date: '3 dic', who: 'Luca (@lufo-336)', what: 'Segnalazioni: telefoni con la barra e tetto all\'attesa del recupero' }
          ],
          links: [
            { label: 'Apri PR #35 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/35' },
            { label: 'Issue #16 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/16', secondary: true }
          ]
        },
        {
          id: 'pr34',
          order: 24,
          date: '25 → 27 nov',
          pr: 'PR #34',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Francesco (@francescocolohan)',
          title: 'Dataset completo v1: generatore per 2 anni, 8 impianti e 240 soci (Issue #18)',
          desc: 'Generatore Python con seed fisso (PVGIS, meteo, consumi tarati su ARERA, bollette, ripartizione), testi di 282 segnalazioni e 8 verbali, guida v1.10, su branch dati/dataset-completo (+2935/−142 righe in 25 file). Il dataset completo resta fuori dal repo (zip sul Drive). Approvata da Luca (@lufo-336), unita il 27 nov (44ae898).',
          files: [
            'data/GUIDA-DATASET.md',
            'data/data-dictionary.md',
            'data/generazione/config.py',
            'data/generazione/consumi.py',
            'data/generazione/controlli.py',
            'data/generazione/derivate.py',
            'data/generazione/genera.py',
            'data/generazione/meteo.py',
            'data/generazione/produzione.py',
            'data/generazione/pvgis.py',
            'data/generazione/testi.py',
            'data/notebook/ (5 grafici .png)',
            'data/testi/segnalazioni_sorgente.csv',
            'data/testi/verbali/ (8 verbali .md)'
          ],
          commits: [
            { hash: '106bdc4', date: '25 nov', who: 'Francesco (@francescocolohan)', what: 'Guida dataset v1.9: calendario scolastico 2024/25, condivisione su Drive' },
            { hash: 'a604820', date: '26 nov', who: 'Francesco (@francescocolohan)', what: 'Dataset completo, parte 1: taratura PVGIS, anomalie e controlli' },
            { hash: '97722ee', date: '27 nov', who: 'Francesco (@francescocolohan)', what: 'Dataset completo, parte 2: consumi calibrati su ARERA e bollette' },
            { hash: 'c45b144', date: '27 nov', who: 'Francesco (@francescocolohan)', what: 'Guida dataset v1.10 e testi delle segnalazioni' },
            { hash: 'ddc97e8', date: '27 nov', who: 'Francesco (@francescocolohan)', what: 'Dataset completo, parte 3a: tabelle calcolate, ripartizione e riepiloghi' },
            { hash: '2140cdb', date: '27 nov', who: 'Francesco (@francescocolohan)', what: 'Verbali delle 8 assemblee, due testi corretti, guida v1.10 aggiornata' },
            { hash: '384c4a3', date: '27 nov', who: 'Francesco (@francescocolohan)', what: 'Dataset completo, parte 3b: segnalazioni, etichette e verbali dai testi' }
          ],
          links: [
            { label: 'Apri PR #34 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/34' },
            { label: 'Issue #18 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/18', secondary: true }
          ]
        },
        {
          id: 'pr33',
          order: 23,
          date: '27 nov',
          pr: 'PR #33',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Mappa: stato al 27 nov (PR #10, #23 e #28 unite; #30, #31 e #32 in revisione)',
          desc: 'Aggiornamento della mappa web: 5 diagrammi D2, contenuti e SVG ricompilati (+391/−258 righe in 12 file). Prima PR passata dalla CI (3/3 verdi), unita il 27 nov (b01ccd6).',
          files: [
            'docs/mappa/d2/ (backend, devops, frontend, generale, sprint1)',
            'docs/mappa/out/contenuti.js',
            'docs/mappa/out/svg-bundle.js',
            'docs/mappa/out/svg/ (5 SVG)'
          ],
          commits: [
            { hash: '8f08be6', date: '27 nov', who: 'Luca (@lufo-336)', what: 'Mappa: stato al 27 nov (PR #10, #23 e #28 unite; #30, #31 e #32 in revisione)' }
          ],
          links: [
            { label: 'Apri PR #33 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/33' }
          ]
        },
        {
          id: 'pr32',
          order: 22,
          date: '25 → 30 nov',
          pr: 'PR #32',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Stefano (@stefanospadaccini-888)',
          title: 'Aggiunge GET /api/me/riepilogo per l\'area socio (US-02)',
          desc: 'Query del riepilogo annuale, rotta per il socio loggato, 12 test e documentazione su branch backend/me-riepilogo (+181 righe in 6 file). Approvata da Luca (@lufo-336), unita il 30 nov (0a0e019).',
          files: [
            'backend/README.md',
            'backend/src/app.js',
            'backend/src/routes/me.js',
            'backend/src/servizi/riepilogo.js',
            'backend/test/me.test.js',
            'docs/api.md'
          ],
          commits: [
            { hash: 'cf0a618', date: '25 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Aggiunge la query del riepilogo annuale di un socio' },
            { hash: '6cb6eeb', date: '25 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Aggiunge GET /api/me/riepilogo per il socio loggato (US-02)' },
            { hash: '36bcdcd', date: '25 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Aggiunge i test di GET /api/me/riepilogo' },
            { hash: 'a054fd0', date: '25 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Documenta GET /api/me/riepilogo: anno facoltativo e valori null' },
            { hash: 'ef31834', date: '27 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Merge di main nel branch (conflitto in app.js con la PR #28)' }
          ],
          links: [
            { label: 'Apri PR #32 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/32' },
            { label: 'Issue #14 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/14', secondary: true }
          ]
        },
        {
          id: 'pr31',
          order: 21,
          date: '25 nov → 9 dic',
          pr: 'PR #31',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Mirko (@mirkodivincenzo)',
          title: 'feat(frontend): collega la dashboard socio alle API con fallback demo',
          desc: 'Dashboard socio collegata a <code>/api/me/riepilogo</code> e <code>/api/me/consumi</code> (KPI e grafico caricati a parte; con «Ora» gli ultimi 7 giorni con dati), invio e storico delle segnalazioni e verbali dell\'admin dall\'API, su branch frontend/socio-dashboard-api (+429/−89 righe in 6 file). Approvata da Luca (@lufo-336), unita il 9 dic (0c14933). Chiude il lavoro di #15 e #17.',
          files: [
            'frontend/src/components/KpiCard.jsx',
            'frontend/src/pages/admin/AdminAssembleePage.jsx',
            'frontend/src/pages/socio/SocioDashboardPage.jsx',
            'frontend/src/pages/socio/SocioSegnalazioniPage.jsx',
            'frontend/src/services/socioService.js',
            'frontend/src/services/verbaliService.js'
          ],
          commits: [
            { hash: 'eaaf1cc', date: '25 nov', who: 'Mirko (@mirkodivincenzo)', what: 'feat(frontend): collega la dashboard socio alle API con fallback demo' },
            { hash: 'b21b18d', date: '27 nov', who: 'Mirko (@mirkodivincenzo)', what: 'fix(frontend): separa avviso demo grafico e mostra placeholder per KPI null' },
            { hash: '82a4c3c', date: '3 dic', who: 'Mirko (@mirkodivincenzo)', what: 'fix(frontend): address socio dashboard review' },
            { hash: 'b3ce4bf', date: '3 dic', who: 'Mirko (@mirkodivincenzo)', what: 'feat(frontend): load assembly minutes from API' },
            { hash: 'b9b80da', date: '9 dic', who: 'Luca (@lufo-336)', what: 'Dashboard socio: con «Ora» gli ultimi 7 giorni che hanno dati' }
          ],
          links: [
            { label: 'Apri PR #31 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/31' },
            { label: 'Issue #15 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/15', secondary: true },
            { label: 'Issue #17 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/17', secondary: true }
          ]
        },
        {
          id: 'pr30',
          order: 20,
          date: '25 nov → 3 dic',
          pr: 'PR #30',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Mirko (@mirkodivincenzo)',
          title: 'feat(frontend): collega la lista impianti a GET /api/impianti',
          desc: 'Lista impianti dell\'operatore collegata a GET /api/impianti, su branch frontend/api-impianti (+120/−6 righe in 2 file). Approvata da Luca (@lufo-336), unita il 3 dic (b665754).',
          files: [
            'frontend/src/pages/operatore/OperatoreImpiantiPage.jsx',
            'frontend/src/services/impiantiService.js'
          ],
          commits: [
            { hash: '0cf31d3', date: '25 nov', who: 'Mirko (@mirkodivincenzo)', what: 'feat(frontend): collega la lista impianti a GET /api/impianti' },
            { hash: '3737096', date: '27 nov', who: 'Mirko (@mirkodivincenzo)', what: 'fix(frontend): etichetta come dati di esempio grafico e anomalie mock' }
          ],
          links: [
            { label: 'Apri PR #30 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/30' }
          ]
        },
        {
          id: 'pr29',
          order: 19,
          date: '25 nov',
          pr: 'PR #29',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Mappa web animata al posto della mappa D2 statica (questa pagina)',
          desc: 'docs/mappa/ diventa una pagina web animata: 9 sorgenti D2 modulari, storico di tutte le PR con file e commit, blocchi «Già fatto» per area, tabella di stato dello Sprint 1; pages.yml pubblica docs/mappa/out/ (branch docs/mappa-web-animata).',
          files: [
            'docs/mappa/d2/generale.d2',
            'docs/mappa/out/contenuti.js',
            'docs/mappa/out/app.js',
            'docs/mappa/compila.sh',
            '.github/workflows/pages.yml',
            'docs/piano-di-progetto.md'
          ],
          commits: [
            { hash: '60b21e2', date: '25 nov', who: 'Luca (@lufo-336)', what: 'Sostituisce la mappa D2 statica con la mappa web animata e aggiorna storico e stato al 25 nov' },
            { hash: '5e0c209', date: '25 nov', who: 'Luca (@lufo-336)', what: 'Rigenera il PDF del piano di progetto col nuovo percorso della mappa' }
          ],
          links: [
            { label: 'Apri PR #29 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/29' }
          ]
        },
        {
          id: 'pr28',
          order: 18,
          date: '25 → 27 nov',
          pr: 'PR #28',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Geoffrey (@geoffreyagwasim)',
          title: 'Aggiunge GET /api/verbali e /api/verbali/:id (US-14)',
          desc: 'Nuove rotte per i verbali delle assemblee e relativi test su branch backend/verbali (+75 righe in 3 file). Approvata da Luca (@lufo-336), unita il 27 nov (99606de); chiude la Issue #25.',
          files: [
            'backend/src/app.js',
            'backend/src/routes/verbali.js',
            'backend/test/api.test.js'
          ],
          commits: [
            { hash: '971541a', date: '25 nov', who: 'Geoffrey (@geoffreyagwasim)', what: 'Aggiunge GET /api/verbali e /api/verbali/:id (US-14)' },
            { hash: '92ed0ff', date: '26 nov', who: 'Geoffrey (@geoffreyagwasim)', what: 'Fix validazione ID verbali' }
          ],
          links: [
            { label: 'Apri PR #28 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/28' },
            { label: 'Issue #25 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/25', secondary: true }
          ]
        },
        {
          id: 'pr23',
          order: 17,
          date: '23 → 25 nov',
          pr: 'PR #23',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Mirko (@mirkodivincenzo)',
          title: 'Frontend: collegare login JWT e protezione ruoli (US-01)',
          desc: 'Include la base di #4, #5 e #7 più proxy /api, ApiError, AuthContext, ProtectedRoute e logout su branch frontend/login-jwt (+4059 righe in 34 file, chiude #12 e #13). Approvata da Luca (@lufo-336), unita il 25 nov (387953b).',
          files: [
            'frontend/src/App.jsx',
            'frontend/src/components/ProtectedRoute.jsx',
            'frontend/src/components/UserBar.jsx',
            'frontend/src/context/AuthContext.jsx',
            'frontend/src/services/apiClient.js',
            'frontend/src/services/authService.js'
          ],
          commits: [
            { hash: '6710a4c', date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Inizializza progetto React + Vite con Router e Recharts' },
            { hash: '32f346c', date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Bozza wireframe interattivo delle 8 viste per ruolo' },
            { hash: '9d83256', date: '16 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Allinea mock al contratto API e sistema feedback' },
            { hash: '71811fd', date: '16 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Allinea ID numerici grafico impianti e score anomalie' },
            { hash: '3cbe968', date: '17 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Applica nuova UI responsive con Tailwind' },
            { hash: 'd5c537e', date: '23 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Integra restyling frontend e allinea contratto API' },
            { hash: '74c0096', date: '23 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Collega login JWT e protezione ruoli' },
            { hash: '450364e', date: '24 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Allinea credenziali demo e aggiunge logout (US-01)' }
          ],
          links: [
            { label: 'Apri PR #23 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/23' },
            { label: 'Issue #12 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/12', secondary: true },
            { label: 'Issue #13 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/13', secondary: true }
          ]
        },
        {
          id: 'pr5',
          order: 16,
          date: '15 → 24 nov',
          pr: 'PR #5',
          status: 'sprint2',
          statusLabel: 'Chiusa (inglobata in #23)',
          category: 'chiusa',
          author: 'Mirko (@mirkodivincenzo)',
          title: 'Bozza wireframe interattivo delle 8 viste per ruolo',
          desc: 'Branch frontend/wireframe (+3796 righe in 29 file) con le 8 viste per ruolo e il restyling integrato. Tutti i commit sono confluiti nella PR #23; chiusa il 24 novembre senza merge.',
          files: [
            'frontend/src/App.jsx',
            'frontend/src/components/AppLayout.jsx',
            'frontend/src/pages/auth/LoginPage.jsx',
            'frontend/src/pages/socio/SocioDashboardPage.jsx',
            'frontend/src/services/apiClient.js',
            'frontend/src/mocks/mockData.js'
          ],
          commits: [
            { hash: '6710a4c', date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Inizializza progetto React + Vite con Router e Recharts' },
            { hash: '32f346c', date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Bozza wireframe interattivo delle 8 viste per ruolo' },
            { hash: '9d83256', date: '16 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Allinea mock al contratto API e sistema feedback' },
            { hash: '71811fd', date: '16 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Allinea ID numerici grafico impianti e score anomalie' },
            { hash: '3cbe968', date: '17 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Applica nuova UI responsive con Tailwind' },
            { hash: 'd5c537e', date: '23 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Integra restyling frontend e allinea contratto API' }
          ],
          links: [
            { label: 'Apri PR #5 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/5' }
          ]
        },
        {
          id: 'pr27',
          order: 15,
          date: '23 nov',
          pr: 'PR #27',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Pubblica la mappa D2 su GitHub Pages',
          desc: 'Workflow .github/workflows/pages.yml con deploy automatico di docs/mappa/out/index/ su lufo-336.github.io/under-the-sun/ e link online in README e docs (merge ac7e13b, +41/-2 in 4 file).',
          files: [
            '.github/workflows/pages.yml',
            'README.md',
            'docs/architettura.md',
            'docs/mappa/README.md'
          ],
          commits: [
            { hash: '3718fef', date: '23 nov', who: 'Luca (@lufo-336)', what: 'Pubblica la mappa architettura D2 su GitHub Pages e aggiunge i link' }
          ],
          links: [
            { label: 'Apri PR #27 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/27' },
            { label: 'Sito live ↗', href: 'https://lufo-336.github.io/under-the-sun/', secondary: true }
          ]
        },
        {
          id: 'pr26',
          order: 14,
          date: '23 nov',
          pr: 'PR #26',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Piano Sprint 1 e mappa D2: compiti Geoffrey (#20, #25) e barra accesso rapido',
          desc: 'Assegnati a Geoffrey (@geoffreyagwasim) i compiti sulle Issue #20 e #25 e aggiunta barra 2×4 in cima a index.svg (merge 9396126, +563/-403 in 10 file).',
          files: [
            'README.md',
            'docs/piano-di-progetto.md',
            'docs/piano-di-progetto.pdf',
            'docs/mappa/README.md',
            'docs/mappa/architettura.d2',
            'docs/mappa/out/index/sprint1.svg'
          ],
          commits: [
            { hash: 'c5e4836', date: '23 nov', who: 'Luca (@lufo-336)', what: 'Aggiorna piano e mappa D2: task Geoffrey (#20, #25) e barra accesso rapido' }
          ],
          links: [
            { label: 'Apri PR #26 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/26' },
            { label: 'Issue #25 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/25', secondary: true }
          ]
        },
        {
          id: 'pr24',
          order: 13,
          date: '23 nov',
          pr: 'PR #24',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Giuseppe (@ASTROBLAST25)',
          title: 'Design relazionale del database: riferimenti, storico e indici (proposta)',
          desc: 'Proposta su branch dati/database-relazionale (+1041 righe in 4 file) di una seconda migrazione con tabelle di riferimento, tabelle storico/interventi, trigger, indici e script di prova SQL/Python. Provata su PostgreSQL 17 (migrazione, rollback, seed, 9 test backend); approvata da Luca (@lufo-336), unita il 27 nov (bcfbc99).',
          files: [
            'db/migrations/20261124090000_design_relazionale.sql',
            'db/prove/prova_design_relazionale.sql',
            'db/prove/verifica_riferimenti.py',
            'docs/database-relazionale.md'
          ],
          commits: [
            { hash: '1d11dde', date: '23 nov', who: 'Giuseppe (@ASTROBLAST25)', what: 'Aggiunge la migrazione relazionale e le prove dei vincoli' },
            { hash: '5e27421', date: '23 nov', who: 'Giuseppe (@ASTROBLAST25)', what: 'Documenta il design relazionale del database' },
            { hash: 'e2d2855', date: '27 nov', who: 'Luca (@lufo-336)', what: 'Merge di main nel branch' }
          ],
          links: [
            { label: 'Apri PR #24 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/24' }
          ]
        },
        {
          id: 'pr22',
          order: 12,
          date: '23 nov',
          pr: 'PR #22',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Documentazione aggiornata dopo il SAL 1: calendario, piano v0.2 e rimandi alla mappa',
          desc: 'Calendario aggiornato, piano v0.2, nota seed + down -v nel README, aggiornamento api.md/architettura.md e riallineamento mappa D2 ai merge #6, #8, #9 (merge cd20551, +1082/-492 in 16 file).',
          files: [
            'README.md',
            'docs/api.md',
            'docs/architettura.md',
            'docs/piano-di-progetto.md',
            'docs/team-dati.md',
            'docs/mappa/architettura.d2'
          ],
          commits: [
            { hash: 'd6dcdb9', date: '23 nov', who: 'Luca (@lufo-336)', what: 'Aggiorna documentazione: calendario dopo il SAL 1 e rimandi alla mappa' },
            { hash: '85487b1', date: '23 nov', who: 'Luca (@lufo-336)', what: 'Allinea branch docs/mappa-architettura con origin/main' },
            { hash: '9315c32', date: '23 nov', who: 'Luca (@lufo-336)', what: 'Riallinea docs e mappa D2 ai merge #6, #8, #9 e aggiunge la pagina storico' }
          ],
          links: [
            { label: 'Apri PR #22 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/22' }
          ]
        },
        {
          id: 'pr21',
          order: 11,
          date: '23 nov',
          pr: 'PR #21',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Mappa interattiva dell\'architettura (D2) fino allo Sprint 1',
          desc: 'Prima versione di docs/mappa/ su main: tema scuro ardesia, motore ELK a 90°, script compila.sh e 8 pagine navigabili (merge ed9bb77, +4252 righe in 12 file).',
          files: [
            'docs/mappa/README.md',
            'docs/mappa/architettura.d2',
            'docs/mappa/compila.sh',
            'docs/mappa/out/index/index.html',
            'docs/mappa/out/index/index.svg',
            'docs/mappa/out/index/sprint1.svg'
          ],
          commits: [
            { hash: '69363c1', date: '23 nov', who: 'Luca (@lufo-336)', what: 'Aggiunge la mappa interattiva dell\'architettura (D2) fino allo Sprint 1' }
          ],
          links: [
            { label: 'Apri PR #21 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/21' }
          ]
        },
        {
          id: 'pr10',
          order: 10,
          date: '23 → 27 nov',
          pr: 'PR #10',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'CI di base con GitHub Actions: backend, frontend, Compose e seed',
          desc: 'Workflow .github/workflows/ci.yml con 3 job condizionali e concurrency su branch devops/ci (+126 righe in 1 file). 3 check verdi, approvata da Mirko (@mirkodivincenzo), unita il 27 nov (f8c2b71).',
          files: [
            '.github/workflows/ci.yml'
          ],
          commits: [
            { hash: '46d1803', date: '23 nov', who: 'Luca (@lufo-336)', what: 'Aggiunge la CI di base con GitHub Actions (backend, frontend, Compose)' }
          ],
          links: [
            { label: 'Apri PR #10 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/10' },
            { label: 'Issue #11 ↗', href: 'https://github.com/lufo-336/under-the-sun/issues/11', secondary: true }
          ]
        },
        {
          id: 'pr9',
          order: 9,
          date: '23 nov',
          pr: 'PR #9',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Stefano (@stefanospadaccini-888)',
          title: 'Scheletro del backend: login JWT, ruoli e /api/impianti',
          desc: 'Node 22 + Express 5 + pg: /api/salute, /api/auth/login, /api/auth/me, /api/impianti, script crea-utenti, 7 test automatici e servizio backend in compose.yaml (merge c0adefd, +1988/-4 in 19 file).',
          review: '<strong>Approvazioni e prove:</strong> approvata da Luca (@lufo-336) il 23 nov; verificati npm test (7/7), build su Podman Fedora, script crea-utenti e risposte di /api/impianti (200 operatore, 403 socio).',
          files: [
            'backend/src/app.js',
            'backend/src/auth.js',
            'backend/src/routes/auth.js',
            'backend/src/routes/impianti.js',
            'backend/test/api.test.js',
            'compose.yaml'
          ],
          commits: [
            { hash: '4b53d84', date: '23 nov', who: 'Stefano (@stefanospadaccini-888)', what: 'Aggiunge lo scheletro del backend: login JWT, ruoli e /api/impianti' }
          ],
          links: [
            { label: 'Apri PR #9 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/9' }
          ]
        },
        {
          id: 'pr8',
          order: 8,
          date: '19 → 23 nov',
          pr: 'PR #8',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Francesco (@francescocolohan)',
          title: 'Campione dati SAL 1 (giugno 2026 · 15 CSV · 123 controlli)',
          desc: 'Pipeline Python unica con seed fisso 42, fonti reali (Open-Meteo, PVGIS, ARERA, ISPRA, GSE), 123 controlli automatici e data dictionary v1 (merge e0d80d0, +37915 righe in 32 file).',
          review: '<strong>Approvazioni e prove:</strong> approvata da Mirko (@mirkodivincenzo) il 20 nov e da Luca (@lufo-336) il 23 nov; caricamento dei 13 CSV in Postgres eseguito senza errori.',
          files: [
            'data/GUIDA-DATASET.md',
            'data/data-dictionary.md',
            'data/generazione/genera.py',
            'data/generazione/config.py',
            'data/generazione/controlli.py',
            'data/esempi/impianto.csv'
          ],
          commits: [
            { hash: '44ab791', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Aggiunge la guida al dataset v1.1, il data dictionary e le istruzioni' },
            { hash: '6080a00', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Prepara la pipeline dati e le intestazioni dei CSV del campione SAL 1' },
            { hash: 'b63bb2b', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Aggiunge le 15 segnalazioni del campione SAL 1' },
            { hash: '58c545a', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Aggiunge .gitattributes (CSV con fine riga LF) e .gitignore' },
            { hash: 'e9f662e', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Aggiorna la guida alla v1.3 e il profilo bar nel data dictionary' },
            { hash: '1f99c57', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Genera anagrafiche, meteo e produzione del campione SAL 1' },
            { hash: '10f2f4b', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Guida v1.5, data dictionary e segnalazione 2 coerente' },
            { hash: '1c6ec36', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Genera i consumi del campione SAL 1: volumi provvisori' },
            { hash: '024e1d9', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Guida v1.6, data dictionary e verbale del 9 luglio 2026' },
            { hash: '93c43b4', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Genera bolletta e tabelle provvisorie del campione SAL 1; guida v1.7' },
            { hash: '70c4e29', date: '19 nov', who: 'Francesco (@francescocolohan)', what: 'Aggiunge controlli.py e i grafici di controllo; guida v1.8 e verbale' }
          ],
          links: [
            { label: 'Apri PR #8 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/8' }
          ]
        },
        {
          id: 'pr6',
          order: 7,
          date: '16 → 23 nov',
          pr: 'PR #6',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          hasReview: true,
          author: 'Luca (@lufo-336)',
          title: 'Database in Docker: schema (14 tabelle), dbmate e caricamento CSV (US-10, US-13)',
          desc: 'Postgres 17, migrazioni dbmate, carica.sql con HEADER match in transazione unica e allineamento al data dictionary v1 (merge 31dfa21, +278/-7 in 8 file).',
          review: '<strong>Approvazioni e prove:</strong> approvata da Mirko (@mirkodivincenzo) il 17 nov; provata con i 13 CSV della PR #8 su Docker Desktop Windows 11 (Stefano @stefanospadaccini-888) e su Podman Fedora (Luca @lufo-336).',
          files: [
            'compose.yaml',
            'db/migrations/20261116090000_schema_iniziale.sql',
            'db/seed/carica.sql',
            '.env.example',
            'docs/api.md',
            'docs/architettura.md'
          ],
          commits: [
            { hash: '542728c', date: '16 nov', who: 'Luca (@lufo-336)', what: 'Aggiunge database in Docker: schema, migrazioni e caricamento dei CSV' },
            { hash: '5f1ec52', date: '22 nov', who: 'Luca (@lufo-336)', what: 'Allinea lo schema al data dictionary v1 del team dati (SAL 1)' }
          ],
          links: [
            { label: 'Apri PR #6 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/6' }
          ]
        },
        {
          id: 'pr7',
          order: 6,
          date: '17 → 23 nov',
          pr: 'PR #7',
          status: 'sprint2',
          statusLabel: 'Chiusa (integrata in #23)',
          category: 'chiusa',
          author: 'Mirko (@mirkodivincenzo)',
          title: 'Restyling UI responsive con Tailwind',
          desc: 'Branch frontend/restyling-ui (+3891 righe in 33 file). Il commit 3cbe968 è confluito nei branch #5 e #23; PR chiusa il 23 novembre senza merge.',
          files: [
            'frontend/src/App.jsx',
            'frontend/src/components/AppLayout.jsx',
            'frontend/src/pages/auth/LoginPage.jsx',
            'frontend/src/pages/socio/SocioDashboardPage.jsx',
            'frontend/src/services/apiClient.js',
            'frontend/src/mocks/mockData.js'
          ],
          commits: [
            { hash: '6710a4c', date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Inizializza progetto React + Vite con Router e Recharts' },
            { hash: '32f346c', date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Bozza wireframe interattivo delle 8 viste per ruolo' },
            { hash: '3cbe968', date: '17 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Applica nuova UI responsive con Tailwind' }
          ],
          links: [
            { label: 'Apri PR #7 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/7' }
          ]
        },
        {
          id: 'pr4',
          order: 5,
          date: '15 → 23 nov',
          pr: 'PR #4',
          status: 'sprint2',
          statusLabel: 'Chiusa (già in #23)',
          category: 'chiusa',
          author: 'Mirko (@mirkodivincenzo)',
          title: 'Setup iniziale React + Vite con Router e Recharts',
          desc: 'Branch frontend/setup (+2419 righe in 16 file). Il commit 6710a4c è confluito nei branch #5 e #23; PR chiusa il 23 novembre senza merge.',
          files: [
            'frontend/package.json',
            'frontend/vite.config.js',
            'frontend/index.html',
            'frontend/src/main.jsx',
            'frontend/src/App.jsx',
            'frontend/src/index.css'
          ],
          commits: [
            { hash: '6710a4c', date: '15 nov', who: 'Mirko (@mirkodivincenzo)', what: 'Inizializza progetto React + Vite con Router e Recharts' }
          ],
          links: [
            { label: 'Apri PR #4 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/4' }
          ]
        },
        {
          id: 'pr3',
          order: 4,
          date: '13 nov',
          pr: 'PR #3',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Allinea README e brief del team dati ai ruoli del piano',
          desc: 'Allineamento dei ruoli tra README e docs/team-dati.md rispetto al piano di progetto (branch docs/allinea-ruoli, +10/-4 in 2 file, merge fec58a7).',
          files: [
            'README.md',
            'docs/team-dati.md'
          ],
          commits: [
            { hash: '7f8b9a7', date: '13 nov', who: 'Luca (@lufo-336)', what: 'Allinea README e brief del team dati ai ruoli del piano' }
          ],
          links: [
            { label: 'Apri PR #3 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/3' }
          ]
        },
        {
          id: 'pr2',
          order: 3,
          date: '9 → 13 nov',
          pr: 'PR #2',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Modello dati corretto e piano di progetto v0.1',
          desc: 'Inseriti il piano di progetto v0.1 (md e PDF), il calendario e le correzioni al modello ER (previsioni, stato anomalie, correzioni operatore) (merge ffc236a, +272/-25 in 10 file).',
          files: [
            'README.md',
            'docs/api.md',
            'docs/architettura.md',
            'docs/piano-di-progetto.md',
            'docs/piano-di-progetto.pdf',
            'docs/team-dati.md'
          ],
          commits: [
            { hash: 'b2319a5', date: '9 nov', who: 'Luca (@lufo-336)', what: 'Corregge il modello dati: previsioni, stato anomalie, correzioni operatore' },
            { hash: '924681c', date: '13 nov', who: 'Luca (@lufo-336)', what: 'Aggiunge il piano di progetto v0.1 e allinea il calendario' }
          ],
          links: [
            { label: 'Apri PR #2 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/2' }
          ]
        },
        {
          id: 'pr1',
          order: 2,
          date: '6 → 9 nov',
          pr: 'PR #1',
          status: 'fatto',
          statusLabel: 'Unita su main',
          category: 'unita',
          author: 'Luca (@lufo-336)',
          title: 'Guida rapida a Git per il team (docs/git.md)',
          desc: 'Prima PR del repository (branch docs/guida-git, +142 righe in 2 file, merge b7abef3): guida pratica per branch e Pull Request.',
          files: [
            'README.md',
            'docs/git.md'
          ],
          commits: [
            { hash: '422a61c', date: '6 nov', who: 'Luca (@lufo-336)', what: 'Aggiunge guida rapida a Git per il team' },
            { hash: '6ef6b06', date: '9 nov', who: 'Luca (@lufo-336)', what: 'Guida Git: aggiorna il nome del repo in under-the-sun' }
          ],
          links: [
            { label: 'Apri PR #1 ↗', href: 'https://github.com/lufo-336/under-the-sun/pull/1' }
          ]
        },
        {
          id: 'kickoff',
          order: 1,
          date: '6 nov',
          pr: 'Avvio · 6 nov',
          status: 'fatto',
          statusLabel: 'Avvio progetto',
          category: 'avvio',
          author: 'Luca (@lufo-336)',
          title: 'Kickoff e bozza iniziale · 6 nov',
          desc: 'Kickoff sul brief Buby Green e nascita del repository con la prima bozza di README, architettura, contratto API, brief per il team dati e guida Git.',
          files: [
            'README.md',
            'docs/architettura.md',
            'docs/api.md',
            'docs/team-dati.md',
            'docs/git.md'
          ],
          commits: [
            { hash: '29c89c6', date: '6 nov', who: 'Luca (@lufo-336)', what: 'Bozza iniziale README, architettura, contratto API e brief team dati' },
            { hash: '422a61c', date: '6 nov', who: 'Luca (@lufo-336)', what: 'Aggiunge guida rapida a Git per il team' }
          ],
          links: [
            { label: 'Commit 29c89c6 ↗', href: 'https://github.com/lufo-336/under-the-sun/commit/29c89c6' }
          ]
        }
      ]
    }
  }
};
