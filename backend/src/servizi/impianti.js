// Impianti: elenco, dettaglio e serie produzione reale + prevista.
// Le risposte seguono docs/api.md; le date sono stringhe ISO in UTC.

import { UNITA } from './consumi.js';

const COLONNE_ELENCO = `
  i.id, i.nome, i.comune, i.lat, i.lon, i.kwp,
  to_char(i.data_attivazione, 'YYYY-MM-DD') AS data_attivazione,
  count(a.id)::int AS anomalie_aperte`;

const SQL_ELENCO = `
  SELECT ${COLONNE_ELENCO}
  FROM impianto i
  LEFT JOIN anomalia a ON a.impianto_id = i.id AND a.stato = 'aperta'
  GROUP BY i.id
  ORDER BY i.id`;

const SQL_DETTAGLIO = `
  SELECT ${COLONNE_ELENCO}, i.inclinazione_gradi, i.azimut_gradi
  FROM impianto i
  LEFT JOIN anomalia a ON a.impianto_id = i.id AND a.stato = 'aperta'
  WHERE i.id = $1
  GROUP BY i.id`;

const SQL_ESISTE = `SELECT 1 FROM impianto WHERE id = $1`;

const SQL_SERIE = `
  WITH reali AS (
    SELECT date_trunc($4, po.ts, 'UTC') AS ts, sum(po.kwh) AS kwh
    FROM produzione_oraria po
    WHERE po.impianto_id = $1 AND po.ts >= $2 AND po.ts < $3
    GROUP BY 1
  ),
  previsti AS (
    SELECT date_trunc($4, pp.ts, 'UTC') AS ts, sum(pp.kwh_previsti) AS kwh_previsti
    FROM previsione_produzione pp
    WHERE pp.impianto_id = $1 AND pp.ts >= $2 AND pp.ts < $3
    GROUP BY 1
  )
  SELECT to_char(coalesce(r.ts, p.ts) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS ts,
         r.kwh, p.kwh_previsti
  FROM reali r
  FULL JOIN previsti p ON p.ts = r.ts
  ORDER BY 1`;

const arrotonda = (valore) => (valore == null ? null : Math.round(valore * 100) / 100);

export async function elencoImpianti(db) {
  const { rows } = await db.query(SQL_ELENCO);
  return rows;
}

// → la riga di dettaglio, oppure null se l'impianto non esiste.
export async function dettaglioImpianto(db, id) {
  const { rows } = await db.query(SQL_DETTAGLIO, [id]);
  return rows[0] ?? null;
}

export async function esisteImpianto(db, id) {
  const { rows } = await db.query(SQL_ESISTE, [id]);
  return rows.length > 0;
}

// Serie della produzione tra da (inclusa) e a (esclusa): [{ ts, kwh, kwh_previsti }].
export async function produzioneImpianto(db, impiantoId, { da, a, granularita }) {
  const { rows } = await db.query(SQL_SERIE, [impiantoId, da, a, UNITA[granularita]]);
  return rows.map((r) => ({ ts: r.ts, kwh: arrotonda(r.kwh), kwh_previsti: arrotonda(r.kwh_previsti) }));
}
