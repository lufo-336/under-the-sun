// Recupero delle segnalazioni rimaste senza classificazione (npm run classifica).
//
// Un advisory lock di Postgres impedisce due recuperi insieme. Per ogni riga: una
// chiamata all'LLM (mai dentro una transazione) e poi un UPDATE singolo che scrive solo
// se le tre colonne *_llm sono ancora nulle, così non tocca correzioni dell'operatore
// né impianti già indicati. Con `prova` classifica e registra nel log, ma non scrive.

import { LlmLimite } from './llm/client.js';
import { classificaSegnalazione } from './llm/classifica.js';
import { leggiContesto } from './segnalazioni.js';

const SQL_LOCK = `SELECT pg_try_advisory_lock(hashtext('uts_classifica_segnalazioni')) AS ottenuto`;
const SQL_UNLOCK = `SELECT pg_advisory_unlock(hashtext('uts_classifica_segnalazioni'))`;

const SQL_AGGIORNA = `
  UPDATE segnalazione
  SET categoria_llm = $2, urgenza_llm = $3, impianto_id_llm = $4,
      categoria   = COALESCE(categoria, $2),
      urgenza     = COALESCE(urgenza, $3),
      impianto_id = COALESCE(impianto_id, $4)
  WHERE id = $1 AND categoria_llm IS NULL AND urgenza_llm IS NULL AND impianto_id_llm IS NULL`;

// Attesa se l'LLM non indica Retry-After; attesa massima accettata (oltre, la riga
// resta non classificata invece di bloccare il recupero); nuovi tentativi per riga a
// quota esaurita; errori di fila dopo i quali ci si ferma.
const ATTESA_LIMITE_PREDEFINITA_MS = 30000;
const ATTESA_LIMITE_MAX_MS = 120000;
const NUOVI_TENTATIVI_MAX = 2;
const ERRORI_DI_FILA_MAX = 5;

const attesaReale = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

function costruisciSelezione({ limite, id }) {
  const parametri = [];
  let sql = `
  SELECT id, socio_id, testo
  FROM segnalazione
  WHERE categoria_llm IS NULL AND urgenza_llm IS NULL AND impianto_id_llm IS NULL`;
  if (id !== null) {
    parametri.push(id);
    sql += ` AND id = $${parametri.length}`;
  }
  sql += `
  ORDER BY id`;
  if (limite !== null) {
    parametri.push(limite);
    sql += ` LIMIT $${parametri.length}`;
  }
  return { sql, parametri };
}

// Classifica una riga. Su LlmLimite aspetta e riprova la stessa riga (al massimo
// NUOVI_TENTATIVI_MAX volte: a quota esaurita niente cicli infiniti). Se l'attesa
// chiesta supera ATTESA_LIMITE_MAX_MS non aspetta: la riga resta non classificata.
// Non lancia mai: qualunque problema dell'LLM diventa classificazione null.
async function classificaRiga(llm, configLlm, contesto, testo, attendi, log) {
  let tentativi = 0;
  for (;;) {
    try {
      const esito = await classificaSegnalazione(llm, {
        testo,
        impianti: contesto.impianti,
        comuneSocio: contesto.comuneSocio,
        categorie: contesto.categorie,
        urgenze: contesto.urgenze,
        timeoutMs: configLlm.batchTimeoutMs,
        rilanciaLimite: true,
      });
      return esito?.classificazione ?? null;
    } catch (err) {
      if (!(err instanceof LlmLimite) || tentativi >= NUOVI_TENTATIVI_MAX) return null;
      const attesaMs = err.attesaMs ?? ATTESA_LIMITE_PREDEFINITA_MS;
      if (attesaMs > ATTESA_LIMITE_MAX_MS) {
        log(`Limite LLM: attesa richiesta di ${Math.round(attesaMs / 1000)} s, oltre il massimo di ${ATTESA_LIMITE_MAX_MS / 1000} s`);
        return null;
      }
      tentativi += 1;
      await attendi(attesaMs);
    }
  }
}

// → { classificate, rimaste, errori, bloccato, fermato }
// `rimaste`: righe selezionate in questa esecuzione e non classificate (non il totale nel db).
// `bloccato`: un altro recupero è in corso (nulla è stato fatto).
// `fermato`: interrotto dopo troppi errori di fila.
export async function classificaArretrate({
  db,
  llm,
  configLlm,
  opzioni = {},
  log = console.log,
  attendi = attesaReale,
}) {
  const { limite = null, id = null, prova = false } = opzioni;

  // Il lock vale per la connessione: serve un client dedicato, rilasciato solo alla fine.
  const client = await db.connect();
  let lockPreso = false;
  try {
    const { rows } = await client.query(SQL_LOCK);
    if (!rows[0]?.ottenuto) {
      return { classificate: 0, rimaste: null, errori: 0, bloccato: true, fermato: false };
    }
    lockPreso = true;

    const selezione = costruisciSelezione({ limite, id });
    const { rows: righe } = await db.query(selezione.sql, selezione.parametri);

    let classificate = 0;
    let errori = 0;
    let erroriDiFila = 0;
    let fermato = false;

    for (let i = 0; i < righe.length; i += 1) {
      const riga = righe[i];
      if (i > 0) await attendi(configLlm.batchPausaMs);

      const contesto = await leggiContesto(db, riga.socio_id);
      const classificazione = await classificaRiga(llm, configLlm, contesto, riga.testo, attendi, log);

      if (classificazione === null) {
        errori += 1;
        erroriDiFila += 1;
        log(`Segnalazione ${riga.id}: non classificata`);
        if (erroriDiFila >= ERRORI_DI_FILA_MAX) {
          fermato = true;
          log(`Fermato: ${ERRORI_DI_FILA_MAX} segnalazioni di fila non classificate`);
          break;
        }
        continue;
      }

      erroriDiFila = 0;
      // Mai il testo nel log: solo id e valori proposti.
      const proposta = `${classificazione.categoria} / ${classificazione.urgenza} / impianto ${classificazione.impianto_id ?? 'nessuno'}`;

      if (prova) {
        classificate += 1;
        log(`Segnalazione ${riga.id}: ${proposta} (prova, non scritta)`);
        continue;
      }

      const esito = await db.query(SQL_AGGIORNA, [
        riga.id,
        classificazione.categoria,
        classificazione.urgenza,
        classificazione.impianto_id,
      ]);
      if (esito?.rowCount === 0) {
        // Qualcun altro l'ha classificata nel frattempo: la riga non si tocca.
        log(`Segnalazione ${riga.id}: già classificata da altri, saltata`);
        continue;
      }
      classificate += 1;
      log(`Segnalazione ${riga.id}: ${proposta}`);
    }

    return {
      classificate,
      rimaste: righe.length - classificate,
      errori,
      bloccato: false,
      fermato,
    };
  } finally {
    let daDistruggere = false;
    if (lockPreso) {
      try {
        await client.query(SQL_UNLOCK);
      } catch {
        // Se il rilascio fallisce chiudiamo la connessione: il lock cade con lei.
        daDistruggere = true;
      }
    }
    client.release(daDistruggere);
  }
}
