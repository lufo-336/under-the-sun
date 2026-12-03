import { creaApp } from './app.js';
import { leggiConfig } from './config.js';
import { creaDb } from './db.js';
import { creaLlm } from './servizi/llm/client.js';

const config = leggiConfig();
const db = creaDb(config.databaseUrl);
const llm = creaLlm(config.llm);
const app = creaApp({ db, config, llm });

const server = app.listen(config.porta, () => {
  console.log(`Backend UnderTheSun su http://localhost:${config.porta}/api`);
});

// docker compose stop manda SIGTERM: chiudiamo le connessioni in ordine.
for (const segnale of ['SIGTERM', 'SIGINT']) {
  process.on(segnale, () => {
    server.close(() => db.end().then(() => process.exit(0)));
  });
}
