# Guida per avviare il frontend

## Prerequisiti

- Node.js 20 o superiore
- npm
- Backend disponibile su `http://localhost:3000` oppure stack Docker già avviato

## Installazione e sviluppo

Dalla cartella `frontend`:

```powershell
npm install
npm run dev
```

Vite avvia il frontend in modalità sviluppo. Per usare il backend in locale, avviare prima il progetto backend oppure usare la configurazione Docker del repository.

## Verifica e produzione

```powershell
npm run lint
npm run build
npm run preview
```

- `npm run lint`: esegue il controllo statico del codice.
- `npm run build`: crea la versione di produzione nella cartella `dist`.
- `npm run preview`: avvia localmente l'anteprima della build generata.

## Avvio completo con Docker

Dalla cartella principale del repository:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Poi aprire `http://localhost:8080`. La configurazione completa viene caricata da `compose.yaml` e include database, migrazioni, seed opzionale, backend e frontend.

## Account demo

Dopo aver caricato i dati di prova, la pagina di login offre accessi rapidi con le seguenti password:

| Ruolo | Email | Password |
|---|---|---|
| Socio | `socio1@example.com` | `prova1234` |
| Operatore | `operatore@example.com` | `prova1234` |
| Admin | `admin@example.com` | `prova1234` |

## Test e verifica

```powershell
npm test
npm run lint
npm run build
```

- `npm test`: esegue i test Vitest e Testing Library.

## Note

Questa guida copre solo il frontend. Configurazione Docker, variabili d'ambiente, database e API sono documentati nei README principali del repository.
