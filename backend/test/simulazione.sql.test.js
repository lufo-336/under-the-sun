// Test della formula provvisoria del simulatore su PostgreSQL vero (PGlite).
// Se la formula cambia con il team dati, cambiano anche questi numeri.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { simulaSocio } from '../src/servizi/simulazione.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO parametro (chiave, valore, fonte) VALUES
      ('tariffa_premio_eur_kwh', 0.13, 'test'),
      ('fattore_co2_kg_kwh', 0.4133, 'test');

    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Socio con ripartizione', 'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Socio senza ripartizione', 'famiglia', 'Pinerolo', '2024-01-01');

    -- Socio 1: 100 kWh a giugno, ripartizione già calcolata (20 condivisi, 2,60 €).
    INSERT INTO consumo_orario (socio_id, ts, kwh)
    SELECT 1, ora, 1
    FROM generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-05T03:00:00Z', '1 hour') AS ora;

    INSERT INTO ripartizione_mensile (socio_id, mese, kwh_condivisi, incentivo_eur, co2_evitata_kg) VALUES
      (1, '2026-06-01', 20, 2.60, 8.266);

    -- Socio 2: 50 kWh a giugno, nessuna ripartizione (batch non ancora passato).
    INSERT INTO consumo_orario (socio_id, ts, kwh)
    SELECT 2, ora, 1
    FROM generate_series('2026-06-01T00:00:00Z'::timestamptz, '2026-06-02T01:00:00Z', '1 hour') AS ora;
  `);
});

after(() => db.close());

test('senza input: stima uguale ai dati reali del socio', async () => {
  assert.deepEqual(await simulaSocio(db, 1, {}, 2026), {
    kwh_condivisi_stimati: 20,
    incentivo_eur_stimato: 2.6,
    co2_evitata_kg_stimata: 8.3,
    confronto_attuale: { kwh_condivisi: 20, incentivo_eur: 2.6 },
  });
});

test('spostando il 20% del consumo annuo: +20 kWh condivisi, incentivo al tasso attuale', async () => {
  assert.deepEqual(await simulaSocio(db, 1, { quotaPct: 20 }, 2026), {
    kwh_condivisi_stimati: 40,
    incentivo_eur_stimato: 5.2,
    co2_evitata_kg_stimata: 16.5,
    confronto_attuale: { kwh_condivisi: 20, incentivo_eur: 2.6 },
  });
});

test('consumo annuo e quota espliciti: tetto al consumo totale', async () => {
  // 200 kWh × 50% = 100 spostati; 20 già condivisi + 100 = 120 (sotto il tetto di 200).
  assert.deepEqual(await simulaSocio(db, 1, { consumoAnnuoKwh: 200, quotaPct: 50 }, 2026), {
    kwh_condivisi_stimati: 120,
    incentivo_eur_stimato: 15.6,
    co2_evitata_kg_stimata: 49.6,
    confronto_attuale: { kwh_condivisi: 20, incentivo_eur: 2.6 },
  });

  // 50 kWh × 100% = 50, ma non si supera il consumo annuo: 50.
  const pieno = await simulaSocio(db, 1, { consumoAnnuoKwh: 50, quotaPct: 100 }, 2026);
  assert.equal(pieno.kwh_condivisi_stimati, 50);
});

test('senza ripartizione: tasso dalla tariffa premio nei parametri', async () => {
  const r = await simulaSocio(db, 2, { consumoAnnuoKwh: 100, quotaPct: 10 }, 2026);
  assert.equal(r.kwh_condivisi_stimati, 10);
  assert.equal(r.incentivo_eur_stimato, 1.3); // 10 × 0,13
  assert.equal(r.confronto_attuale.kwh_condivisi, null);
  assert.equal(r.confronto_attuale.incentivo_eur, null);
});
