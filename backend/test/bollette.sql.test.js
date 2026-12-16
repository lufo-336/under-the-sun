// Test della query delle bollette su PostgreSQL vero (PGlite, vedi db-vero.js).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { bolletteSocio } from '../src/servizi/bollette.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Socio storico',   'famiglia', 'Pinerolo', '2024-06-01'),
      (2, 'Socio di giugno', 'impresa',  'Pinerolo', '2026-06-15'),
      (3, 'Socio senza bollette', 'famiglia', 'Pinerolo', '2026-01-01');

    -- Inserite in ordine sparso: la risposta deve uscire ordinata per mese
    INSERT INTO bolletta (id, socio_id, mese, kwh, importo_eur) VALUES
      (1, 1, '2026-02-01', 128.8456, 45.22),
      (2, 1, '2025-12-01', 145.9,    51.21),
      (3, 1, '2026-01-01', 149.3123, 52.41),
      (4, 1, '2024-11-01', 135.5,    47.56),
      (5, 2, '2026-01-01', 900,      315.90),
      (6, 2, '2026-06-01', 1000,     351.00);
  `);
});

after(() => db.close());

test('bollette dell\'anno in ordine di mese, con i totali', async () => {
  const r = await bolletteSocio(db, 1, 2026);
  assert.deepEqual(r, {
    anno: 2026,
    anni_disponibili: [2024, 2025, 2026],
    kwh: 278.2, // 128.8456 + 149.3123 = 278.1579: totale sui valori non arrotondati
    importo_eur: 97.63,
    bollette: [
      { mese: '2026-01', kwh: 149.3, importo_eur: 52.41 },
      { mese: '2026-02', kwh: 128.8, importo_eur: 45.22 },
    ],
  });
});

test('compaiono anche le bollette prima dell\'adesione', async () => {
  const r = await bolletteSocio(db, 2, 2026);
  assert.deepEqual(r.bollette.map((b) => b.mese), ['2026-01', '2026-06']); // aderisce il 15 giugno
  assert.equal(r.importo_eur, 666.9);
});

test('anno senza bollette: elenco vuoto e totali a 0, ma gli anni disponibili restano', async () => {
  const r = await bolletteSocio(db, 1, 2023);
  assert.deepEqual(r, { anno: 2023, anni_disponibili: [2024, 2025, 2026], kwh: 0, importo_eur: 0, bollette: [] });
});

test('socio senza bollette e un socio non vede quelle di un altro', async () => {
  assert.deepEqual(await bolletteSocio(db, 3, 2026), {
    anno: 2026, anni_disponibili: [], kwh: 0, importo_eur: 0, bollette: [],
  });
  assert.deepEqual((await bolletteSocio(db, 99, 2026)).bollette, []);
});
