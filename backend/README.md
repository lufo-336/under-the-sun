# Backend UnderTheSun

API REST del portale: Node 22+, Express 5, PostgreSQL (`pg`), login con JWT. Il contratto degli endpoint è in [docs/api.md](../docs/api.md).

## Avvio

### Con Docker (consigliato)

Dalla radice del repo:

```bash
cp .env.example .env                          # una volta sola
docker compose up -d --build db migrate backend
docker compose run --rm seed                  # carica i CSV di esempio
docker compose exec backend npm run crea-utenti
```

Le API rispondono su `http://localhost:3000/api`.

### Senza Docker per il backend (sviluppo con riavvio automatico)

Serve comunque il database: `docker compose up -d db migrate` e poi `docker compose run --rm seed`.

```bash
cd backend
npm install
npm run crea-utenti   # account di prova
npm run dev           # legge ../.env e si riavvia a ogni modifica
```

## Account di prova

`npm run crea-utenti` crea questi account, tutti con la password `PASSWORD_PROVA` del file `.env`:

| Email | Ruolo |
|---|---|
| `admin@example.com` | admin |
| `operatore@example.com` | operatore |
| `socio<id>@example.com` (es. `socio1@example.com`) | socio, uno per ogni socio caricato dai CSV |

Si può rilanciare: non crea doppioni. Va rilanciato dopo ogni `docker compose down -v` e dopo aver caricato soci nuovi.

## Provarlo a mano

```bash
curl http://localhost:3000/api/salute

curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"operatore@example.com","password":"prova1234"}'

curl http://localhost:3000/api/impianti -H "Authorization: Bearer <token>"
```

## Endpoint pronti

| Metodo | Percorso | Chi | Note |
|---|---|---|---|
| GET | `/api/salute` | pubblico | backend vivo + database raggiungibile (503 se il DB non risponde) |
| POST | `/api/auth/login` | pubblico | `{ email, password }` → `{ token, utente }`; 401 `CREDENZIALI_ERRATE` |
| GET | `/api/auth/me` | tutti i loggati | utente corrente |
| GET | `/api/impianti` | operatore, admin | elenco con `anomalie_aperte`; il socio riceve 403 |
| GET | `/api/me/riepilogo?anno=` | socio | totali e mesi dell'anno; `null` dove il batch non ha ancora calcolato la ripartizione |
| GET | `/api/me/segnalazioni` | socio | solo le proprie, dalla più recente; mai le colonne `*_llm`; `categoria`/`urgenza` `null` = in attesa di classificazione |
| POST | `/api/me/segnalazioni` | socio | `{ testo, impianto_id? }`: 201 con la segnalazione classificata dall'LLM (max `LLM_TIMEOUT_MS`); se l'LLM fallisce si salva lo stesso con `null`; 400 se `testo` (1–2000 caratteri dopo `trim`) o `impianto_id` non sono validi |

## Struttura

```
src/
  server.js        avvio (legge la config, apre il pool, ascolta sulla porta)
  app.js           crea l'app Express e monta le rotte
  config.js        variabili d'ambiente (si ferma se manca DATABASE_URL o JWT_SECRET)
  db.js            pool PostgreSQL
  auth.js          token JWT, middleware autentica e richiediRuolo
  errori.js        errori nel formato del contratto { errore: { codice, messaggio } }
  routes/          un file per gruppo di endpoint
  servizi/llm/     trasporto LLM (client.js, finto.js) e caso d'uso classifica.js: vedi docs/llm.md
prompts/           prompt dell'LLM (.txt), modificabile dal team dati
scripts/
  crea-utenti-prova.js
  classifica-segnalazioni.js   npm run classifica -- [--prova] [--limite N] [--id N]
test/              test con database finto: npm test (non serve Postgres)
```

### Aggiungere un endpoint

1. Crea `src/routes/<gruppo>.js` che esporta `rotte<Gruppo>({ db, config })` e restituisce un `Router`.
2. Proteggilo con `autentica(config)` e, se serve, `richiediRuolo('operatore', 'admin')`.
3. Per l'area socio usa sempre `req.utente.socio_id` dal token, mai un id che arriva dalla richiesta: così un socio vede solo i suoi dati.
4. Montalo in `src/app.js` e aggiungi un test in `test/`.

Con Express 5 gli errori lanciati nelle funzioni `async` arrivano da soli al gestore degli errori: basta `throw datiNonValidi('...')`.

## Variabili d'ambiente

| Nome | Obbligatoria | Default | A cosa serve |
|---|---|---|---|
| `DATABASE_URL` | sì | | connessione a Postgres |
| `JWT_SECRET` | sì | | chiave per firmare i token |
| `JWT_SCADENZA` | no | `8h` | durata del login |
| `PORT` | no | `3000` | porta del server |
| `PASSWORD_PROVA` | solo per `crea-utenti` | | password degli account di prova |
| `LLM_PROVIDER` | no | `finto` | `finto` (deterministico, senza rete) oppure `openai` (API in formato chat completions, es. Gemini) |
| `LLM_BASE_URL` | no | `https://generativelanguage.googleapis.com/v1beta/openai` | indirizzo base dell'API LLM |
| `LLM_MODEL` | no | `gemini-3.5-flash-lite` | modello da usare |
| `LLM_API_KEY` | solo con `LLM_PROVIDER=openai` | | chiave dell'API; mai nei log, mai nel repo |
| `LLM_TIMEOUT_MS` | no | `20000` | tempo massimo della classificazione in sottofondo dopo il `POST /api/me/segnalazioni` (il socio non la aspetta) |
| `LLM_BATCH_TIMEOUT_MS` | no | `20000` | tempo massimo per riga in `npm run classifica` |
| `LLM_BATCH_PAUSA_MS` | no | `1200` | pausa tra due righe in `npm run classifica` |
| `LLM_REASONING_EFFORT` | no | vuoto | `none`, `minimal`, `low`, `medium` o `high`: mandato come `reasoning_effort` solo se valorizzato (con Gemini 3 usare `minimal`) |

Se `LLM_PROVIDER=openai` senza chiave, o con un provider o un tempo non validi, il server non parte. Dettagli sull'LLM: [docs/llm.md](../docs/llm.md).
