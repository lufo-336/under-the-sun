// Test della query dei consumi su PostgreSQL vero (PGlite, vedi db-vero.js).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { consumiSocio, leggiParametriConsumi } from '../src/servizi/consumi.js';

let db;
const serie = (socioId, query) => consumiSocio(db, socioId, leggiParametriConsumi(query));

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Socio storico',   'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Socio di giugno', 'famiglia', 'Pinerolo', '2026-06-15');

    -- Consumi reali: 0,5 kWh ogni ora dal 1 al 30 giugno 2026 (fino al 30/6 23:00 UTC)
    INSERT INTO consumo_orario (socio_id, ts, kwh)
    SELECT s.id, ora, 0.5
    FROM (VALUES (1), (2)) AS s(id),
         generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-30T23:00:00Z', '1 hour') AS ora;

    -- Previsioni: 0,4 kWh ogni ora dal 30 giugno al 1 luglio (luglio = futuro, senza consumi reali)
    INSERT INTO previsione_consumo (socio_id, ts, kwh_previsti)
    SELECT s.id, ora, 0.4
    FROM (VALUES (1), (2)) AS s(id),
         generate_series('2026-06-30T00:00:00Z'::timestamptz, '2026-07-01T23:00:00Z', '1 hour') AS ora;
  `);
});

after(() => db.close());

test('ora: una riga per ora, kwh_previsti null dove non c\'è previsione', async () => {
  const r = await serie(1, { da: '2026-06-01', a: '2026-06-02', granularita: 'ora' });
  assert.equal(r.length, 24);
  assert.deepEqual(r[0], { ts: '2026-06-01T00:00:00Z', kwh: 0.5, kwh_previsti: null });
  assert.equal(r[23].ts, '2026-06-01T23:00:00Z');
});

test('giorno: somme per giorno UTC, reali e previsti, kwh null nel futuro', async () => {
  const r = await serie(1, { da: '2026-06-29', a: '2026-07-02', granularita: 'giorno' });
  assert.deepEqual(r, [
    { ts: '2026-06-29T00:00:00Z', kwh: 12, kwh_previsti: null },
    { ts: '2026-06-30T00:00:00Z', kwh: 12, kwh_previsti: 9.6 },
    { ts: '2026-07-01T00:00:00Z', kwh: null, kwh_previsti: 9.6 }, // solo previsione
  ]);
});

test('mese: a esclusa e mesi in UTC', async () => {
  const r = await serie(1, { da: '2026-06-01', a: '2026-07-01', granularita: 'mese' });
  assert.deepEqual(r, [{ ts: '2026-06-01T00:00:00Z', kwh: 360, kwh_previsti: 9.6 }]); // 720 ore × 0,5
});

test('socio che aderisce il 15 giugno: niente prima dell\'adesione', async () => {
  const r = await serie(2, { da: '2026-06-01', a: '2026-07-01', granularita: 'mese' });
  assert.deepEqual(r, [{ ts: '2026-06-01T00:00:00Z', kwh: 192, kwh_previsti: 9.6 }]); // 16 giorni × 24 × 0,5

  const prima = await serie(2, { da: '2026-06-01', a: '2026-06-15', granularita: 'giorno' });
  assert.deepEqual(prima, []);
});

test('un socio non vede i consumi di un altro, periodo senza dati → []', async () => {
  assert.deepEqual(await serie(99, { da: '2026-06-01', a: '2026-06-02' }), []);
  assert.deepEqual(await serie(1, { da: '2025-01-01', a: '2025-02-01' }), []);
});
