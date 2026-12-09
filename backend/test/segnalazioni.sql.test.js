// Query delle segnalazioni su PostgreSQL vero (PGlite, vedi db-vero.js): contesto per
// l'LLM, INSERT ed elenco del POST/GET, UPDATE del comando di recupero con i trigger
// dello schema (colonne *_llm immutabili, storico che ignora la prima classificazione).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { creaDbVero } from './db-vero.js';
import { creaLlm } from '../src/servizi/llm/client.js';
import {
  attendiClassificazioni,
  creaSegnalazione,
  elencoSegnalazioni,
  leggiContesto,
  salvaClassificazione,
} from '../src/servizi/segnalazioni.js';
import { classificaArretrate } from '../src/servizi/recupero.js';

const llm = creaLlm({ provider: 'finto' });
const configLlm = { timeoutMs: 5000, batchTimeoutMs: 20000, batchPausaMs: 0 };

let db;
const logOriginale = console.log;

before(async () => {
  console.log = () => {}; // creaSegnalazione registra esito e durata: qui non serve
  db = await creaDbVero();
  await db.exec(`
    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (1, 'Socio uno', 'famiglia', 'Pinerolo', '2024-01-01'),
      (2, 'Socio due', 'famiglia', 'Buriasco', '2024-01-01');
    INSERT INTO impianto (id, nome, comune, lat, lon, kwp, inclinazione_gradi, azimut_gradi, data_attivazione) VALUES
      (3, 'Tetto scuola Pinerolo', 'Pinerolo', 44.88, 7.33, 20, 30, 0, '2024-01-01'),
      (2, 'Capannone artigiano Buriasco', 'Buriasco', 44.87, 7.41, 50, 10, 0, '2024-01-01');
  `);
});

after(async () => {
  console.log = logOriginale;
  await db.close();
});

test('leggiContesto: impianti per id, 6 categorie, urgenze dalla più urgente, comune del socio', async () => {
  const c = await leggiContesto(db, 1);
  assert.deepEqual(c.impianti, [
    { id: 2, nome: 'Capannone artigiano Buriasco', comune: 'Buriasco' },
    { id: 3, nome: 'Tetto scuola Pinerolo', comune: 'Pinerolo' },
  ]);
  assert.equal(c.categorie.length, 6);
  assert.deepEqual(c.urgenze.map((u) => u.codice), ['alta', 'media', 'bassa']);
  assert.equal(c.comuneSocio, 'Pinerolo');
});

test('leggiContesto: socio null o inesistente → comune null, liste comunque piene', async () => {
  for (const id of [null, 999]) {
    const c = await leggiContesto(db, id);
    assert.equal(c.comuneSocio, null);
    assert.equal(c.impianti.length, 2);
  }
});

test('creaSegnalazione: risponde subito non classificata, poi la classificazione arriva con un UPDATE senza storico', async () => {
  const prima = await creaSegnalazione(db, llm, configLlm, { socioId: 1, testo: 'domanda sulle assemblee' });
  const seconda = await creaSegnalazione(db, llm, configLlm, {
    socioId: 1,
    testo: "l'inverter di Tetto scuola Pinerolo è spento",
  });
  // La risposta del POST non aspetta l'LLM.
  assert.equal(seconda.categoria, null);
  assert.equal(seconda.urgenza, null);
  assert.equal(seconda.impianto_id, null);
  assert.match(seconda.ts, /Z$/);

  await attendiClassificazioni();

  const { rows } = await db.query(
    'SELECT categoria_llm, impianto_id_llm, categoria, urgenza, impianto_id FROM segnalazione WHERE id = $1',
    [seconda.id],
  );
  assert.deepEqual(rows[0], {
    categoria_llm: 'guasto_impianto',
    impianto_id_llm: 3,
    categoria: 'guasto_impianto',
    urgenza: 'alta',
    impianto_id: 3,
  });
  // La prima classificazione automatica non è una modifica fatta da una persona.
  const storico = await db.query('SELECT count(*)::int AS n FROM storico_segnalazione');
  assert.equal(storico.rows[0].n, 0);

  const elenco = await elencoSegnalazioni(db, 1);
  assert.deepEqual(elenco.map((s) => s.id), [seconda.id, prima.id]);
  assert.equal(elenco[0].categoria, 'guasto_impianto');
  assert.equal(JSON.stringify(elenco).includes('_llm'), false);
  assert.deepEqual(await elencoSegnalazioni(db, 2), []);
});

test("creaSegnalazione: l'impianto indicato dal socio resta anche se l'LLM ne propone un altro", async () => {
  const s = await creaSegnalazione(db, llm, configLlm, {
    socioId: 2,
    testo: "l'inverter di Tetto scuola Pinerolo è spento",
    impiantoId: 2,
  });
  assert.equal(s.impianto_id, 2);
  await attendiClassificazioni();
  const { rows } = await db.query('SELECT impianto_id, impianto_id_llm FROM segnalazione WHERE id = $1', [s.id]);
  assert.deepEqual(rows[0], { impianto_id: 2, impianto_id_llm: 3 });
  await db.query('DELETE FROM segnalazione WHERE id = $1', [s.id]);
});

test('salvaClassificazione: su una riga già classificata non scrive e restituisce 0', async () => {
  const s = await creaSegnalazione(db, llm, configLlm, { socioId: 2, testo: 'vorrei uscire dalla comunità' });
  await attendiClassificazioni();
  const scritte = await salvaClassificazione(db, s.id, { categoria: 'reclamo', urgenza: 'alta', impianto_id: null });
  assert.equal(scritte, 0);
  const { rows } = await db.query('SELECT categoria FROM segnalazione WHERE id = $1', [s.id]);
  assert.equal(rows[0].categoria, 'adesione_recesso');
  await db.query('DELETE FROM segnalazione WHERE id = $1', [s.id]);
});

test("creaSegnalazione: se l'operatore corregge prima che arrivi l'LLM, la sua categoria resta", async () => {
  let sblocca;
  const lento = { completa: (args) => new Promise((r) => { sblocca = () => r(llm.completa(args)); }) };
  const s = await creaSegnalazione(db, lento, configLlm, { socioId: 2, testo: 'la bolletta di marzo è sbagliata' });
  await db.query("UPDATE segnalazione SET categoria = 'reclamo' WHERE id = $1", [s.id]);
  while (!sblocca) await new Promise((r) => setImmediate(r));
  sblocca();
  await attendiClassificazioni();
  const { rows } = await db.query('SELECT categoria, categoria_llm, urgenza FROM segnalazione WHERE id = $1', [s.id]);
  assert.deepEqual(rows[0], { categoria: 'reclamo', categoria_llm: 'bolletta_pagamenti', urgenza: 'media' });
  await db.query('DELETE FROM storico_segnalazione WHERE segnalazione_id = $1', [s.id]);
  await db.query('DELETE FROM segnalazione WHERE id = $1', [s.id]);
});

test('recupero: classifica le righe senza *_llm, non tocca quelle già classificate né lo storico', async () => {
  // Una segnalazione arrivata senza classificazione (LLM giù) e una corretta dall'operatore.
  const { rows } = await db.query(`
    INSERT INTO segnalazione (socio_id, canale, testo, categoria, stato) VALUES
      (2, 'email', 'la bolletta di marzo è sbagliata', NULL, 'aperta'),
      (2, 'email', 'vorrei uscire dalla comunità', 'reclamo', 'aperta')
    RETURNING id`);
  const [libera, corretta] = rows.map((r) => r.id);
  const giaClassificate = await db.query(
    'SELECT count(*)::int AS n FROM segnalazione WHERE categoria_llm IS NOT NULL',
  );

  // PGlite è una sola connessione: connect() restituisce lo stesso db (il lock funziona uguale).
  const dbConConnect = { ...db, connect: async () => ({ query: db.query, release: () => {} }) };
  const esito = await classificaArretrate({ db: dbConConnect, llm, configLlm, log: () => {}, attendi: async () => {} });
  assert.deepEqual(
    { classificate: esito.classificate, errori: esito.errori, bloccato: esito.bloccato },
    { classificate: 2, errori: 0, bloccato: false },
  );

  const dopo = await db.query(
    'SELECT id, categoria_llm, categoria, urgenza FROM segnalazione WHERE id = ANY($1) ORDER BY id',
    [[libera, corretta]],
  );
  assert.deepEqual(dopo.rows, [
    { id: libera, categoria_llm: 'bolletta_pagamenti', categoria: 'bolletta_pagamenti', urgenza: 'media' },
    // la categoria dell'operatore resta; l'urgenza, vuota, la riempie l'LLM
    { id: corretta, categoria_llm: 'adesione_recesso', categoria: 'reclamo', urgenza: 'bassa' },
  ]);
  const storico = await db.query('SELECT count(*)::int AS n FROM storico_segnalazione');
  assert.equal(storico.rows[0].n, 0);

  // Le righe del POST erano già state classificate in sottofondo: il recupero non le ha riprese.
  assert.equal(giaClassificate.rows[0].n, 2);
  const secondo = await classificaArretrate({ db: dbConConnect, llm, configLlm, log: () => {}, attendi: async () => {} });
  assert.equal(secondo.classificate, 0);
});

test("limite di invii: contano solo le segnalazioni dal portale del socio nell'ultima ora", async () => {
  await db.exec(`
    INSERT INTO socio (id, nome, tipo, comune, data_adesione) VALUES
      (3, 'Socio tre', 'famiglia', 'Pinerolo', '2024-01-01');
    INSERT INTO segnalazione (socio_id, canale, testo, stato, ts) VALUES
      (3, 'portale', 'mezz''ora fa', 'aperta', now() - interval '30 minutes'),
      (3, 'portale', 'dieci minuti fa', 'aperta', now() - interval '10 minutes'),
      (3, 'portale', 'due ore fa', 'aperta', now() - interval '2 hours'),
      (3, 'email',   'email di adesso', 'aperta', now()),
      (2, 'portale', 'altro socio', 'aperta', now());
  `);
  const invia = (testo) => creaSegnalazione(db, null, configLlm, { socioId: 3, testo, maxOra: 3 });

  // 2 recenti dal portale (quella di 2 ore fa, l'email e l'altro socio non contano): la terza passa
  const terza = await invia('terza');
  assert.equal(terza.stato, 'aperta');

  await assert.rejects(invia('quarta'), (err) => {
    assert.equal(err.status, 429);
    assert.equal(err.codice, 'TROPPE_RICHIESTE');
    // la più vecchia della finestra (30 minuti fa) esce fra circa 1800 s
    const attesa = Number(err.intestazioni['Retry-After']);
    assert.ok(attesa > 1700 && attesa <= 1800, `Retry-After ${attesa}`);
    return true;
  });

  const { rows } = await db.query(
    "SELECT count(*)::int AS n FROM segnalazione WHERE socio_id = 3 AND canale = 'portale'",
  );
  assert.equal(rows[0].n, 4, 'la quarta non è stata salvata');
});
