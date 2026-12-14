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

## Note

Questa guida copre solo il frontend. Configurazione Docker, variabili d'ambiente, database e API sono documentati nei README principali del repository.
