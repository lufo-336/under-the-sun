import express from 'express';
import { gestoreErrori, percorsoNonTrovato } from './errori.js';
import { rotteAnomalie } from './routes/anomalie.js';
import { rotteAuth } from './routes/auth.js';
import { rotteComunita } from './routes/comunita.js';
import { rotteImpianti } from './routes/impianti.js';
import { rotteMe } from './routes/me.js';
import { rotteSalute } from './routes/salute.js';
import { rotteSegnalazioni } from './routes/segnalazioni.js';
import { rotteSoci } from './routes/soci.js';
import { rotteVerbali } from './routes/verbali.js';

// L'app riceve db e config dall'esterno: così i test le passano un database finto
// e non serve Postgres per farli girare.
export function creaApp({ db, config, llm }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/salute', rotteSalute({ db }));
  app.use('/api/auth', rotteAuth({ db, config }));
  app.use('/api/impianti', rotteImpianti({ db, config }));
  app.use('/api/anomalie', rotteAnomalie({ db, config }));
  app.use('/api/segnalazioni', rotteSegnalazioni({ db, config }));
  app.use('/api/comunita', rotteComunita({ db, config }));
  app.use('/api/soci', rotteSoci({ db, config }));
  app.use('/api/me', rotteMe({ db, config, llm }));
  app.use('/api/verbali', rotteVerbali({ db, config }));

  app.use(percorsoNonTrovato);
  app.use(gestoreErrori);
  return app;
}
