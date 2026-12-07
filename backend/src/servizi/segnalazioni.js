// Segnalazioni del socio: lettura del contesto per l'LLM, creazione, classificazione in
// sottofondo ed elenco. Lo usano /api/me/segnalazioni e il comando di recupero.
//
// Il POST salva e risponde subito, senza aspettare l'LLM (sul piano gratuito può metterci
// da 1 a 20 s). La classificazione parte dopo, in sottofondo, e scrive con un UPDATE che
// riempie solo ciò che è ancora vuoto: le correzioni dell'operatore restano. La prima
// classificazione automatica non entra nello storico (migrazione 20261130090000).
// Se il server si ferma prima che l'LLM risponda, ci pensa `npm run classifica`.

import { datiNonValidi, troppeRichieste } from '../errori.js';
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
  INSERT INTO segnalazione (socio_id, impianto_id, canale, testo, stato)
  VALUES ($1, $2, 'portale', $3, 'aperta')
  RETURNING id, ts, canale, testo, categoria, urgenza, stato, impianto_id`;

// Segnalazioni dal portale del socio nell'ultima ora (indice ix_segnalazione_socio_ts) e
// fra quanti secondi la più vecchia esce dalla finestra.
const SQL_RECENTI = `
  SELECT count(*)::int AS recenti,
         extract(epoch FROM min(ts) + interval '1 hour' - now()) AS attesa_s
  FROM segnalazione
  WHERE socio_id = $1 AND canale = 'portale' AND ts > now() - interval '1 hour'`;

// Scrive solo se le tre *_llm sono ancora nulle (si scrivono una volta sola) e non
// sovrascrive categoria, urgenza e impianto già messi da una persona.
const SQL_SALVA_CLASSIFICAZIONE = `
  UPDATE segnalazione
  SET categoria_llm = $2, urgenza_llm = $3, impianto_id_llm = $4,
      categoria   = COALESCE(categoria, $2),
      urgenza     = COALESCE(urgenza, $3),
      impianto_id = COALESCE(impianto_id, $4)
  WHERE id = $1 AND categoria_llm IS NULL AND urgenza_llm IS NULL AND impianto_id_llm IS NULL`;

// Classificazioni partite e non ancora finite: i test e lo spegnimento del server le aspettano.
const inCorso = new Set();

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

// → righe scritte secondo il driver (0 se nel frattempo la riga era già stata classificata).
export async function salvaClassificazione(db, id, classificazione) {
  const { rowCount } = await db.query(SQL_SALVA_CLASSIFICAZIONE, [
    id,
    classificazione.categoria,
    classificazione.urgenza,
    classificazione.impianto_id ?? null,
  ]);
  return rowCount;
}

// Aspetta le classificazioni in sottofondo ancora in corso. Non lancia mai.
export async function attendiClassificazioni() {
  while (inCorso.size > 0) {
    await Promise.allSettled([...inCorso]);
  }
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

// Ogni segnalazione è una chiamata all'LLM: oltre `maxOra` invii nell'ultima ora → 429,
// prima di leggere il contesto e senza INSERT. Due invii contemporanei possono superare
// il limite di uno: per proteggere la quota basta così, senza lock.
async function controllaLimite(db, socioId, maxOra) {
  const { rows } = await db.query(SQL_RECENTI, [socioId]);
  const { recenti, attesa_s: attesa } = rows[0];
  if (recenti >= maxOra) {
    throw troppeRichieste(
      `Hai già inviato ${recenti} segnalazioni nell'ultima ora: il massimo è ${maxOra}. Riprova più tardi.`,
      Number(attesa),
    );
  }
}

// `testo` arriva già ripulito e nei limiti; `impiantoId` è null o un intero positivo.
// Se l'impianto indicato dal socio non esiste → 400 (non un 500 da chiave esterna).
export async function creaSegnalazione(db, llm, configLlm, { socioId, testo, impiantoId = null, maxOra = 5 }) {
  await controllaLimite(db, socioId, maxOra);
  const contesto = await leggiContesto(db, socioId);
  if (impiantoId !== null && !contesto.impianti.some((i) => i.id === impiantoId)) {
    throw datiNonValidi('impianto_id non corrisponde a nessun impianto');
  }

  const { rows } = await db.query(SQL_INSERISCI, [socioId, impiantoId, testo]);
  const segnalazione = formaPubblica(rows[0]);
  if (llm) avviaClassificazione(db, llm, configLlm, { id: segnalazione.id, testo, contesto });
  return segnalazione;
}

// Classifica in sottofondo: nessuno aspetta il risultato, quindi non deve mai lanciare.
// Nei log solo id, esito e durata: mai il testo del socio né la chiave.
function avviaClassificazione(db, llm, configLlm, { id, testo, contesto }) {
  const lavoro = (async () => {
    const inizio = Date.now();
    const { classificazione, errore } = await classifica(llm, configLlm, { testo, contesto });
    const durata = Date.now() - inizio;
    if (!classificazione) {
      console.log(`Segnalazione ${id}: non classificata (${errore}, ${durata} ms)`);
      return;
    }
    const scritte = await salvaClassificazione(db, id, classificazione);
    const esito = scritte === 0 ? 'già classificata, nulla da scrivere' : 'classificata';
    console.log(`Segnalazione ${id}: ${esito} (${durata} ms)`);
  })()
    .catch((err) => {
      console.error(`Segnalazione ${id}: classificazione non salvata (${err?.message ?? err})`);
    })
    .finally(() => inCorso.delete(lavoro));
  inCorso.add(lavoro);
}

export async function elencoSegnalazioni(db, socioId) {
  const { rows } = await db.query(SQL_ELENCO, [socioId]);
  return rows.map(formaPubblica);
}
