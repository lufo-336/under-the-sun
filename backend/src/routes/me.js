import { Router } from 'express';
import { autentica, richiediRuolo } from '../auth.js';
import { datiNonValidi } from '../errori.js';
import { consumiSocio, leggiParametriConsumi } from '../servizi/consumi.js';
import { riepilogoSocio } from '../servizi/riepilogo.js';
import { creaSegnalazione, elencoSegnalazioni } from '../servizi/segnalazioni.js';

const MAX_TESTO = 2000;

// Area socio: /api/me/... Tutti gli endpoint usano il socio_id del token,
// mai un id che arriva dalla richiesta: così un socio vede solo i suoi dati.
export function rotteMe({ db, config, llm }) {
  const router = Router();
  router.use(autentica(config), richiediRuolo('socio'));

  // GET /api/me/riepilogo?anno=2026 (senza anno: l'anno in corso, in UTC)
  router.get('/riepilogo', async (req, res) => {
    const anno = leggiAnno(req.query.anno);
    res.json(await riepilogoSocio(db, req.utente.socio_id, anno));
  });

  // GET /api/me/consumi?da=2026-03-01&a=2026-03-02&granularita=ora (a esclusa)
  router.get('/consumi', async (req, res) => {
    const parametri = leggiParametriConsumi(req.query);
    res.json(await consumiSocio(db, req.utente.socio_id, parametri));
  });

  // GET /api/me/segnalazioni: solo quelle del socio, dalla più recente
  router.get('/segnalazioni', async (req, res) => {
    res.json(await elencoSegnalazioni(db, req.utente.socio_id));
  });

  // POST /api/me/segnalazioni { testo, impianto_id? }: si salva sempre, anche se l'LLM fallisce;
  // oltre SEGNALAZIONI_MAX_ORA invii nell'ultima ora → 429 TROPPE_RICHIESTE
  router.post('/segnalazioni', async (req, res) => {
    const corpo = req.body ?? {}; // in Express 5 senza corpo req.body è undefined
    const testo = leggiTesto(corpo.testo);
    const impiantoId = leggiImpiantoId(corpo.impianto_id);
    const segnalazione = await creaSegnalazione(db, llm, config.llm, {
      socioId: req.utente.socio_id,
      testo,
      impiantoId,
      maxOra: config.segnalazioniMaxOra,
    });
    res.status(201).json(segnalazione);
  });

  return router;
}

function leggiAnno(valore) {
  if (valore === undefined) return new Date().getUTCFullYear();
  if (typeof valore !== 'string' || !/^\d{4}$/.test(valore) || valore < '2000' || valore > '2100') {
    throw datiNonValidi('anno deve essere un anno tra 2000 e 2100, es. ?anno=2026');
  }
  return Number(valore);
}

function leggiTesto(valore) {
  const testo = typeof valore === 'string' ? valore.trim() : '';
  // PostgreSQL non accetta il carattere NUL in una colonna text: si rifiuta qui, non con un 500
  if (testo.includes('\u0000')) {
    throw datiNonValidi('testo non può contenere il carattere NUL');
  }
  const lunghezza = [...testo].length;
  if (lunghezza < 1 || lunghezza > MAX_TESTO) {
    throw datiNonValidi(`testo è obbligatorio, da 1 a ${MAX_TESTO} caratteri`);
  }
  return testo;
}

// Facoltativo. Se c'è deve essere un intero positivo; che esista lo controlla il servizio.
function leggiImpiantoId(valore) {
  if (valore === undefined || valore === null) return null;
  if (!Number.isInteger(valore) || valore <= 0) {
    throw datiNonValidi('impianto_id deve essere un numero intero positivo');
  }
  return valore;
}
