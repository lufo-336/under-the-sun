// KPI e serie energetiche della comunità (operatore, admin).
//
// - I KPI dell'anno sommano la ripartizione mensile per socio per condivisione e incentivo.
// - La CO2 comunitaria è produzione totale × fattore CO2, come deciso dal team dati.
// - L'energia condivisa è min(immessa, prelevata) ora per ora, poi aggregata.

import { UNITA } from './consumi.js';

const SQL_KPI = `
  SELECT
    (SELECT count(*)::int FROM socio) AS soci,
    (SELECT count(*)::int FROM impianto) AS impianti,
    (SELECT coalesce(sum(kwp), 0) FROM impianto) AS kwp_totali,
    (SELECT coalesce(sum(kwh), 0) FROM produzione_oraria
       WHERE ts >= make_timestamptz($1::int, 1, 1, 0, 0, 0, 'UTC')
         AND ts <  make_timestamptz($1::int + 1, 1, 1, 0, 0, 0, 'UTC')) AS kwh_prodotti,
    (SELECT coalesce(sum(kwh_condivisi), 0) FROM ripartizione_mensile
       WHERE extract(year FROM mese)::int = $1::int) AS kwh_condivisi,
    (SELECT coalesce(sum(incentivo_eur), 0) FROM ripartizione_mensile
       WHERE extract(year FROM mese)::int = $1::int) AS incentivo_eur,
    ((SELECT coalesce(sum(kwh), 0) FROM produzione_oraria
        WHERE ts >= make_timestamptz($1::int, 1, 1, 0, 0, 0, 'UTC')
          AND ts <  make_timestamptz($1::int + 1, 1, 1, 0, 0, 0, 'UTC'))
     * (SELECT coalesce(max(valore::numeric), 0) FROM parametro
        WHERE chiave = 'fattore_co2_kg_kwh')) AS co2_evitata_kg,
    (SELECT count(*)::int FROM anomalia WHERE stato = 'aperta') AS anomalie_aperte,
    (SELECT count(*)::int FROM segnalazione WHERE stato = 'aperta') AS segnalazioni_aperte`;

const arrotonda = (valore, cifre) =>
  valore == null ? null : Math.round(valore * 10 ** cifre) / 10 ** cifre;

export async function kpiComunita(db, anno) {
  const { rows } = await db.query(SQL_KPI, [anno]);
  const r = rows[0];
  return {
    anno,
    soci: r.soci,
    impianti: r.impianti,
    kwp_totali: arrotonda(r.kwp_totali, 1),
    kwh_prodotti: arrotonda(r.kwh_prodotti, 1),
    kwh_condivisi: arrotonda(r.kwh_condivisi, 1),
    incentivo_eur: arrotonda(r.incentivo_eur, 2),
    co2_evitata_kg: arrotonda(r.co2_evitata_kg, 1),
    anomalie_aperte: r.anomalie_aperte,
    segnalazioni_aperte: r.segnalazioni_aperte,
  };
}

// min(immessa, prelevata) nella stessa ora; un periodo compare se ha immesso o prelevato.
const SQL_ENERGIA = `
  WITH immessa_ora AS (
    SELECT ts, sum(kwh) AS kwh
    FROM produzione_oraria
    WHERE ts >= $1 AND ts < $2
    GROUP BY ts
  ),
  prelevata_ora AS (
    SELECT co.ts, sum(co.kwh) AS kwh
    FROM consumo_orario co
    JOIN socio s ON co.socio_id = s.id
    WHERE co.ts >= $1 AND co.ts < $2
      AND co.ts >= s.data_adesione::timestamp AT TIME ZONE 'UTC'
    GROUP BY co.ts
  ),
  oraria AS (
    SELECT coalesce(i.ts, p.ts) AS ts,
           i.kwh AS kwh_immessi,
           p.kwh AS kwh_prelevati,
           least(coalesce(i.kwh, 0), coalesce(p.kwh, 0)) AS kwh_condivisi
    FROM immessa_ora i
    FULL JOIN prelevata_ora p ON p.ts = i.ts
  )
  SELECT to_char(date_trunc($3, ts, 'UTC') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS ts,
         sum(kwh_immessi) AS kwh_immessi,
         sum(kwh_prelevati) AS kwh_prelevati,
         sum(kwh_condivisi) AS kwh_condivisi
  FROM oraria
  GROUP BY date_trunc($3, ts, 'UTC')
  ORDER BY 1`;

export async function energiaComunita(db, { da, a, granularita }) {
  const { rows } = await db.query(SQL_ENERGIA, [da, a, UNITA[granularita]]);
  return rows.map((r) => ({
    ts: r.ts,
    kwh_immessi: arrotonda(r.kwh_immessi, 2),
    kwh_prelevati: arrotonda(r.kwh_prelevati, 2),
    kwh_condivisi: arrotonda(r.kwh_condivisi, 2),
  }));
}
