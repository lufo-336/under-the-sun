import { creaApp } from './app.js';
import { leggiConfig } from './config.js';
import { creaDb } from './db.js';
import { creaLlm } from './servizi/llm/client.js';
import { attendiClassificazioni } from './servizi/segnalazioni.js';

const config = leggiConfig();
const db = creaDb(config.databaseUrl);
const llm = creaLlm(config.llm);
const app = creaApp({ db, config, llm });

const server = app.listen(config.porta, () => {
  console.log(`Backend UnderTheSun su http://localhost:${config.porta}/api`);
});

// Classificazioni in sottofondo: allo spegnimento si aspettano al massimo 5 s (docker
// compose stop dà 10 s prima di chiudere a forza). Quelle non finite restano senza
// classificazione e le recupera `npm run classifica`.
const ATTESA_SPEGNIMENTO_MS = 5000;

// docker compose stop manda SIGTERM: chiudiamo le connessioni in ordine.
for (const segnale of ['SIGTERM', 'SIGINT']) {
  process.on(segnale, () => {
    server.close(async () => {
      await Promise.race([
        attendiClassificazioni(),
        new Promise((risolvi) => setTimeout(risolvi, ATTESA_SPEGNIMENTO_MS).unref()),
      ]);
      await db.end();
      process.exit(0);
    });
  });
}
