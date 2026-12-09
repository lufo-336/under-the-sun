// Test dei controlli comuni sui parametri (src/parametri.js): npm test.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ID_MASSIMO, leggiId } from '../src/parametri.js';

test('leggiId: cifre tra 1 e il massimo di integer → numero', () => {
  assert.equal(leggiId('1'), 1);
  assert.equal(leggiId('42'), 42);
  assert.equal(leggiId('007'), 7);
  assert.equal(leggiId(String(ID_MASSIMO)), 2147483647);
});

test('leggiId: tutto il resto → 400 DATI_NON_VALIDI con il nome nel messaggio', () => {
  const non = ['', '0', '-1', '1.5', '1e3', '0x10', ' 7', '7 ', 'abc', String(ID_MASSIMO + 1), '3000000000', '9'.repeat(400)];
  for (const valore of [...non, undefined, null, 5]) {
    assert.throws(
      () => leggiId(valore, 'Id del verbale'),
      (err) => err.status === 400 && err.codice === 'DATI_NON_VALIDI' && err.message === 'Id del verbale non valido',
      `valore ${JSON.stringify(valore)}`,
    );
  }
  assert.throws(() => leggiId('abc'), { message: 'Id non valido' });
});
