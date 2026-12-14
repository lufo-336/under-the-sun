// Test di KPI e serie energetica della comunità su PostgreSQL vero (PGlite, vedi db-vero.js).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { energiaComunita, kpiComunita } from '../src/servizi/comunita.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO parametro (chiave, valore, fonte) VALUES
      ('fattore_co2_kg_kwh', 0.4133, 'test');

    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Maria Rossi',  'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Forno Gianni', 'impresa',  'Pinerolo', '2024-01-01'),
      (3, 'Scuola media', 'ente',     'Pinerolo', '2024-01-01'),
      (4, 'Socio metà periodo', 'famiglia', 'Pinerolo', '2026-06-15');

    INSERT INTO impianto (id, nome, comune, lat, lon, kwp, inclinazione_gradi, azimut_gradi, data_attivazione) VALUES
      (1, 'Tetto scuola',   'Pinerolo', 44.88, 7.35, 100, 30, 0, '2024-04-01'),
      (2, 'Tetto palestra', 'Pinerolo', 44.89, 7.36, 50,  20, 0, '2025-01-01');

    INSERT INTO produzione_oraria (impianto_id, ts, kwh) VALUES
      (1, '2026-06-01T10:00:00Z', 10), (2, '2026-06-01T10:00:00Z', 5),
      (1, '2026-06-01T11:00:00Z', 10), (2, '2026-06-01T11:00:00Z', 5);

    INSERT INTO consumo_orario (socio_id, ts, kwh) VALUES
      (1, '2026-06-01T10:00:00Z', 8), (1, '2026-06-01T11:00:00Z', 12),
      (2, '2026-06-01T10:00:00Z', 4),
      (4, '2026-06-15T10:00:00Z', 6), (4, '2026-06-15T11:00:00Z', 9);

    INSERT INTO ripartizione_mensile (socio_id, mese, kwh_condivisi, incentivo_eur, co2_evitata_kg) VALUES
      (1, '2026-06-01', 100, 13.00, 41.33),
      (2, '2026-06-01', 50,   6.50, 20.665);

    INSERT INTO anomalia (id, impianto_id, inizio, stato) VALUES
      (1, 1, '2026-06-01T10:00:00Z', 'aperta'),
      (2, 2, '2026-05-01T10:00:00Z', 'chiusa');

    INSERT INTO segnalazione (id, socio_id, ts, canale, testo, stato) VALUES
      (1, 1, '2026-06-01T09:00:00Z', 'portale', 'A', 'aperta'),
      (2, 1, '2026-06-02T09:00:00Z', 'portale', 'B', 'chiusa');
  `);
});

after(() => db.close());

test('KPI: totali dell\'anno, somma per socio, conteggi anomalie e CO2 su produzione', async () => {
  assert.deepEqual(await kpiComunita(db, 2026), {
    anno: 2026,
    soci: 4,
    impianti: 2,
    kwp_totali: 150,
    kwh_prodotti: 30,
    kwh_condivisi: 150,
    incentivo_eur: 19.5,
    co2_evitata_kg: 12.4,
    anomalie_aperte: 1,
    segnalazioni_aperte: 1,
  });
});

test('KPI di un anno senza dati: produzione e ripartizione a 0', async () => {
  const kpi = await kpiComunita(db, 2030);
  assert.equal(kpi.kwh_prodotti, 0);
  assert.equal(kpi.kwh_condivisi, 0);
  assert.equal(kpi.incentivo_eur, 0);
  assert.equal(kpi.co2_evitata_kg, 0);
});

test('energia ora: min(immessa, prelevata) per singola ora', async () => {
  const r = await energiaComunita(db, {
    da: new Date('2026-06-01T00:00:00Z'),
    a: new Date('2026-06-02T00:00:00Z'),
    granularita: 'ora',
  });
  assert.deepEqual(r, [
    { ts: '2026-06-01T10:00:00Z', kwh_immessi: 15, kwh_prelevati: 12, kwh_condivisi: 12 },
    { ts: '2026-06-01T11:00:00Z', kwh_immessi: 15, kwh_prelevati: 12, kwh_condivisi: 12 },
  ]);
});

test('energia giorno: condivisa = somma dei min orari, non LEAST sui totali', async () => {
  const r = await energiaComunita(db, {
    da: new Date('2026-06-01T00:00:00Z'),
    a: new Date('2026-06-02T00:00:00Z'),
    granularita: 'giorno',
  });
  assert.deepEqual(r, [
    { ts: '2026-06-01T00:00:00Z', kwh_immessi: 30, kwh_prelevati: 24, kwh_condivisi: 24 },
  ]);
});

test('energia: consumi prima dell\'adesione sono esclusi', async () => {
  const r = await energiaComunita(db, {
    da: new Date('2026-06-01T00:00:00Z'),
    a: new Date('2026-07-01T00:00:00Z'),
    granularita: 'ora',
  });
  assert.ok(r.some(row => row.ts === '2026-06-15T10:00:00Z'));
  assert.ok(r.some(row => row.ts === '2026-06-15T11:00:00Z'));
  const prima = r.filter(row => row.ts < '2026-06-15T00:00:00Z');
  assert.equal(prima.length, 2);
});
