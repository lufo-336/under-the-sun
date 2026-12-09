# UnderTheSun — come si usa l'LLM

Riferimento per Stefano (backend), il team dati (prompt) e chi farà la sintesi dei verbali (US-14). Oggi l'LLM serve a una cosa sola: classificare le segnalazioni dei soci (categoria, urgenza, impianto).

## 1. Come è fatto: due strati

Il codice sta in `backend/src/servizi/llm/`.

| Strato | File | Cosa fa |
|---|---|---|
| **Trasporto** | `client.js` (+ `finto.js`) | `creaLlm(config.llm)` restituisce `{ completa({ system, user, json, maxTokens, timeoutMs }) }` → testo della risposta. Non conosce segnalazioni né verbali |
| **Caso d'uso** | `classifica.js` | `classificaSegnalazione(llm, { testo, impianti, comuneSocio, categorie, urgenze, timeoutMs })`: costruisce il prompt, maschera i dati personali, chiama `completa()` e **valida** la risposta |

Fornitori del trasporto:

- `openai`: qualsiasi API in formato *chat completions* di OpenAI (Gemini per la demo; vanno bene anche Mistral, Ollama e llama.cpp). `temperature: 0`, timeout con `AbortSignal.timeout`, nessuna libreria: solo `fetch`. Errori tipizzati: `LlmTimeout`, `LlmLimite` (429, con l'attesa di `Retry-After` se c'è), `LlmErrore` (tutto il resto).
- `finto`: vedi §3.

Il caso d'uso **non lancia mai** eccezioni verso chi lo chiama: se qualcosa va storto restituisce `{ classificazione: null, errore }` (`timeout`, `limite`, `errore_llm`, `risposta_non_valida`). Regole di validazione:

- categoria e urgenza: **tutto o niente**. Se una delle due manca o non è nell'elenco ammesso, tutta la classificazione è `null` (il comando di recupero potrà riprovare);
- i codici sono normalizzati (spazi tolti, minuscolo) prima del controllo: `"Alta "` vale `alta`;
- `impianto_id` non valido o fuori elenco diventa `null` da solo, senza invalidare il resto;
- recinti markdown, JSON rotto, risposte che non sono un oggetto: scartati, mai un errore verso il socio.

### Quando si classifica

Il `POST /api/me/segnalazioni` **salva e risponde subito** (201 con `categoria`, `urgenza` a `null`). La classificazione parte dopo, in sottofondo, e scrive con un `UPDATE` che:

- riempie le colonne `*_llm` solo se sono ancora tutte nulle (si scrivono una volta sola);
- riempie `categoria`, `urgenza` e `impianto_id` solo se sono ancora vuote (`COALESCE`): l'impianto indicato dal socio e le correzioni dell'operatore arrivate nel frattempo restano;
- non lascia righe nello storico: la prima classificazione automatica non è una modifica fatta da una persona (migrazione `20261130090000_storico_ignora_classificazione`).

È lo stesso `UPDATE` di `npm run classifica` (`salvaClassificazione()` in `servizi/segnalazioni.js`). Se l'LLM fallisce, o il server si ferma prima della risposta (allo spegnimento aspetta al massimo 5 s), la riga resta senza classificazione e la recupera `npm run classifica`. Perché così: sul piano gratuito di Gemini una risposta può arrivare in meno di 1 s come in oltre 15 s, e il socio non deve aspettarla.

Ogni `POST` è una chiamata all'LLM: per non far consumare a un solo socio la quota di tutti, ne accetta al massimo `SEGNALAZIONI_MAX_ORA` (5) all'ora per socio, poi 429 `TROPPE_RICHIESTE` prima di salvare e di chiamare l'LLM (#40). Due invii nello stesso istante possono superare il limite di uno: per la quota basta così.

Nei log: `Segnalazione <id>: classificata (<ms> ms)`, `non classificata (<errore>, <ms> ms)` o `classificazione non salvata (<errore del db>)`. Mai il testo.

## 2. Le 9 variabili (`.env`)

| Variabile | Default in `.env.example` | Note |
|---|---|---|
| `LLM_PROVIDER` | `finto` | `finto` oppure `openai` |
| `LLM_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai` | senza `/chat/completions` in fondo |
| `LLM_MODEL` | `gemini-3.5-flash-lite` | `gemini-2.5-flash-lite` non è più disponibile per i nuovi account |
| `LLM_API_KEY` | vuota | obbligatoria **solo** con `LLM_PROVIDER=openai`; con `finto` il server parte senza. Mai nei log né nelle risposte |
| `LLM_TIMEOUT_MS` | `20000` | tempo massimo della classificazione in sottofondo dopo il `POST /api/me/segnalazioni`: il socio non la aspetta |
| `LLM_BATCH_TIMEOUT_MS` | `20000` | tempo massimo per riga nel comando di recupero |
| `LLM_BATCH_PAUSA_MS` | `1200` | pausa tra due righe del recupero (limiti del piano gratuito) |
| `SEGNALAZIONI_MAX_ORA` | `5` | segnalazioni che un socio può inviare in un'ora (intero > 0); oltre, 429. Non è una variabile `LLM_*` ma esiste per la quota dell'LLM |
| `LLM_REASONING_EFFORT` | `minimal` | mandato come `reasoning_effort` solo se valorizzato. Gemini 3 ragiona sempre: con `minimal` risponde più in fretta (sul piano gratuito i tempi vanno comunque da meno di 1 s a oltre 15 s). Vuoto per i fornitori che non lo conoscono |

Un valore non valido (provider sconosciuto, tempo ≤ 0, limite non intero, livello di ragionamento fuori elenco) ferma il server all'avvio con un messaggio chiaro. Dopo aver cambiato il `.env`: `docker compose up -d --build backend`.

## 3. Fornitore finto

`LLM_PROVIDER=finto` risponde senza rete e senza chiave, sempre allo stesso modo per lo stesso testo (a parole chiave: «inverter», «non produce», «fermo», «spento» → `guasto_impianto`/`alta`; «bolletta» → `bolletta_pagamenti`/`media`; e così via; altrimenti `informazioni`/`bassa`). Riconosce un impianto se il suo nome compare nel testo.

Usalo per: test automatici, CI (non ci sono segreti), sviluppo del frontend, demo senza rete. **Non** per misurare la qualità del prompt: non legge il prompt, quindi le sue risposte non dicono nulla sull'LLM vero.

## 4. Il prompt

- **File:** `backend/prompts/classifica-segnalazione.txt`. È `.txt` e non `.md` perché il `.dockerignore` del backend esclude i `*.md`. Sta sotto `backend/` perché il contesto della build Docker è `./backend`.
- **Segnaposto** (messaggio *system*): `{{CATEGORIE}}`, `{{URGENZE}}`, `{{IMPIANTI}}` (elenco dal database, mai scritto a mano), `{{COMUNE_SOCIO}}`. Il testo del socio va nel messaggio *user*, già tra `<segnalazione>` e `</segnalazione>`.
- **Chi lo cambia:** il backend possiede i segnaposto e il formato della risposta (JSON con `categoria`, `urgenza`, `impianto_id`); il team dati possiede il resto del testo e lo migliora con una Pull Request (#19). Cambiare nomi dei segnaposto o campi della risposta richiede di toccare anche il codice.
- **Regola sugli esempi:** gli esempi nel prompt si prendono **solo** dal set di sviluppo (`segnalazione_etichette_sviluppo.csv`), mai dal set di test: se no l'accuratezza misurata sul test non vale niente.
- Il prompt si legge una volta all'avvio: dopo una modifica serve riavviare il backend (con Docker, `docker compose up -d --build backend`).

## 5. Il comando di recupero: `npm run classifica`

Classifica le segnalazioni rimaste senza classificazione (quelle con `categoria_llm`, `urgenza_llm` e `impianto_id_llm` tutte nulle: LLM lento o giù al momento dell'invio, o segnalazioni inserite da CSV).

```bash
docker compose exec backend npm run classifica -- --prova --limite 5   # prova: stampa, non scrive
docker compose exec backend npm run classifica -- --id 42              # una sola segnalazione
docker compose exec backend npm run classifica                         # tutte, scrive nel database
```

Fuori da Docker: `cd backend && npm run classifica -- --prova` (legge `../.env`).

| Opzione | Effetto |
|---|---|
| `--prova` | classifica e stampa la proposta, **non scrive nulla**: serve al team dati per provare il prompt sulle segnalazioni vere |
| `--limite N` | solo le prime N (per `id`) |
| `--id N` | solo la segnalazione N |

Come lavora: prende un *advisory lock* di Postgres (se un altro recupero è in corso esce con un messaggio, codice 1); aspetta `LLM_BATCH_PAUSA_MS` tra una riga e l'altra; su 429 aspetta `Retry-After` (30 s se manca) e riprova la stessa riga, al massimo 2 volte; se `Retry-After` chiede più di 120 s non aspetta: la riga resta non classificata (conta come errore) e si passa alla successiva; dopo 5 righe di fila non classificate si ferma (codice 1) e, rilanciato, riparte da quelle rimaste. Scrive con un `UPDATE` per riga che riempie solo ciò che è ancora vuoto: non tocca correzioni dell'operatore né impianti già indicati. Nel log solo id e valori proposti, mai il testo. Alla fine stampa classificate, non classificate in questa esecuzione ed errori. Opzioni non valide: uscita 2.

> [!WARNING]
> **Non lanciare `npm run classifica` senza `--prova` sul database con le 282 segnalazioni del dataset.** Le colonne `*_llm` si scrivono una volta sola (trigger `tr_segnalazione_blocca_llm`): una classificazione fatta con un prompt non ancora approvato resterebbe per sempre. Sulle 282 usa solo `--prova`, finché il team dati non approva il prompt.

La prima classificazione automatica non lascia righe nello storico (la migrazione dedicata lo esclude); le correzioni dell'operatore sì.

## 6. Dati personali

- All'LLM vanno **solo** il testo della segnalazione e il **comune** del socio. Mai nome, email, id del socio o dell'utente.
- Prima dell'invio il testo passa da un filtro a espressioni regolari (`maschera.js`) che sostituisce email, telefoni, IBAN, codici fiscali e codici POD con `[EMAIL]`, `[TELEFONO]`, `[IBAN]`, `[CF]`, `[POD]`. Nel database resta il testo originale. I nomi propri **non** si toccano (toglierebbero anche impianti e comuni): il filtro non è una garanzia, per questo l'interfaccia (#17) deve avvisare il socio di non scrivere dati personali.
- Nei log finiscono solo l'esito e la durata della chiamata, mai il testo né la chiave.
- **Gemini, piano gratuito:** nel resto del mondo i testi del piano gratuito servono a migliorare i prodotti Google; per chi è nello Spazio economico europeo, in Svizzera o nel Regno Unito valgono invece le regole sui dati del piano a pagamento (non usati per l'addestramento). I termini però ammettono **solo il piano a pagamento** per un'app usata da persone nell'UE: il piano gratuito va bene per sviluppo, test e demo con dati finti, non per soci reali. Fonte: termini dell'API Gemini, in vigore dal 23/03/2026.
- **Mistral** (scelta del 30/11) non ha più un piano API gratuito: le chiavi gratuite rispondono 402 finché non si attiva la fatturazione.
- Per una versione commerciale servono piano a pagamento, DPA e informativa ai soci, oppure un modello locale (si cambia solo `LLM_BASE_URL` e `LLM_MODEL`).

## 7. Aggiungere un caso d'uso (es. `sintetizzaVerbale`)

1. Crea `backend/src/servizi/llm/<caso>.js` accanto a `classifica.js`, con una funzione `sintetizzaVerbale(llm, { ... })` che riceve **`llm` come parametro** (mai importare `client.js` per creare un fornitore dentro).
2. Il prompt va in un nuovo file `backend/prompts/<caso>.txt` (`.txt`, sotto `backend/`), con i suoi segnaposto, letto con `readFileSync` come in `classifica.js`.
3. Chiama `llm.completa({ system, user, json, maxTokens, timeoutMs })`: `json: true` solo se la risposta è un oggetto JSON; per un testo libero come la sintesi usa `json: false` e un `maxTokens` adeguato.
4. Valida la risposta e traduci ogni errore del trasporto (`LlmTimeout`, `LlmLimite`, `LlmErrore`) in un esito, senza far arrivare eccezioni alla route. Maschera i dati personali se il testo viene da persone.
5. Se serve solo da comando batch (come la sintesi dei verbali), crea uno script in `backend/scripts/` e una riga in `backend/package.json`, sul modello di `classifica-segnalazioni.js`; non allungare le richieste HTTP degli utenti.
6. Il fornitore `finto` deve restare utilizzabile: aggiungi una risposta deterministica in `finto.js` per il nuovo caso, così test e CI girano senza rete. Scrivi i test con `llm` finto, mai chiamate vere.
