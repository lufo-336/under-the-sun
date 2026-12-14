import { Router } from 'express';
import { autentica, richiediRuolo } from '../auth.js';
import { datiNonValidi, ErroreApi } from '../errori.js';
import { leggiId } from '../parametri.js';
import { aggiornaStatoAnomalia, elencoAnomalie } from '../servizi/anomalie.js';
import { leggiData } from '../servizi/consumi.js';

const TIPI = ['guasto', 'sporcizia', 'stringa', 'neve'];
const STATI = ['aperta', 'chiusa'];

// Anomalie (operatore, admin).
// GET   /api/anomalie?impianto_id=&da=&a=&tipo=&stato= → elenco
// PATCH /api/anomalie/:id { stato }                    → chiude (o riapre) l'anomalia
export function rotteAnomalie({ db, config }) {
  const router = Router();
  router.use(autentica(config), richiediRuolo('operatore', 'admin'));

  router.get('/', async (req, res) => {
    const filtri = {
      impiantoId: leggiImpiantoId(req.query.impianto_id),
      da: leggiDataOpzionale(req.query.da, 'da'),
      a: leggiDataOpzionale(req.query.a, 'a'),
      tipo: leggiEnum(req.query.tipo, TIPI, 'tipo'),
      stato: leggiEnum(req.query.stato, STATI, 'stato'),
    };
    if (filtri.da && filtri.a && filtri.a <= filtri.da) {
      throw datiNonValidi('a deve essere dopo da (a è esclusa)');
    }
    res.json(await elencoAnomalie(db, filtri));
  });

  router.patch('/:id', async (req, res) => {
    const id = leggiId(req.params.id, "Id dell'anomalia");
    const stato = req.body?.stato;
    if (!STATI.includes(stato)) {
      throw datiNonValidi(`stato è obbligatorio e deve essere uno tra: ${STATI.join(', ')}`);
    }
    const anomalia = await aggiornaStatoAnomalia(db, id, stato);
    if (!anomalia) {
      throw new ErroreApi(404, 'NON_TROVATO', 'Anomalia non trovata');
    }
    res.json(anomalia);
  });

  return router;
}

function leggiImpiantoId(valore) {
  if (valore === undefined) return null;
  return leggiId(valore, "Id dell'impianto");
}

function leggiDataOpzionale(valore, nome) {
  if (valore === undefined) return null;
  const data = leggiData(valore);
  if (!data) throw datiNonValidi(`${nome} deve essere una data AAAA-MM-GG, es. ?${nome}=2026-06-01`);
  return data;
}

function leggiEnum(valore, ammessi, nome) {
  if (valore === undefined) return null;
  if (!ammessi.includes(valore)) {
    throw datiNonValidi(`${nome} deve essere uno tra: ${ammessi.join(', ')}`);
  }
  return valore;
}
