# Misurare il prompt LLM del backend

Script: `classifica_llm.py`. Classifica le segnalazioni del dataset **come fa il portale** e misura quanto sbaglia rispetto alle etichette vere. Serve al team dati per migliorare il prompt del backend (Issue #19) e per dare i numeri di accuratezza al SAL.

Usa solo la libreria standard di Python: basta Python 3.11 o più recente.

## Perché i numeri valgono per il portale
Lo script rifà in Python quello che fa il backend (`backend/src/servizi/llm/classifica.js`, `maschera.js`, `client.js`):

- **stesso prompt:** legge `backend/prompts/classifica-segnalazione.txt` e riempie `{{CATEGORIE}}`, `{{URGENZE}}`, `{{IMPIANTI}}` e `{{COMUNE_SOCIO}}` come il backend;
- **stesso messaggio:** il testo della segnalazione con email, telefoni, IBAN, codici fiscali e POD mascherati, tra `<segnalazione>` e `</segnalazione>`;
- **stessa richiesta:** stesso modello e stessa chiave del `.env`, `temperature` 0, `max_tokens` 100, risposta JSON, `reasoning_effort` dal `.env`;
- **stessa validazione:** una risposta con categoria o urgenza fuori elenco è scartata; un impianto inesistente diventa "nessuno";
- **una richiesta per segnalazione:** una risposta sbagliata o troncata non si riprova, perché il portale non la riprova. Si riprovano solo i problemi di rete, i tempi scaduti e i limiti di richieste.

Se il backend cambia uno di questi file, va aggiornato anche lo script. La prova `prova_classifica_llm.py` usa gli stessi casi dei test del backend e, dentro il repo, confronta categorie e urgenze con la migrazione.

## File
| File | Cosa contiene |
|---|---|
| `classifica_llm.py` | Lo script, con i comandi `anteprima`, `classifica`, `valuta`, `sintesi`, `modelli` |
| `prova_classifica_llm.py` | Prova completa con un finto fornitore: nessuna chiave, nessuna rete |
| `prompt/sintesi_sistema.md` | Il prompt della sintesi dei verbali (il backend non la fa ancora) |

Il prompt della classificazione **non** sta qui: è quello del backend.

## Prima di iniziare
1. **Lavora in una copia del repo**, perché lo script legge il prompt da `backend/prompts/`. Il dataset completo va scompattato in `data/output/`. Tutti i comandi si lanciano dalla cartella `data/`.
2. **Chiave di Gemini**, la stessa del backend:
   - vai su `aistudio.google.com`, accedi con un account Google e scegli **Get API key**;
   - se non hai il file `.env` nella radice del repo, copia `.env.example` in `.env`;
   - controlla che nel `.env` ci siano queste quattro righe, con la tua chiave al posto di `...`:
     ```
     LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
     LLM_MODEL=gemini-3.5-flash-lite
     LLM_API_KEY=...
     LLM_REASONING_EFFORT=minimal
     ```
     Il `.env.example` di `main` li ha già dalla PR #38 (unita il 7/12). Un `.env` copiato prima ha ancora i valori di Mistral: vanno sostituiti con questi. Lo script scrive sempre a quale indirizzo manda le richieste, e avvisa se il `.env` punta ancora a Mistral;
   - `LLM_PROVIDER` può restare `finto`: lo script usa la chiave lo stesso e il backend non cambia.

   Il file `.env` è escluso da Git. **Non mettere mai la chiave in un altro file e non incollarla in chat.**
3. **Prova senza chiave:**
   ```
   python batch/prova_classifica_llm.py
   ```
   Deve finire con `TUTTE LE PROVE SONO PASSATE`.

## Il giro di lavoro
1. **Guarda cosa riceve il modello** per una segnalazione di sviluppo. Il comando non manda nessuna richiesta:
   ```
   python batch/classifica_llm.py anteprima --id 9
   ```
2. **Prima richiesta vera**, una sola segnalazione:
   ```
   python batch/classifica_llm.py classifica --set sviluppo --limite 1
   ```
3. **Misura il prompt attuale** sul set di sviluppo:
   ```
   python batch/classifica_llm.py classifica --set sviluppo
   python batch/classifica_llm.py valuta --set sviluppo
   ```
   Il set di sviluppo ha 86 segnalazioni. Lo script toglie quelle già copiate negli esempi del prompt (oggi 8), perché il modello ha già la risposta: ne misura quindi 78. Il report elenca le segnalazioni sbagliate, con l'id: il testo si trova in `segnalazione.csv`.
4. **Migliora il prompt** in `backend/prompts/classifica-segnalazione.txt`, poi ripeti il punto 3.
   - Cambia solo il testo. I quattro segnaposto e il formato della risposta (`categoria`, `urgenza`, `impianto_id`) appartengono al backend.
   - Ogni versione del prompt ha un'impronta diversa nel nome del file, quindi i risultati non si mescolano.
   - Mentre lavori guarda solo `segnalazione_etichette_sviluppo.csv`.
   - **Non aprire `data/testi/segnalazioni_sorgente.csv`.** È il file da cui Francesco genera i testi, è su GitHub e contiene le etichette vere di tutte le segnalazioni, anche di quelle di test. Se lo leggi, la misura finale sul test non vale più.
   - **Esempi:** si prendono solo dal set di sviluppo e si scrivono tra « e », come quelli che ci sono già. Lo script li riconosce, li toglie dalla misura e si ferma se un esempio viene da una segnalazione di test.
5. **Misura finale sul set di test, una volta sola**, con il prompt definitivo e il file `segnalazione_etichette.csv` chiesto a Francesco:
   ```
   python batch/classifica_llm.py classifica --set test --conferma-test
   python batch/classifica_llm.py valuta --set test --conferma-test
   ```
   Dopo aver visto il risultato sul test, il prompt non si cambia più: altrimenti la misura non vale.
   Anche `--set tutte` comprende il test, quindi chiede `--conferma-test` come `--set test`.
6. **Proponi il prompt** con una Pull Request che modifica `backend/prompts/classifica-segnalazione.txt` (Issue #19), con i numeri del report.

## Esiti di ogni segnalazione
| Esito | Cosa vuol dire | Nel portale |
|---|---|---|
| `ok` | Risposta valida | Categoria e urgenza salvate |
| `risposta_non_valida` | Non è JSON, oppure categoria o urgenza non sono nell'elenco | Segnalazione senza classificazione |
| `troncata` | Il modello ha finito i 100 token prima di chiudere il JSON | Segnalazione senza classificazione |
| `errore` | Nessuna risposta dopo 3 tentativi: rete, tempo scaduto o server giù | Recuperata da `npm run classifica` |

Nella misura `risposta_non_valida` e `troncata` contano come sbagliate. Le segnalazioni con `errore` si riprovano rilanciando lo stesso comando. Se le `troncata` sono tante, va detto a Stefano: `max_tokens` 100 potrebbe essere poco per Gemini, che ragiona prima di rispondere.

## Limiti di richieste
- I limiti gratuiti di Gemini dipendono dal modello e dall'account: guardali nella pagina dei limiti di AI Studio.
- Lo script aspetta `LLM_BATCH_PAUSA_MS` tra una richiesta e l'altra (1,2 s, come il backend).
- **Limite di richieste (429):** aspetta il tempo chiesto dal fornitore, oppure 30 s se non lo indica, e riprova.
- **Quando si ferma:** se il fornitore chiede di aspettare più di 2 minuti, o dopo 3 limiti di fila, lo script salva ed esce con codice 3. Rilanciando lo stesso comando riparte da dove era rimasto.
- `--max-richieste` (predefinito 100) è il tetto di richieste per ogni esecuzione. Una misura completa del set di sviluppo ne usa circa 78.

## Codici di uscita
| Codice | Significato |
|---|---|
| 0 | Fatto |
| 1 | 5 segnalazioni di fila senza risposta dal fornitore |
| 2 | Opzioni, chiave, prompt o dati da sistemare: il messaggio dice cosa fare |
| 3 | Limite di richieste: rilancia più tardi |

## Altri modelli con OpenRouter
Per confrontare il modello del portale con altri modelli gratuiti:
1. aggiungi `OPENROUTER_API_KEY=...` al `.env`;
2. scegli un modello dall'elenco:
   ```
   python batch/classifica_llm.py modelli --fornitore openrouter
   python batch/classifica_llm.py classifica --fornitore openrouter --modello ID_DEL_MODELLO --set sviluppo
   python batch/classifica_llm.py valuta --fornitore openrouter --modello ID_DEL_MODELLO --set sviluppo
   ```

La richiesta è la stessa, senza `reasoning_effort`. Questi numeri **non** valgono per il portale, perché il modello è diverso. Senza credito, OpenRouter concede 50 richieste al giorno: per questo `--max-richieste` predefinito è 45.

Per provare un altro modello Gemini senza cambiare il backend: `--modello NOME`. L'elenco dei modelli disponibili con la tua chiave si vede con `python batch/classifica_llm.py modelli`.

## Sintesi dei verbali
```
python batch/classifica_llm.py sintesi
```
Riassume gli 8 verbali con `prompt/sintesi_sistema.md`. Come per le segnalazioni, email, telefoni, IBAN, codici fiscali e POD vengono oscurati prima di mandare il testo. Il backend non la fa ancora (US-14): quando la farà, il prompt andrà in `backend/prompts/`.

## Cosa contiene il report
`valuta` scrive `data/output/llm/report_....md` con:
- modello, `reasoning_effort`, impronta del prompt e segnalazioni escluse perché usate come esempi;
- esiti delle richieste e tempi di risposta (mediana, 90° percentile, massimo);
- categoria, urgenza e impianto giusti, confrontati con chi risponde sempre la classe più frequente;
- precisione, richiamo e F1 per categoria, e matrice di confusione;
- solo per il set di sviluppo, l'elenco delle segnalazioni sbagliate.

Il report non contiene testi delle segnalazioni. I risultati restano in `data/output/llm/`, esclusa da Git.

## Da dire nel report finale
- I testi delle segnalazioni sono stati scritti con un LLM: un modello potrebbe classificarli meglio di quanto farebbe con email vere.
- I modelli gratuiti cambiano e vengono ritirati: indicate modello, data e impronta del prompt, che il report riporta già.
- `temperature` 0 rende le risposte molto stabili, ma non sempre identiche: rilanciando, qualche segnalazione può cambiare.
- Il piano gratuito di Gemini va bene per sviluppo, test e demo con dati inventati, non per i dati di soci reali (vedi `docs/llm.md`, §6).
