// Test delle query della coda segnalazioni dell'operatore su PostgreSQL vero (PGlite).
// Copre ordinamento, filtri, paginazione, dettaglio e correzione con storico.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import {
  correggiSegnalazione,
  dettaglioSegnalazione,
  elencoSegnalazioniOperatore,
} from '../src/servizi/segnalazioni.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Maria Rossi', 'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Forno Gianni', 'impresa', 'Pinerolo', '2024-01-01');

    -- Chi agisce nel PATCH finisce in storico_segnalazione.utente_id (chiave esterna).
    INSERT INTO utente (id, email, password_hash, ruolo, socio_id) VALUES
      (1, 'admin@example.com', 'x', 'admin',     NULL),
      (2, 'op@example.com',    'x', 'operatore', NULL);

    INSERT INTO impianto (id, nome, comune, lat, lon, kwp, inclinazione_gradi, azimut_gradi, data_attivazione) VALUES
      (1, 'Tetto scuola',   'Pinerolo', 44.88, 7.35, 180, 30, 0, '2024-04-01'),
      (2, 'Tetto palestra', 'Pinerolo', 44.89, 7.36, 50,  20, 0, '2025-01-01');

    INSERT INTO segnalazione
      (id, socio_id, impianto_id, ts, canale, testo, categoria, urgenza, stato, categoria_llm, urgenza_llm, impianto_id_llm)
    VALUES
      (10, 1, 1, '2026-06-01T09:00:00Z', 'portale', 'Testo 10', 'informazioni', 'media', 'aperta', 'informazioni', 'media', 1),
      (11, 1, 1, '2026-06-02T09:00:00Z', 'portale', 'Testo 11', 'reclamo',      'alta',  'aperta', 'reclamo',      'alta',  1),
      (12, 2, 2, '2026-06-03T09:00:00Z', 'portale', 'Testo 12', 'reclamo',      'bassa', 'chiusa', 'reclamo',      'bassa', 2),
      (13, 2, 2, '2026-06-04T09:00:00Z', 'portale', 'Testo 13', NULL,           NULL,    'aperta', NULL,           NULL,    NULL),
      (14, 1, 1, '2026-06-05T09:00:00Z', 'portale', 'Testo 14', 'guasto_impianto', 'alta', 'aperta', 'guasto_impianto', 'alta', 1);
  `);
});

after(() => db.close());

test('coda ordinata per urgenza (alta → bassa, non classificate in fondo) poi data', async () => {
  const { dati, totale } = await elencoSegnalazioniOperatore(db, { offset: 0, perPagina: 50 });
  assert.equal(totale, 5);
  assert.deepEqual(dati.map((s) => s.id), [14, 11, 10, 12, 13]);
  assert.equal(dati[0].ts, '2026-06-05T09:00:00.000Z');
});

test('filtri per stato, categoria e urgenza', async () => {
  const aperti = await elencoSegnalazioniOperatore(db, { stato: 'aperta', offset: 0, perPagina: 50 });
  assert.deepEqual(aperti.dati.map((s) => s.id), [14, 11, 10, 13]);

  const reclami = await elencoSegnalazioniOperatore(db, { categoria: 'reclamo', offset: 0, perPagina: 50 });
  assert.deepEqual(reclami.dati.map((s) => s.id), [11, 12]);

  const alte = await elencoSegnalazioniOperatore(db, { urgenza: 'alta', offset: 0, perPagina: 50 });
  assert.deepEqual(alte.dati.map((s) => s.id), [14, 11]);
});

test('paginazione: LIMIT/OFFSET e totale indipendente dalla pagina', async () => {
  const prima = await elencoSegnalazioniOperatore(db, { offset: 0, perPagina: 2 });
  assert.deepEqual(prima.dati.map((s) => s.id), [14, 11]);
  assert.equal(prima.totale, 5);

  const seconda = await elencoSegnalazioniOperatore(db, { offset: 2, perPagina: 2 });
  assert.deepEqual(seconda.dati.map((s) => s.id), [10, 12]);
});

test('dettaglio: include le colonne *_llm; 99 → null', async () => {
  const s = await dettaglioSegnalazione(db, 10);
  assert.equal(s.categoria, 'informazioni');
  assert.equal(s.categoria_llm, 'informazioni');
  assert.equal(s.urgenza_llm, 'media');
  assert.equal(s.impianto_id_llm, 1);
  assert.equal(await dettaglioSegnalazione(db, 99), null);
});

test('correzione: aggiorna i campi in uso, non le *_llm, e scrive lo storico con l\'utente', async () => {
  const s = await correggiSegnalazione(db, {
    id: 10,
    utenteId: 2,
    campi: { categoria: 'reclamo', urgenza: 'alta', stato: 'in_corso' },
  });
  assert.equal(s.categoria, 'reclamo');
  assert.equal(s.urgenza, 'alta');
  assert.equal(s.stato, 'in_corso');
  // Le colonne originali dell'LLM restano.
  assert.equal(s.categoria_llm, 'informazioni');
  assert.equal(s.urgenza_llm, 'media');

  const { rows } = await db.query(
    `SELECT campo, utente_id, valore_prima, valore_dopo
     FROM storico_segnalazione WHERE segnalazione_id = 10 ORDER BY id`,
  );
  assert.deepEqual(
    rows.map((r) => [r.campo, r.utente_id, r.valore_prima, r.valore_dopo]),
    [
      ['stato', 2, 'aperta', 'in_corso'],
      ['categoria', 2, 'informazioni', 'reclamo'],
      ['urgenza', 2, 'media', 'alta'],
    ],
  );
});

test('correzione: id inesistente → null; impianto inesistente → 400', async () => {
  assert.equal(await correggiSegnalazione(db, { id: 99, utenteId: 1, campi: { stato: 'chiusa' } }), null);

  await assert.rejects(
    () => correggiSegnalazione(db, { id: 11, utenteId: 1, campi: { impianto_id: 99 } }),
    (err) => err.status === 400 && err.codice === 'DATI_NON_VALIDI',
  );
});

test('correzione: cambio impianto registrato nello storico', async () => {
  const s = await correggiSegnalazione(db, { id: 11, utenteId: 1, campi: { impianto_id: 2 } });
  assert.equal(s.impianto_id, 2);

  const { rows } = await db.query(
    `SELECT utente_id, valore_prima, valore_dopo FROM storico_segnalazione
     WHERE segnalazione_id = 11 AND campo = 'impianto_id'`,
  );
  assert.deepEqual(rows, [{ utente_id: 1, valore_prima: '1', valore_dopo: '2' }]);
});
