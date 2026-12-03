// Segnalazioni del socio: lettura del contesto per l'LLM, creazione con classificazione
// e elenco. Lo usano /api/me/segnalazioni e (per leggiContesto) il comando di recupero.
//
// La segnalazione si salva SEMPRE: se l'LLM è lento, giù o risponde male, l'INSERT
// parte lo stesso con categoria, urgenza e impianto_id_llm a null. Un solo INSERT:
// così il trigger dello storico non scatta e non resta nulla da aggiornare dopo.

import { datiNonValidi } from '../errori.js';
import { classificaSegnalazione } from './llm/classifica.js';

// Una sola query: impianti, categorie, urgenze (la più urgente prima) e comune del socio.
// Con $1 null il comune del socio è null. Le liste vuote restano '[]', mai null.
const SQL_CONTESTO = `
  SELECT
    (SELECT COALESCE(json_agg(json_build_object('id', i.id, 'nome', i.nome, 'comune', i.comune)
                              ORDER BY i.id), '[]'::json)
       FROM impianto i) AS impianti,
    (SELECT COALESCE(json_agg(json_build_object('codice', c.codice, 'descrizione', c.descrizione)
                              ORDER BY c.codice), '[]'::json)
       FROM categoria_segnalazione c) AS categorie,
    (SELECT COALESCE(json_agg(json_build_object('codice', u.codice, 'descrizione', u.descrizione)
                              ORDER BY u.ordine), '[]'::json)
       FROM urgenza u) AS urgenze,
    (SELECT s.comune FROM socio s WHERE s.id = $1) AS comune_socio`;

const SQL_INSERISCI = `
  INSERT INTO segnalazione
    (socio_id, impianto_id, impianto_id_llm, canale, testo,
     categoria_llm, urgenza_llm, categoria, urgenza, stato)
  VALUES ($1, $2, $3, 'portale', $4, $5, $6, $5, $6, 'aperta')
  RETURNING id, ts, canale, testo, categoria, urgenza, stato, impianto_id`;

const SQL_ELENCO = `
  SELECT id, ts, canale, testo, categoria, urgenza, stato, impianto_id
  FROM segnalazione
  WHERE socio_id = $1
  ORDER BY ts DESC, id DESC`;

export async function leggiContesto(db, socioId) {
  const { rows } = await db.query(SQL_CONTESTO, [socioId ?? null]);
  const riga = rows[0] ?? {};
  return {
    impianti: riga.impianti ?? [],
    categorie: riga.categorie ?? [],
    urgenze: riga.urgenze ?? [],
    comuneSocio: riga.comune_socio ?? null,
  };
}

// Forma pubblica (docs/api.md): mai le colonne *_llm, ts ISO in UTC.
function formaPubblica(riga) {
  return {
    id: riga.id,
    ts: new Date(riga.ts).toISOString(),
    canale: riga.canale,
    testo: riga.testo,
    categoria: riga.categoria ?? null,
    urgenza: riga.urgenza ?? null,
    stato: riga.stato,
    impianto_id: riga.impianto_id ?? null,
  };
}

// Chiama l'LLM senza mai lanciare: qualunque problema diventa «non classificata».
async function classifica(llm, configLlm, { testo, contesto }) {
  try {
    const esito = await classificaSegnalazione(llm, {
      testo,
      impianti: contesto.impianti,
      comuneSocio: contesto.comuneSocio,
      categorie: contesto.categorie,
      urgenze: contesto.urgenze,
      timeoutMs: configLlm?.timeoutMs,
    });
    return {
      classificazione: esito?.classificazione ?? null,
      errore: esito?.errore ?? 'risposta_non_valida',
    };
  } catch {
    return { classificazione: null, errore: 'errore_llm' };
  }
}

// `testo` arriva già ripulito e nei limiti; `impiantoId` è null o un intero positivo.
// Se l'impianto indicato dal socio non esiste → 400 (non un 500 da chiave esterna).
export async function creaSegnalazione(db, llm, configLlm, { socioId, testo, impiantoId = null }) {
  const contesto = await leggiContesto(db, socioId);
  if (impiantoId !== null && !contesto.impianti.some((i) => i.id === impiantoId)) {
    throw datiNonValidi('impianto_id non corrisponde a nessun impianto');
  }

  const inizio = Date.now();
  const { classificazione, errore } = await classifica(llm, configLlm, { testo, contesto });
  // Solo esito e durata: mai il testo del socio né la chiave.
  const esito = classificazione ? 'classificata' : `non classificata: ${errore}`;
  console.log(`Segnalazione LLM: ${esito} (${Date.now() - inizio} ms)`);

  const { rows } = await db.query(SQL_INSERISCI, [
    socioId,
    impiantoId ?? classificazione?.impianto_id ?? null,
    classificazione?.impianto_id ?? null,
    testo,
    classificazione?.categoria ?? null,
    classificazione?.urgenza ?? null,
  ]);
  return formaPubblica(rows[0]);
}

export async function elencoSegnalazioni(db, socioId) {
  const { rows } = await db.query(SQL_ELENCO, [socioId]);
  return rows.map(formaPubblica);
}
