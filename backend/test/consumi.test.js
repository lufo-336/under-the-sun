// Test dei parametri di /api/me/consumi (?da=&a=&granularita=): non serve un database.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErroreApi } from '../src/errori.js';
import { leggiParametriConsumi } from '../src/servizi/consumi.js';

// Controlla che la lettura fallisca con un 400 DATI_NON_VALIDI.
function rifiuta(query) {
  assert.throws(
    () => leggiParametriConsumi(query),
    (err) => err instanceof ErroreApi && err.status === 400 && err.codice === 'DATI_NON_VALIDI',
    `doveva rifiutare ${JSON.stringify(query)}`,
  );
}

test('consumi: parametri validi, date in UTC e granularita giorno se manca', () => {
  assert.deepEqual(leggiParametriConsumi({ da: '2026-03-01', a: '2026-03-02', granularita: 'ora' }), {
    da: new Date('2026-03-01T00:00:00Z'),
    a: new Date('2026-03-02T00:00:00Z'),
    granularita: 'ora',
  });
  assert.equal(leggiParametriConsumi({ da: '2026-01-01', a: '2026-02-01' }).granularita, 'giorno');
});

test('consumi: da e a obbligatori e nel formato AAAA-MM-GG', () => {
  rifiuta({});
  rifiuta({ da: '2026-03-01' });
  rifiuta({ a: '2026-03-02' });
  rifiuta({ da: '01/03/2026', a: '2026-03-02' });
  rifiuta({ da: '2026-03-01T00:00:00Z', a: '2026-03-02' });
  rifiuta({ da: ['2026-03-01', '2026-03-05'], a: '2026-03-10' }); // ?da=...&da=... arriva come array
});

test('consumi: date che non esistono vengono rifiutate', () => {
  rifiuta({ da: '2026-02-30', a: '2026-03-02' });
  rifiuta({ da: '2026-13-01', a: '2027-01-02' });
  assert.ok(leggiParametriConsumi({ da: '2028-02-29', a: '2028-03-01' })); // 2028 è bisestile
});

test('consumi: a deve venire dopo da (a è esclusa)', () => {
  rifiuta({ da: '2026-03-01', a: '2026-03-01' });
  rifiuta({ da: '2026-03-02', a: '2026-03-01' });
});

test('consumi: granularita solo ora, giorno o mese', () => {
  rifiuta({ da: '2026-03-01', a: '2026-03-02', granularita: 'settimana' });
  rifiuta({ da: '2026-03-01', a: '2026-03-02', granularita: 'ORA' });
  rifiuta({ da: '2026-03-01', a: '2026-03-02', granularita: '' });
});

test('consumi: intervallo massimo 31 giorni per ora, 2 anni per giorno e mese', () => {
  assert.ok(leggiParametriConsumi({ da: '2026-03-01', a: '2026-04-01', granularita: 'ora' })); // 31 giorni
  rifiuta({ da: '2026-03-01', a: '2026-04-02', granularita: 'ora' });

  assert.ok(leggiParametriConsumi({ da: '2025-01-01', a: '2027-01-01', granularita: 'mese' })); // 730 giorni
  rifiuta({ da: '2025-01-01', a: '2027-01-03', granularita: 'giorno' });
});
