import { Router } from 'express';
import { autentica, richiediRuolo } from '../auth.js';
import { ErroreApi } from '../errori.js';
import { leggiAnno, leggiId } from '../parametri.js';
import { leggiPaginazione } from '../paginazione.js';
import { riepilogoSocio } from '../servizi/riepilogo.js';
import { elencoSoci, esisteSocio } from '../servizi/soci.js';

// Soci (solo admin).
// GET /api/soci?pagina=          → { dati, totale }
// GET /api/soci/:id/riepilogo    → stessa forma di /api/me/riepilogo
export function rotteSoci({ db, config }) {
  const router = Router();
  router.use(autentica(config), richiediRuolo('admin'));

  router.get('/', async (req, res) => {
    const { offset, perPagina } = leggiPaginazione(req.query);
    res.json(await elencoSoci(db, { offset, perPagina }));
  });

  router.get('/:id/riepilogo', async (req, res) => {
    const id = leggiId(req.params.id, 'Id del socio');
    const anno = leggiAnno(req.query.anno);
    if (!(await esisteSocio(db, id))) {
      throw new ErroreApi(404, 'NON_TROVATO', 'Socio non trovato');
    }
    res.json(await riepilogoSocio(db, id, anno));
  });

  return router;
}
