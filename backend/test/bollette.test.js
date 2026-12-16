// Test della rotta /api/me/bollette con database finto: permessi, socio del token, anno.
// La query vera è provata in bollette.sql.test.js.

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

// Ricorda i parametri delle query; numeric arriva come stringa se il driver non lo converte.
function dbFinto() {
  const db = {
    parametri: [],
    async query(sql, params = []) {
      db.parametri.push(params);
      if (sql.includes('DISTINCT')) return { rows: [{ anno: 2025 }, { anno: 2026 }] };
      if (sql.includes('FROM bolletta')) {
        return { rows: [{ mese: '2026-01', kwh: 149.31, importo_eur: '52.41' }] };
      }
      throw new Error(`query inattesa: ${sql}`);
    },
  };
  return db;
}

test('bollette: 401 senza token, 403 a operatore e admin', async () => {
  const app = creaApp({ db: dbFinto(), config });
  assert.equal((await request(app).get('/api/me/bollette')).status, 401);
  for (const ruolo of [OPERATORE, ADMIN]) {
    const res = await request(app).get('/api/me/bollette').set('Authorization', ruolo);
    assert.equal(res.status, 403);
    assert.equal(res.body.errore.codice, 'VIETATO');
  }
});

test('bollette: usa il socio del token e ignora un socio_id nella richiesta', async () => {
  const db = dbFinto();
  const app = creaApp({ db, config });
  const res = await request(app).get('/api/me/bollette?anno=2025&socio_id=99').set('Authorization', SOCIO);
  assert.equal(res.status, 200);
  assert.deepEqual(db.parametri, [[1, 2025], [1]]);
});

test('bollette: senza anno usa il 2026 e restituisce numeri, non stringhe', async () => {
  const app = creaApp({ db: dbFinto(), config });
  const res = await request(app).get('/api/me/bollette').set('Authorization', SOCIO);
  assert.deepEqual(res.body, {
    anno: 2026,
    anni_disponibili: [2025, 2026],
    kwh: 149.3,
    importo_eur: 52.41,
    bollette: [{ mese: '2026-01', kwh: 149.3, importo_eur: 52.41 }],
  });
});

test('bollette: anno non valido → 400', async () => {
  const app = creaApp({ db: dbFinto(), config });
  for (const anno of ['abc', '1999', '2101', '26']) {
    const res = await request(app).get(`/api/me/bollette?anno=${anno}`).set('Authorization', SOCIO);
    assert.equal(res.status, 400, `anno=${anno}`);
    assert.equal(res.body.errore.codice, 'DATI_NON_VALIDI');
  }
});
