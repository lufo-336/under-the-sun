// Serie dei consumi di un socio per /api/me/consumi?da=&a=&granularita=
// leggiParametriConsumi controlla la richiesta, consumiSocio esegue la query.

import { datiNonValidi } from '../errori.js';

export const GRANULARITA = ['ora', 'giorno', 'mese'];

// Giorni massimi tra da e a per ogni granularità: senza limite una sola richiesta
// "ora" su due anni restituirebbe oltre 17 000 righe.
export const GIORNI_MASSIMI = { ora: 31, giorno: 731, mese: 731 };

const GIORNO_MS = 24 * 60 * 60 * 1000;

// "2026-03-01" → Date alla mezzanotte UTC; null se il formato o la data non esistono
// (es. 2026-02-30, che Date.UTC sposterebbe in silenzio al 2 marzo).
export function leggiData(valore) {
  if (typeof valore !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valore)) return null;
  const [anno, mese, giorno] = valore.split('-').map(Number);
  const data = new Date(Date.UTC(anno, mese - 1, giorno));
  return data.getUTCMonth() === mese - 1 && data.getUTCDate() === giorno ? data : null;
}

// Legge e controlla ?da=&a=&granularita= (req.query). Restituisce { da, a, granularita }
// con da e a come Date in UTC; a è esclusa. Lancia un 400 DATI_NON_VALIDI se qualcosa non va.
export function leggiParametriConsumi(query) {
  const da = leggiData(query.da);
  const a = leggiData(query.a);
  if (!da || !a) {
    throw datiNonValidi('da e a sono obbligatori nel formato AAAA-MM-GG, es. ?da=2026-03-01&a=2026-03-02');
  }
  if (a <= da) {
    throw datiNonValidi('a deve essere dopo da (a è esclusa: ?da=2026-03-01&a=2026-03-02 è un giorno)');
  }

  const granularita = query.granularita ?? 'giorno';
  if (!GRANULARITA.includes(granularita)) {
    throw datiNonValidi(`granularita deve essere una tra: ${GRANULARITA.join(', ')}`);
  }

  const giorni = (a - da) / GIORNO_MS;
  if (giorni > GIORNI_MASSIMI[granularita]) {
    throw datiNonValidi(
      `con granularita=${granularita} l'intervallo può essere al massimo di ${GIORNI_MASSIMI[granularita]} giorni`,
    );
  }

  return { da, a, granularita };
}

// Unità di date_trunc per ogni granularità (date_trunc vuole il nome inglese).
export const UNITA = { ora: 'hour', giorno: 'day', mese: 'month' };

// - Ore, giorni e mesi sono in UTC (date_trunc con fuso 'UTC'), come tutto il contratto.
// - Contano solo le ore da socio.data_adesione in poi, come nel riepilogo: prima il socio
//   non era nella comunità. Vale sia per i consumi reali sia per le previsioni.
// - Un periodo compare se ha consumi o previsioni: kwh è null dove c'è solo la previsione
//   (es. ore future), kwh_previsti è null dove il batch non ha ancora previsto.
const SQL_SERIE = `
  WITH periodo AS (
    SELECT greatest($2::timestamptz, s.data_adesione::timestamp AT TIME ZONE 'UTC') AS inizio
    FROM socio s
    WHERE s.id = $1
  ),
  reali AS (
    SELECT date_trunc($4, co.ts, 'UTC') AS ts, sum(co.kwh) AS kwh
    FROM consumo_orario co, periodo p
    WHERE co.socio_id = $1 AND co.ts >= p.inizio AND co.ts < $3
    GROUP BY 1
  ),
  previsti AS (
    SELECT date_trunc($4, pc.ts, 'UTC') AS ts, sum(pc.kwh_previsti) AS kwh_previsti
    FROM previsione_consumo pc, periodo p
    WHERE pc.socio_id = $1 AND pc.ts >= p.inizio AND pc.ts < $3
    GROUP BY 1
  )
  SELECT to_char(coalesce(r.ts, pr.ts) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS ts,
         r.kwh, pr.kwh_previsti
  FROM reali r
  FULL JOIN previsti pr ON pr.ts = r.ts
  ORDER BY 1`;

const arrotonda = (valore) => (valore == null ? null : Math.round(valore * 100) / 100);

// Serie dei consumi del socio tra da (inclusa) e a (esclusa): [{ ts, kwh, kwh_previsti }].
export async function consumiSocio(db, socioId, { da, a, granularita }) {
  const { rows } = await db.query(SQL_SERIE, [socioId, da, a, UNITA[granularita]]);
  return rows.map((r) => ({ ts: r.ts, kwh: arrotonda(r.kwh), kwh_previsti: arrotonda(r.kwh_previsti) }));
}
