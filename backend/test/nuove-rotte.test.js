// Permessi e validazione delle nuove rotte Sprint 2, con database finto.
// I successi "con dati" sono coperti dai test SQL dei servizi.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { creaApp } from '../src/app.js';
import { firmaToken } from '../src/auth.js';

const config = { jwtSegreto: 'segreto-di-test', jwtScadenza: '1h' };
const token = (utente) => `Bearer ${firmaToken(utente, config)}`;
const SOCIO = token({ id: 3, ruolo: 'socio', socio_id: 1 });
const OPERATORE = token({ id: 2, ruolo: 'operatore', socio_id: null });
const ADMIN = token({ id: 1, ruolo: 'admin', socio_id: null });

// Database finto: elenchi vuoti e conteggi a 0. Le query non previste falliscono.
function dbVuoto() {
  const query = async (sql) => {
    if (sql.includes('AS totale')) return { rows: [{ totale: 0 }] };
    return { rows: [] };
  };
  return { query, connect: async () => ({ query, release: () => {} }) };
}

const app = () => creaApp({ db: dbVuoto(), config });

test('rotte nuova area: 401 senza token, 403 al ruolo sbagliato', async () => {
  const nuove = [
    '/api/impianti',
    '/api/anomalie',
    '/api/segnalazioni',
    '/api/comunita/kpi',
  ];
  for (const url of nuove) {
    assert.equal((await request(app()).get(url)).status, 401, url);
    assert.equal((await request(app()).get(url).set('Authorization', SOCIO)).status, 403, url);
  }
  assert.equal((await request(app()).get('/api/soci')).status, 401);
  assert.equal((await request(app()).get('/api/soci').set('Authorization', OPERATORE)).status, 403);
  assert.equal((await request(app()).get('/api/soci').set('Authorization', ADMIN)).status, 200);
});

test('impianti: id non valido 400, inesistente 404, elenco 200', async () => {
  assert.equal((await request(app()).get('/api/impianti/abc').set('Authorization', OPERATORE)).status, 400);
  assert.equal((await request(app()).get('/api/impianti/99').set('Authorization', OPERATORE)).status, 404);
  assert.equal((await request(app()).get('/api/impianti').set('Authorization', OPERATORE)).status, 200);
});

test('impianti/:id/produzione: servono da, a e granularita valida', async () => {
  const a = app();
  assert.equal(
    (await request(a).get('/api/impianti/1/produzione').set('Authorization', OPERATORE)).status,
    400,
  );
  assert.equal(
    (await request(a).get('/api/impianti/1/produzione?da=2026-06-01&a=2026-06-02&granularita=anno').set('Authorization', OPERATORE)).status,
    400,
  );
});

test('anomalie: filtro non valido 400, PATCH senza stato 400, stato non valido 400', async () => {
  const a = app();
  assert.equal(
    (await request(a).get('/api/anomalie?tipo=xyz').set('Authorization', OPERATORE)).status,
    400,
  );
  assert.equal(
    (await request(a).patch('/api/anomalie/1').set('Authorization', OPERATORE).send({})).status,
    400,
  );
  assert.equal(
    (await request(a).patch('/api/anomalie/1').set('Authorization', OPERATORE).send({ stato: 'x' })).status,
    400,
  );
  // Stato valido ma anomalia inesistente → 404.
  assert.equal(
    (await request(a).patch('/api/anomalie/1').set('Authorization', OPERATORE).send({ stato: 'chiusa' })).status,
    404,
  );
});

test('segnalazioni: coda 200 vuota, pagina 0 → 400, correzione vuota → 400', async () => {
  const a = app();
  const coda = await request(a).get('/api/segnalazioni').set('Authorization', OPERATORE);
  assert.equal(coda.status, 200);
  assert.deepEqual(coda.body, { dati: [], totale: 0 });

  assert.equal(
    (await request(a).get('/api/segnalazioni?pagina=0').set('Authorization', OPERATORE)).status,
    400,
  );
  assert.equal(
    (await request(a).patch('/api/segnalazioni/1').set('Authorization', OPERATORE).send({})).status,
    400,
  );
  assert.equal(
    (await request(a).patch('/api/segnalazioni/1').set('Authorization', OPERATORE).send({ categoria: 'x' })).status,
    400,
  );
  // Impianto non intero → 400 prima ancora del database.
  assert.equal(
    (await request(a).patch('/api/segnalazioni/1').set('Authorization', OPERATORE).send({ impianto_id: 1.5 })).status,
    400,
  );
});

test('soci: tipo del contratto 200, tipo sconosciuto, vuoto o ripetuto 400', async () => {
  const a = app();
  for (const tipo of ['famiglia', 'impresa', 'ente']) {
    const res = await request(a).get(`/api/soci?tipo=${tipo}`).set('Authorization', ADMIN);
    assert.equal(res.status, 200, tipo);
  }
  for (const query of ['tipo=azienda', 'tipo=', 'tipo=ente&tipo=impresa']) {
    const res = await request(a).get(`/api/soci?${query}`).set('Authorization', ADMIN);
    assert.equal(res.status, 400, query);
    assert.equal(res.body.errore.codice, 'DATI_NON_VALIDI');
  }
});

test('soci/:id/riepilogo: id non valido 400, inesistente 404', async () => {
  assert.equal(
    (await request(app()).get('/api/soci/abc/riepilogo').set('Authorization', ADMIN)).status,
    400,
  );
  assert.equal(
    (await request(app()).get('/api/soci/99/riepilogo').set('Authorization', ADMIN)).status,
    404,
  );
});

test('comunita/kpi: anno non valido → 400', async () => {
  const a = app();
  for (const anno of ['1999', 'abcd', '2026.5']) {
    assert.equal(
      (await request(a).get(`/api/comunita/kpi?anno=${anno}`).set('Authorization', OPERATORE)).status,
      400,
      anno,
    );
  }
});

test('me/simulazione: quota fuori range 400, input validi 200 con la forma del contratto', async () => {
  const a = app();
  assert.equal(
    (await request(a).post('/api/me/simulazione').set('Authorization', SOCIO).send({ quota_spostata_ore_diurne_pct: 150 })).status,
    400,
  );
  assert.equal(
    (await request(a).post('/api/me/simulazione').set('Authorization', SOCIO).send({ consumo_annuo_kwh: -1 })).status,
    400,
  );

  const res = await request(a)
    .post('/api/me/simulazione')
    .set('Authorization', SOCIO)
    .send({ consumo_annuo_kwh: 3200, quota_spostata_ore_diurne_pct: 20 });
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body).sort(), [
    'co2_evitata_kg_stimata',
    'confronto_attuale',
    'incentivo_eur_stimato',
    'kwh_condivisi_stimati',
  ]);
});
