import { Router } from 'express';
import { autentica, richiediRuolo } from '../auth.js';
import { datiNonValidi, ErroreApi } from '../errori.js';
import { ID_MASSIMO, leggiId } from '../parametri.js';
import { leggiPaginazione } from '../paginazione.js';
import {
  correggiSegnalazione,
  dettaglioSegnalazione,
  elencoSegnalazioniOperatore,
} from '../servizi/segnalazioni.js';

const STATI = ['aperta', 'in_corso', 'chiusa'];
const CATEGORIE = [
  'guasto_impianto',
  'bolletta_pagamenti',
  'incentivi_ripartizione',
  'adesione_recesso',
  'informazioni',
  'reclamo',
];
const URGENZE = ['alta', 'media', 'bassa'];

// Coda delle segnalazioni (operatore, admin).
// GET   /api/segnalazioni?stato=&categoria=&urgenza=&pagina= → { dati, totale }
// GET   /api/segnalazioni/:id                                → dettaglio con *_llm
// PATCH /api/segnalazioni/:id { stato?, categoria?, urgenza?, impianto_id? } → corregge
export function rotteSegnalazioni({ db, config }) {
  const router = Router();
  router.use(autentica(config), richiediRuolo('operatore', 'admin'));

  router.get('/', async (req, res) => {
    const { offset, perPagina } = leggiPaginazione(req.query);
    const filtri = {
      stato: leggiEnum(req.query.stato, STATI, 'stato'),
      categoria: leggiEnum(req.query.categoria, CATEGORIE, 'categoria'),
      urgenza: leggiEnum(req.query.urgenza, URGENZE, 'urgenza'),
      offset,
      perPagina,
    };
    res.json(await elencoSegnalazioniOperatore(db, filtri));
  });

  router.get('/:id', async (req, res) => {
    const id = leggiId(req.params.id, 'Id della segnalazione');
    const segnalazione = await dettaglioSegnalazione(db, id);
    if (!segnalazione) {
      throw new ErroreApi(404, 'NON_TROVATO', 'Segnalazione non trovata');
    }
    res.json(segnalazione);
  });

  router.patch('/:id', async (req, res) => {
    const id = leggiId(req.params.id, 'Id della segnalazione');
    const campi = leggiCampi(req.body);
    const segnalazione = await correggiSegnalazione(db, { id, utenteId: req.utente.id, campi });
    if (!segnalazione) {
      throw new ErroreApi(404, 'NON_TROVATO', 'Segnalazione non trovata');
    }
    res.json(segnalazione);
  });

  return router;
}

// Solo i campi emendabili. Almeno uno deve esserci.
function leggiCampi(corpo) {
  if (!corpo || typeof corpo !== 'object') {
    throw datiNonValidi('Il corpo deve contenere almeno uno tra: stato, categoria, urgenza, impianto_id');
  }
  const campi = {};
  if ('stato' in corpo) {
    if (!STATI.includes(corpo.stato)) {
      throw datiNonValidi(`stato deve essere uno tra: ${STATI.join(', ')}`);
    }
    campi.stato = corpo.stato;
  }
  if ('categoria' in corpo) {
    if (!CATEGORIE.includes(corpo.categoria)) {
      throw datiNonValidi(`categoria deve essere una tra: ${CATEGORIE.join(', ')}`);
    }
    campi.categoria = corpo.categoria;
  }
  if ('urgenza' in corpo) {
    if (!URGENZE.includes(corpo.urgenza)) {
      throw datiNonValidi(`urgenza deve essere una tra: ${URGENZE.join(', ')}`);
    }
    campi.urgenza = corpo.urgenza;
  }
  if ('impianto_id' in corpo) {
    const valore = corpo.impianto_id;
    if (valore !== null && !(Number.isInteger(valore) && valore >= 1 && valore <= ID_MASSIMO)) {
      throw datiNonValidi('impianto_id deve essere un intero positivo oppure null');
    }
    campi.impianto_id = valore;
  }
  if (Object.keys(campi).length === 0) {
    throw datiNonValidi('Nessun campo da modificare: indica almeno uno tra stato, categoria, urgenza, impianto_id');
  }
  return campi;
}

function leggiEnum(valore, ammessi, nome) {
  if (valore === undefined) return null;
  if (!ammessi.includes(valore)) {
    throw datiNonValidi(`${nome} deve essere uno tra: ${ammessi.join(', ')}`);
  }
  return valore;
}
