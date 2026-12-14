# UnderTheSun

Portale della Comunità Energetica Rinnovabile (CER) di **Buby Green** — progetto del Laboratorio Integrato ITS (Data Analyst / AI Specialist + Web Solutions Architect), team **PlusUltra**.

> Stato: **Sprint 1** (23 nov → 4 dic 2026). Schema dati e contratto API sono quelli del SAL 1 (lun 23 nov); cosa è fatto e cosa manca è nella [mappa dell'architettura](docs/mappa/README.md).

## Cosa fa

- **Soci** (famiglie, imprese, enti): vedono consumi, energia condivisa, incentivo CER e CO2 evitata; simulano il risparmio; aprono segnalazioni.
- **Operatori**: monitorano gli impianti (produzione vs previsione, anomalie) e gestiscono le segnalazioni, classificate automaticamente.
- **Admin**: KPI della comunità, soci, verbali delle assemblee con sintesi.

## Provare il portale

Per vedere il portale girare con i dati del progetto, senza conoscere Docker né Node. Due strade:

**Nel browser, niente da installare (Codespace)**

1. In questa pagina: **Code → Codespaces → Create codespace on main**.
2. Aspetta qualche minuto: nel terminale in basso lo script costruisce e avvia tutto.
3. Quando compare `Portale pronto` il portale si apre in una nuova scheda (se no: scheda **PORTS** → porta 8080 → icona del mappamondo).
4. Alla fine: menu ☰ → *Codespaces → Stop current codespace*, così non consuma ore gratuite.

**Sul tuo PC (serve [Docker Desktop](https://www.docker.com/products/docker-desktop/) avviato)**

Scarica il repo (`git clone` o **Code → Download ZIP**) e, dalla sua cartella:

```bash
bash avvia-demo.sh                                         # macOS, Linux, Git Bash
powershell -ExecutionPolicy Bypass -File .\avvia-demo.ps1  # Windows
```

Poi apri <http://localhost:8080>. Per spegnere: `bash avvia-demo.sh --ferma` (Windows: `… avvia-demo.ps1 -Ferma`).

**Account di prova** (password `prova1234`): `admin@example.com`, `operatore@example.com`, `socio1@example.com`.

Di partenza si carica il campione di giugno 2026; il dataset completo (zip sul Drive), Codespace in dettaglio, opzioni dello script e problemi comuni: **[docs/provare-il-portale.md](docs/provare-il-portale.md)**.

## Team

| Persona | Ruolo |
|---|---|
| Luca Foglia | Team leader, architettura, DevOps (WSA) |
| Mirko Di Vincenzo | Frontend, vice team leader (WSA) |
| Stefano Spadaccini | Backend, vice team leader (WSA) |
| Geoffrey JR Etinosa | Jolly, QA e supporto backend/DevOps: review/prove PR, verbali (US-14), Compose (WSA) |
| Francesco Colohan | Data Analyst / AI, riferimento del team dati |
| Giuseppe Tommasi | Data Analyst / AI |
| Cecilia Montebello | Data Analyst / AI |

## Struttura del repo

```
data/        script di generazione, notebook, batch (previsioni, anomalie, ripartizione CER) — team dati
backend/     API Node + Express — WSA
frontend/    React — WSA
docs/        architettura, contratto API, brief per il team dati
db/          migrazioni dello schema (dbmate) e caricamento dei CSV — WSA
compose.yaml servizi Docker
```

## Documentazione

- [Piano di progetto](docs/piano-di-progetto.md) ([PDF](docs/piano-di-progetto.pdf)): storie, ruoli, sprint ← **tutti: partite da qui**
- [Architettura e modello dati](docs/architettura.md)
- [Contratto API](docs/api.md)
- [Brief per il team dati](docs/team-dati.md) ← **data analyst: partite da qui**
- [Provare il portale](docs/provare-il-portale.md): Codespace o Docker Desktop, un comando
- [Guida rapida a Git](docs/git.md) ← **mai usato Git? leggi qui**
- [Mappa interattiva dell'architettura](https://lufo-336.github.io/under-the-sun/) ([guida](docs/mappa/README.md)): schema cliccabile e animato online, con lo stato di ogni pezzo e lo storico di quello che è stato fatto (in locale: `docs/mappa/out/index.html`)

## Stack (proposta)

React · Node + Express · PostgreSQL · Python (pandas, scikit-learn) · LLM via API · Docker Compose

## Calendario

| Periodo | Obiettivo |
|---|---|
| 12–23 nov · sprint 0 | Docker e DB per tutti, wireframe, schema + data dictionary + contratto API, campione di dati. **SAL 1 lun 23 nov** |
| 23 nov – 4 dic · sprint 1 | Primo percorso completo (login, dashboard socio, segnalazioni); dataset completo. **Mini SAL col cliente ven 27 nov**, **SAL 2 ven 4 dic** |
| 4–14 dic · sprint 2 | Tutte le pagine, batch e classificazione collegati al portale |
| 14 dic → gennaio · sprint 3 | Solo correzioni. **SAL finale col cliente ven 18 dic**; a gennaio rifiniture e **presentazione finale** nell'ultima lezione |

Ogni SAL segue la stessa scaletta: come siamo organizzati, chi ha fatto cosa, cosa si farà poi, scelte operate sull'architettura.

Dettagli, ruoli e chi fa cosa: [docs/piano-di-progetto.md](docs/piano-di-progetto.md) ([PDF](docs/piano-di-progetto.pdf)).

## Avvio (database, backend e frontend)

Serve Docker Desktop (o Docker con Compose).

```bash
cp .env.example .env             # una volta sola
docker compose up -d --build     # Postgres + schema (localhost:5433), backend (localhost:3000) e frontend (localhost:8080)
docker compose run --rm seed     # carica i CSV di data/esempi
docker compose exec backend npm run crea-utenti   # account di prova
docker compose exec backend npm run classifica -- --prova   # classifica con l'LLM le segnalazioni senza classificazione, senza scrivere
docker compose down -v           # ripartire da zero (cancella i dati)
```

Il portale è su http://localhost:8080: nginx serve la build del frontend e inoltra le chiamate `/api` al backend. Per lo sviluppo con ricarica a caldo del frontend: `cd frontend && npm run dev` (Vite inoltra `/api` su `localhost:3000`).

Account di prova ed endpoint pronti: [backend/README.md](backend/README.md).

### LLM (classificazione delle segnalazioni)

Il `.env.example` ha `LLM_PROVIDER=finto`: risposte deterministiche, senza rete e senza chiave (test, CI, demo offline). Per usare Gemini metti nel `.env` `LLM_PROVIDER=openai` e la chiave in `LLM_API_KEY` (gratuita da aistudio.google.com, *Get API key*; non committare mai il `.env`), poi `docker compose up -d --build backend`.

`npm run classifica -- [--prova] [--limite N] [--id N]` classifica le segnalazioni rimaste senza classificazione; con `--prova` stampa senza scrivere. **Sul database con le 282 segnalazioni del dataset usa sempre `--prova`**: le colonne `*_llm` si scrivono una volta sola. Dettagli, variabili e prompt: [docs/llm.md](docs/llm.md).

Lo schema sta in `db/migrations/`, il caricamento in `db/seed/carica.sql`. I CSV devono avere le intestazioni uguali alle colonne della tabella, nello stesso ordine: se no il caricamento si ferma e non carica niente. Su un database già popolato `seed` si ferma senza scrivere nulla (chiavi duplicate): per ricaricare i CSV da zero lancia prima `docker compose down -v`.

## Regole di lavoro

- Niente push diretti su `main`: branch + Pull Request + almeno una review.
- Mai committare chiavi API o file `.env`.
- Mai committare dataset completi: si committano gli script (con seed fisso) e i CSV di esempio.
- Non usi Git? Metti i file nella cartella Drive del team dati: Geoffrey li porta nel repo con una Pull Request.
