// Test della query del riepilogo su PostgreSQL vero (PGlite, vedi db-vero.js).
// I test di me.test.js usano un database finto e non eseguono l'SQL: qui sì.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { riepilogoSocio } from '../src/servizi/riepilogo.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Socio storico',   'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Socio di giugno', 'famiglia', 'Pinerolo', '2026-06-15');

    -- 1 kWh ogni ora dal 1 maggio al 30 giugno 2026 per entrambi i soci,
    -- più qualche ora di fine 2025 (non deve entrare nel 2026)
    INSERT INTO consumo_orario (socio_id, ts, kwh)
    SELECT s.id, ora, 1
    FROM (VALUES (1), (2)) AS s(id),
         generate_series('2025-12-31T20:00:00Z'::timestamptz, '2025-12-31T23:00:00Z', '1 hour') AS ora
    UNION ALL
    SELECT s.id, ora, 1
    FROM (VALUES (1), (2)) AS s(id),
         generate_series('2026-05-01T00:00:00Z'::timestamptz, '2026-06-30T23:00:00Z', '1 hour') AS ora;

    -- Il batch ha calcolato solo giugno, e per il socio 2 parte dall'adesione
    INSERT INTO ripartizione_mensile (socio_id, mese, kwh_condivisi, incentivo_eur, co2_evitata_kg) VALUES
      (1, '2026-06-01', 300, 41.40, 120),
      (2, '2026-06-01', 150, 20.70, 60);
  `);
});

after(() => db.close());

test('socio storico: conta tutti i mesi dell\'anno, non le ore del 2025', async () => {
  const r = await riepilogoSocio(db, 1, 2026);
  assert.deepEqual(r.mesi.map((m) => [m.mese, m.kwh_consumati]), [
    ['2026-05', 744], // 31 giorni × 24 ore
    ['2026-06', 720], // 30 × 24
  ]);
  assert.equal(r.kwh_consumati, 1464);
  assert.equal(r.mesi[0].kwh_condivisi, null); // maggio: batch non ancora calcolato
  assert.equal(r.incentivo_eur, 41.4);
});

test('socio che aderisce a metà anno: niente mesi prima, mese di adesione parziale', async () => {
  const r = await riepilogoSocio(db, 2, 2026);
  assert.deepEqual(r.mesi.map((m) => m.mese), ['2026-06']); // maggio non compare
  assert.equal(r.mesi[0].kwh_consumati, 384); // dal 15 giugno 00:00 UTC: 16 giorni × 24 ore
  assert.equal(r.kwh_consumati, 384);
  assert.equal(r.kwh_condivisi, 150);
  assert.equal(r.incentivo_eur, 20.7);
});

test('anno prima dell\'adesione: nessun mese e totali vuoti', async () => {
  const r = await riepilogoSocio(db, 2, 2025);
  assert.deepEqual(r, {
    anno: 2025, kwh_consumati: 0, kwh_condivisi: null, incentivo_eur: null, co2_evitata_kg: null, mesi: [],
  });
});

test('un socio non vede i consumi di un altro', async () => {
  const r = await riepilogoSocio(db, 99, 2026);
  assert.deepEqual(r.mesi, []);
});
