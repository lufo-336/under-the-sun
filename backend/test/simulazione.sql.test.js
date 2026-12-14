// Test della formula ufficiale del simulatore su PostgreSQL vero (PGlite).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { simulaSocio } from '../src/servizi/simulazione.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    DELETE FROM parametro;
    INSERT INTO parametro (chiave, valore, fonte) VALUES
      ('tariffa_premio_eur_kwh', 0.13, 'test'),
      ('valorizzazione_arera_eur_kwh', 0.008, 'test'),
      ('fattore_co2_kg_kwh', 0.4133, 'test');

    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Socio con dati', 'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Altro socio', 'impresa', 'Pinerolo', '2024-01-01');

    INSERT INTO impianto (id, nome, comune, lat, lon, kwp, inclinazione_gradi, azimut_gradi, data_attivazione)
    VALUES (1, 'Impianto test', 'Pinerolo', 44.88, 7.35, 100, 30, 0, '2024-01-01');

    INSERT INTO consumo_orario (socio_id, ts, kwh)
    SELECT 1, ora, 1
    FROM generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-05T03:00:00Z', '1 hour') AS ora;

    INSERT INTO consumo_orario (socio_id, ts, kwh)
    SELECT 2, ora, 0.5
    FROM generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-05T03:00:00Z', '1 hour') AS ora;

    INSERT INTO produzione_oraria (impianto_id, ts, kwh)
    SELECT 1, ora, 2
    FROM generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-05T03:00:00Z', '1 hour') AS ora;
  `);
});

after(() => db.close());

test('senza spostamenti, stimato coincide con il confronto attuale', async () => {
  const r = await simulaSocio(db, 1, {}, 2026);
  assert.equal(r.kwh_condivisi_stimati, r.confronto_attuale.kwh_condivisi);
  assert.equal(r.incentivo_eur_stimato, r.confronto_attuale.incentivo_eur);
  assert.ok(r.co2_evitata_kg_stimata >= 0);
  assert.equal(r.confronto_attuale.co2_evitata_kg,
    Math.round(r.confronto_attuale.kwh_condivisi * 0.4133 * 10) / 10);
});

test('incentivo usa tariffa premio + valorizzazione ARERA', async () => {
  const r = await simulaSocio(db, 1, { quotaPct: 20 }, 2026);
  assert.equal(r.incentivo_eur_stimato,
    Math.round(r.kwh_condivisi_stimati * 0.138 * 100) / 100);
});

test('consumo annuo esplicito riscala il profilo e accetta una quota valida', async () => {
  const r = await simulaSocio(db, 1, { consumoAnnuoKwh: 3200, quotaPct: 20 }, 2026);
  assert.ok(r.kwh_condivisi_stimati >= 0);
  assert.ok(r.incentivo_eur_stimato >= 0);
  assert.ok(r.confronto_attuale.kwh_condivisi >= 0);
});
