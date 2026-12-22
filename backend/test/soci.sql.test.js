// Test dell'elenco soci dell'admin su PostgreSQL vero (PGlite, vedi db-vero.js).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { elencoSoci, esisteSocio } from '../src/servizi/soci.js';

let db;

before(async () => {
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Maria Rossi',  'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Forno Gianni', 'impresa',  'Pinerolo', '2024-03-15'),
      (3, 'Scuola media', 'ente',     'Cavour',   '2025-09-01');
  `);
});

after(() => db.close());

test('elenco paginato: ordine per id, totale indipendente dalla pagina', async () => {
  const prima = await elencoSoci(db, { offset: 0, perPagina: 2 });
  assert.equal(prima.totale, 3);
  assert.deepEqual(prima.dati.map((s) => s.id), [1, 2]);
  assert.equal(prima.dati[1].data_adesione, '2024-03-15');

  const seconda = await elencoSoci(db, { offset: 2, perPagina: 2 });
  assert.deepEqual(seconda.dati.map((s) => s.id), [3]);
});

test('filtro per tipo: solo quel tipo, e il totale conta solo i filtrati', async () => {
  const imprese = await elencoSoci(db, { offset: 0, perPagina: 50, tipo: 'impresa' });
  assert.deepEqual(imprese.dati.map((s) => s.nome), ['Forno Gianni']);
  assert.equal(imprese.totale, 1);

  // Oltre l'ultima pagina: nessuna riga, ma il totale resta quello del filtro.
  const oltre = await elencoSoci(db, { offset: 50, perPagina: 50, tipo: 'impresa' });
  assert.deepEqual(oltre, { dati: [], totale: 1 });
});

test('esisteSocio: 1 sì, 99 no', async () => {
  assert.equal(await esisteSocio(db, 1), true);
  assert.equal(await esisteSocio(db, 99), false);
});
