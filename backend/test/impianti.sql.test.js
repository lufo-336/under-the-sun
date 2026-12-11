// Test delle query degli impianti su PostgreSQL vero (PGlite, vedi db-vero.js).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import {
  dettaglioImpianto,
  elencoImpianti,
  esisteImpianto,
  produzioneImpianto,
} from '../src/servizi/impianti.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO impianto (id, nome, comune, lat, lon, kwp, inclinazione_gradi, azimut_gradi, data_attivazione) VALUES
      (1, 'Tetto scuola', 'Pinerolo', 44.88, 7.35, 180, 30, 0,   '2024-04-01'),
      (2, 'Tetto palestra', 'Pinerolo', 44.89, 7.36, 50,  20, -10, '2025-01-01');

    -- Impianto 1: 0,5 kWh reale ogni ora il 1 giugno; previsione 0,4 il 1 e 2 giugno.
    INSERT INTO produzione_oraria (impianto_id, ts, kwh)
    SELECT 1, ora, 0.5
    FROM generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-01T23:00:00Z', '1 hour') AS ora;

    INSERT INTO previsione_produzione (impianto_id, ts, kwh_previsti)
    SELECT 1, ora, 0.4
    FROM generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-02T23:00:00Z', '1 hour') AS ora;

    INSERT INTO anomalia (id, impianto_id, inizio, tipo, score, stato) VALUES
      (1, 1, '2026-06-01T10:00:00Z', 'guasto', 0.9, 'aperta'),
      (2, 1, '2026-05-01T10:00:00Z', 'neve',   0.8, 'chiusa'),
      (3, 2, '2026-06-01T10:00:00Z', NULL,     NULL, 'aperta');
  `);
});

after(() => db.close());

test('elenco: tutti gli impianti con il numero di anomalie aperte', async () => {
  const righe = await elencoImpianti(db);
  assert.equal(righe.length, 2);
  assert.deepEqual(
    righe.map((r) => [r.id, r.anomalie_aperte]),
    [[1, 1], [2, 1]],
  );
});

test('dettaglio: anomalie aperte, data formattata, inclinazione e azimut; 99 → null', async () => {
  const impianto = await dettaglioImpianto(db, 1);
  assert.equal(impianto.nome, 'Tetto scuola');
  assert.equal(impianto.data_attivazione, '2024-04-01');
  assert.equal(impianto.anomalie_aperte, 1);
  assert.equal(impianto.inclinazione_gradi, 30);
  assert.equal(await dettaglioImpianto(db, 99), null);
});

test('esiste: 1 sì, 99 no', async () => {
  assert.equal(await esisteImpianto(db, 1), true);
  assert.equal(await esisteImpianto(db, 99), false);
});

test('produzione ora: reale e prevista, arrotondate, null dove manca', async () => {
  const r = await produzioneImpianto(db, 1, {
    da: new Date('2026-06-01T00:00:00Z'),
    a: new Date('2026-06-02T00:00:00Z'),
    granularita: 'ora',
  });
  assert.equal(r.length, 24);
  assert.deepEqual(r[0], { ts: '2026-06-01T00:00:00Z', kwh: 0.5, kwh_previsti: 0.4 });
});

test('produzione giorno: somma i kWh e include i giorni con sola previsione', async () => {
  const r = await produzioneImpianto(db, 1, {
    da: new Date('2026-06-01T00:00:00Z'),
    a: new Date('2026-06-03T00:00:00Z'),
    granularita: 'giorno',
  });
  assert.deepEqual(r, [
    { ts: '2026-06-01T00:00:00Z', kwh: 12, kwh_previsti: 9.6 },
    { ts: '2026-06-02T00:00:00Z', kwh: null, kwh_previsti: 9.6 },
  ]);
});

test('produzione: impianto o periodo senza dati → []', async () => {
  const vuoto = await produzioneImpianto(db, 2, {
    da: new Date('2026-06-01T00:00:00Z'),
    a: new Date('2026-06-02T00:00:00Z'),
    granularita: 'ora',
  });
  assert.deepEqual(vuoto, []);
});
