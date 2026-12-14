// Test delle query delle anomalie su PostgreSQL vero (PGlite, vedi db-vero.js).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { aggiornaStatoAnomalia, elencoAnomalie } from '../src/servizi/anomalie.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO impianto (id, nome, comune, lat, lon, kwp, inclinazione_gradi, azimut_gradi, data_attivazione) VALUES
      (1, 'Tetto scuola',   'Pinerolo', 44.88, 7.35, 180, 30, 0, '2024-04-01'),
      (2, 'Tetto palestra', 'Pinerolo', 44.89, 7.36, 50,  20, 0, '2025-01-01');

    INSERT INTO anomalia (id, impianto_id, inizio, fine, tipo, score, stato) VALUES
      (1, 1, '2026-06-01T10:00:00Z', '2026-06-01T12:00:00Z', 'guasto',    0.9, 'aperta'),
      (2, 1, '2026-05-20T08:00:00Z', NULL,                   'neve',      0.8, 'chiusa'),
      (3, 2, '2026-06-03T15:00:00Z', NULL,                   NULL,         NULL, 'aperta');
  `);
});

after(() => db.close());

test('elenco senza filtri: tutte, dalla più recente, date ISO e fine null', async () => {
  const righe = await elencoAnomalie(db, {});
  assert.deepEqual(righe.map((r) => r.id), [3, 1, 2]);
  assert.equal(righe[1].inizio, '2026-06-01T10:00:00Z');
  assert.equal(righe[1].fine, '2026-06-01T12:00:00Z');
  assert.equal(righe[0].fine, null);
  assert.equal(righe[0].tipo, null);
});

test('filtro per impianto, tipo e stato', async () => {
  assert.deepEqual((await elencoAnomalie(db, { impiantoId: 1 })).map((r) => r.id), [1, 2]);
  assert.deepEqual((await elencoAnomalie(db, { tipo: 'guasto' })).map((r) => r.id), [1]);
  assert.deepEqual((await elencoAnomalie(db, { stato: 'aperta' })).map((r) => r.id), [3, 1]);
});

test('filtro per intervallo sull\'inizio: da inclusa, a esclusa', async () => {
  const righe = await elencoAnomalie(db, {
    da: new Date('2026-06-01T00:00:00Z'),
    a: new Date('2026-07-01T00:00:00Z'),
  });
  assert.deepEqual(righe.map((r) => r.id), [3, 1]);
});

test('chiude un\'anomalia e restituisce la riga aggiornata; 99 → null', async () => {
  const chiusa = await aggiornaStatoAnomalia(db, 1, 'chiusa');
  assert.equal(chiusa.id, 1);
  assert.equal(chiusa.stato, 'chiusa');
  assert.equal(await aggiornaStatoAnomalia(db, 99, 'chiusa'), null);
});
