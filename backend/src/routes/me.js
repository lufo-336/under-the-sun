import { Router } from 'express';
import { autentica, richiediRuolo } from '../auth.js';
import { datiNonValidi } from '../errori.js';
import { leggiAnno } from '../parametri.js';
import { bolletteSocio } from '../servizi/bollette.js';
import { consumiSocio, leggiParametriConsumi } from '../servizi/consumi.js';
import { riepilogoSocio } from '../servizi/riepilogo.js';
import { creaSegnalazione, elencoSegnalazioni } from '../servizi/segnalazioni.js';
import { simulaSocio } from '../servizi/simulazione.js';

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

  // GET /api/me/bollette?anno=2026: storico delle bollette (US-16), dal mese più vecchio
  router.get('/bollette', async (req, res) => {
    const anno = leggiAnno(req.query.anno);
    res.json(await bolletteSocio(db, req.utente.socio_id, anno));
  });

  // GET /api/me/consumi?da=2026-03-01&a=2026-03-02&granularita=ora (a esclusa)
  router.get('/consumi', async (req, res) => {
    const parametri = leggiParametriConsumi(req.query);
    res.json(await consumiSocio(db, req.utente.socio_id, parametri));
  });

  // POST /api/me/simulazione { consumo_annuo_kwh?, quota_spostata_ore_diurne_pct? }:
  // calcolo al volo, non salva nulla. Senza input usa i dati reali del socio.
  router.post('/simulazione', async (req, res) => {
    const corpo = req.body ?? {};
    const consumoAnnuoKwh = leggiNumeroOpzionale(corpo.consumo_annuo_kwh, 'consumo_annuo_kwh', 0, null);
    const quotaPct = leggiNumeroOpzionale(
      corpo.quota_spostata_ore_diurne_pct,
      'quota_spostata_ore_diurne_pct',
      0,
      100,
    );
    const anno = leggiAnno(undefined);
    res.json(await simulaSocio(db, req.utente.socio_id, { consumoAnnuoKwh, quotaPct }, anno));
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

// Facoltativo. Se c'è deve essere un numero finito >= minimo (e <= massimo, se indicato).
function leggiNumeroOpzionale(valore, nome, minimo, massimo) {
  if (valore === undefined || valore === null) return null;
  if (typeof valore !== 'number' || !Number.isFinite(valore) || valore < minimo || (massimo !== null && valore > massimo)) {
    const limite = massimo === null ? `>= ${minimo}` : `tra ${minimo} e ${massimo}`;
    throw datiNonValidi(`${nome} deve essere un numero ${limite}`);
  }
  return valore;
}

// Facoltativo. Se c'è deve essere un intero positivo; che esista lo controlla il servizio.
function leggiImpiantoId(valore) {
  if (valore === undefined || valore === null) return null;
  if (!Number.isInteger(valore) || valore <= 0) {
    throw datiNonValidi('impianto_id deve essere un numero intero positivo');
  }
  return valore;
}
