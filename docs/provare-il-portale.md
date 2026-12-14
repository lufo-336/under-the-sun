# Provare il portale

Guida per chi vuole vedere UnderTheSun girare con i dati veri del progetto, senza conoscere Docker o Node: team dati, docenti, chi prepara la demo.

Ci sono due strade, con lo stesso script di avvio:

| Strada | Cosa serve | Quando usarla |
|---|---|---|
| **A. Sul tuo PC** (consigliata) | Docker Desktop | sempre, se il PC regge Docker |
| **B. Codespace** (nel browser) | solo un account GitHub | solo se non puoi installare Docker: a volte resta bloccato all'avvio (vedi sotto) |

Alla fine, in tutti e due i casi, il portale si apre con questi account (password `prova1234`):

| Email | Ruolo | Cosa vede |
|---|---|---|
| `admin@example.com` | admin | KPI della comunità, soci, verbali |
| `operatore@example.com` | operatore | impianti, anomalie, coda delle segnalazioni |
| `socio1@example.com` | socio | i propri consumi, incentivi, simulatore, segnalazioni |

C'è un account per ogni socio: `socio<id>@example.com` (es. `socio42@example.com`).

## Quali dati

- **Di partenza: il campione di giugno 2026** (`data/esempi`, già nel repo): 3 impianti, 20 soci, un mese. Si carica in pochi secondi.
- **Il dataset completo** (8 impianti, 240 soci, due anni): è lo zip `underthesun-dataset-completo-v1_….zip` nella cartella *Dataset completo* del Drive condiviso. Non è nel repo perché pesa troppo. Si carica con l'opzione `--zip` (vedi sotto) e ci mette qualche minuto: sono circa 8,5 milioni di righe.

Lo script ricorda la scelta: se esiste `data/output/` con i CSV, usa quelli.

## A. Sul tuo PC (Docker Desktop)

Una volta sola:

1. Installa **Docker Desktop**: <https://www.docker.com/products/docker-desktop/> (su Windows ti chiede di attivare WSL 2: accetta e riavvia).
2. Scarica il repo: con Git (`git clone https://github.com/lufo-336/under-the-sun.git`) oppure **Code → Download ZIP** e scompattalo.
3. Apri Docker Desktop e aspetta che sia avviato.

Poi, dalla cartella del repo:

| | Windows (PowerShell) | macOS, Linux, Git Bash |
|---|---|---|
| Avvia | `powershell -ExecutionPolicy Bypass -File .\avvia-demo.ps1` | `bash avvia-demo.sh` |
| Dataset completo | `… avvia-demo.ps1 -Zip C:\percorso\underthesun-dataset-completo-v1_2026-11-27.zip` | `bash avvia-demo.sh --zip ~/Downloads/underthesun-dataset-completo-v1_2026-11-27.zip` |
| Ricarica da zero | `… avvia-demo.ps1 -DaZero` | `bash avvia-demo.sh --da-zero` |
| Spegni | `… avvia-demo.ps1 -Ferma` | `bash avvia-demo.sh --ferma` |

Il portale è su <http://localhost:8080>. La prima volta lo script costruisce le immagini e ci mette alcuni minuti; le volte dopo pochi secondi.

(`-ExecutionPolicy Bypass` serve perché Windows di norma non lancia script scaricati da internet; vale solo per questo comando.)

## B. Codespace (nel browser)

> **Attenzione**: il 14 dic 2026 tre Codespace di fila sono rimasti fermi su «Provisioning» (la macchina di GitHub non parte, il portale non c'entra). Se dopo 5 minuti l'editor non si apre, cancella il Codespace da <https://github.com/codespaces> e usa la strada A.

1. Sulla pagina del repo: **Code → Codespaces → Create codespace on main**.
2. Si apre VS Code nel browser. La prima volta servono alcuni minuti: in basso, nel terminale, si vede lo script che costruisce e avvia tutto (*View creation log* se il terminale non c'è).
3. Quando compare `Portale pronto`, il portale si apre in una nuova scheda. Se non si apre: scheda **PORTS** in basso → riga *Portale UnderTheSun* (porta 8080) → icona del mappamondo.

Per il **dataset completo**: trascina lo zip dal tuo computer nell'elenco dei file a sinistra, poi nel terminale (menu ☰ → *Terminal → New Terminal*):

```bash
bash avvia-demo.sh --zip underthesun-dataset-completo-v1_2026-11-27.zip
```

**Quando hai finito, ferma il Codespace**: menu ☰ → *Codespaces → Stop current codespace* (oppure da <https://github.com/codespaces>). Un Codespace fermo non consuma ore. Gli account GitHub personali hanno ogni mese circa 60 ore gratuite su questa macchina (2 core). Il Codespace si spegne comunque da solo dopo 30 minuti senza attività, e i dati restano: alla riapertura lo script riparte da solo.

Il link del portale è privato: lo vede solo chi ha creato il Codespace.

## Cosa fa lo script

1. Controlla che Docker ci sia e sia avviato (aspetta fino a 2 minuti).
2. Crea `.env` da `.env.example` se manca (valori di prova).
3. Con `--zip`: scompatta lo zip in `data/output/` e riparte da un database vuoto.
4. Avvia database, migrazioni, backend e frontend (`docker compose up -d --build --wait`).
5. Se il database è vuoto, carica i CSV (`docker compose run --rm seed`); se è già pieno non li ricarica.
6. Crea gli account di prova (`scripts/crea-utenti-prova.js` nel container del backend, non crea doppioni).
7. Scrive l'indirizzo del portale e gli account.

Si può rilanciare quando si vuole. Le classificazioni delle segnalazioni usano l'LLM finto (`LLM_PROVIDER=finto` nel `.env`): per Gemini vedi [llm.md](llm.md).

## Se qualcosa non va

| Messaggio | Cosa fare |
|---|---|
| `Docker non trovato` | Installa Docker Desktop (strada A) |
| `Docker è installato ma non risponde` | Apri Docker Desktop, aspetta l'icona verde, rilancia |
| `port is already allocated` | Un altro programma usa la porta 8080 (o 3000, 5433): cambia `FRONTEND_PORT` (o `BACKEND_PORT`, `DB_PORT`) nel file `.env` e rilancia |
| Il caricamento si ferma con un errore sui CSV | Lo zip è stato aperto e risalvato con Excel: riscaricalo dal Drive e rilancia con `--zip` |
| Il portale mostra dati vecchi | `--da-zero` (PowerShell: `-DaZero`) per ricaricare tutto |

Per tutto il resto: chiedete nel gruppo, allegando le ultime righe stampate dallo script.
