import { Router } from 'express';
import { autentica, richiediRuolo } from '../auth.js';
import { ErroreApi } from '../errori.js';
import { leggiId } from '../parametri.js';
import { leggiParametriConsumi } from '../servizi/consumi.js';
import {
  dettaglioImpianto,
  elencoImpianti,
  esisteImpianto,
  produzioneImpianto,
} from '../servizi/impianti.js';

// Impianti (operatore, admin).
// GET /api/impianti                                  → elenco con anomalie aperte
// GET /api/impianti/:id                              → dettaglio
// GET /api/impianti/:id/produzione?da=&a=&granularita= → produzione reale + prevista
export function rotteImpianti({ db, config }) {
  const router = Router();
  router.use(autentica(config), richiediRuolo('operatore', 'admin'));

  router.get('/', async (req, res) => {
    res.json(await elencoImpianti(db));
  });

  router.get('/:id/produzione', async (req, res) => {
    const id = leggiId(req.params.id, "Id dell'impianto");
    const parametri = leggiParametriConsumi(req.query);
    if (!(await esisteImpianto(db, id))) {
      throw new ErroreApi(404, 'NON_TROVATO', 'Impianto non trovato');
    }
    res.json(await produzioneImpianto(db, id, parametri));
  });

  router.get('/:id', async (req, res) => {
    const id = leggiId(req.params.id, "Id dell'impianto");
    const impianto = await dettaglioImpianto(db, id);
    if (!impianto) {
      throw new ErroreApi(404, 'NON_TROVATO', 'Impianto non trovato');
    }
    res.json(impianto);
  });

  return router;
}
