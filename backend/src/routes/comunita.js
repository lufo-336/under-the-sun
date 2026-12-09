import { Router } from 'express';
import { autentica, richiediRuolo } from '../auth.js';
import { leggiAnno } from '../parametri.js';
import { energiaComunita, kpiComunita } from '../servizi/comunita.js';
import { leggiParametriConsumi } from '../servizi/consumi.js';

// Comunità (operatore, admin).
// GET /api/comunita/kpi?anno=                       → indicatori aggregati dell'anno
// GET /api/comunita/energia?da=&a=&granularita=      → immessa, prelevata, condivisa
export function rotteComunita({ db, config }) {
  const router = Router();
  router.use(autentica(config), richiediRuolo('operatore', 'admin'));

  router.get('/kpi', async (req, res) => {
    const anno = leggiAnno(req.query.anno);
    res.json(await kpiComunita(db, anno));
  });

  router.get('/energia', async (req, res) => {
    const parametri = leggiParametriConsumi(req.query);
    res.json(await energiaComunita(db, parametri));
  });

  return router;
}
