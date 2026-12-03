// Test del recupero delle segnalazioni non classificate: db e LLM finti, nessuna rete.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LlmLimite } from '../src/servizi/llm/client.js';
import { classificaArretrate } from '../src/servizi/recupero.js';

const configLlm = { batchTimeoutMs: 20000, batchPausaMs: 1200 };

const contestoDb = {
  impianti: [{ id: 1, nome: 'Tetto municipio', comune: 'Pinerolo' }],
  categorie: [
    { codice: 'guasto_impianto', descrizione: 'Guasto' },
    { codice: 'informazioni', descrizione: 'Informazioni' },
  ],
  urgenze: [
    { codice: 'alta', descrizione: 'Subito' },
    { codice: 'bassa', descrizione: 'Può attendere' },
  ],
  comune_socio: 'Pinerolo',
};

const VALIDA = '{"categoria":"guasto_impianto","urgenza":"alta","impianto_id":1}';

const compatta = (sql) => sql.replace(/\s+/g, ' ').trim();

function righe(n, primoId = 1) {
  return Array.from({ length: n }, (_, i) => ({
    id: primoId + i,
    socio_id: 10 + i,
    testo: `testo ${primoId + i}`,
  }));
}

// db finto con connect(): distingue le query dal contenuto della SQL.
function creaDbFinto({ lockOttenuto = true, righeDaClassificare = [], erroreSuSelezione = null } = {}) {
  const chiamate = [];
  const clientChiamate = [];
  const rilasci = [];
  const client = {
    async query(sql) {
      clientChiamate.push(sql);
      if (sql.includes('pg_try_advisory_lock')) return { rows: [{ ottenuto: lockOttenuto }] };
      return { rows: [{}] };
    },
    release(arg) {
      rilasci.push(arg);
    },
  };
  return {
    chiamate,
    clientChiamate,
    rilasci,
    async connect() {
      return client;
    },
    async query(sql, parametri = []) {
      chiamate.push({ sql, parametri });
      if (sql.includes('UPDATE segnalazione')) return { rows: [], rowCount: 1 };
      if (sql.includes('json_agg')) return { rows: [contestoDb] };
      if (sql.includes('FROM segnalazione')) {
        if (erroreSuSelezione) throw erroreSuSelezione;
        return { rows: righeDaClassificare };
      }
      throw new Error(`query inattesa: ${sql}`);
    },
    selezioni: () => chiamate.filter((c) => c.sql.includes('FROM segnalazione')),
    aggiornamenti: () => chiamate.filter((c) => c.sql.includes('UPDATE segnalazione')),
  };
}

// LLM che risponde seguendo un copione: gli Error vengono lanciati, il resto restituito.
// Finito il copione si ripete l'ultimo passo.
function llmDaCopione(passi) {
  const chiamate = [];
  return {
    chiamate,
    async completa(args) {
      chiamate.push(args);
      const passo = passi[Math.min(chiamate.length - 1, passi.length - 1)];
      if (passo instanceof Error) throw passo;
      return passo;
    },
  };
}

function ambiente() {
  const pause = [];
  const messaggi = [];
  return {
    pause,
    messaggi,
    attendi: async (ms) => {
      pause.push(ms);
    },
    log: (messaggio) => messaggi.push(messaggio),
  };
}

test('lock occupato → bloccato, nessuna chiamata LLM né lettura', async () => {
  const db = creaDbFinto({ lockOttenuto: false, righeDaClassificare: righe(2) });
  const llm = llmDaCopione([VALIDA]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.equal(esito.bloccato, true);
  assert.equal(llm.chiamate.length, 0);
  assert.equal(db.chiamate.length, 0);
  assert.equal(db.rilasci.length, 1);
  assert.ok(!db.clientChiamate.some((s) => s.includes('pg_advisory_unlock')));
});

test('seleziona solo righe con le tre *_llm nulle, ordinate per id; rispetta limite e id', async () => {
  const llm = llmDaCopione([VALIDA]);

  const db1 = creaDbFinto();
  await classificaArretrate({ db: db1, llm, configLlm, opzioni: {}, ...ambiente() });
  const sql1 = compatta(db1.selezioni()[0].sql);
  assert.match(sql1, /categoria_llm IS NULL AND urgenza_llm IS NULL AND impianto_id_llm IS NULL/);
  assert.match(sql1, /ORDER BY id/);
  assert.ok(!/LIMIT/.test(sql1));
  assert.ok(!/AND id =/.test(sql1));
  assert.deepEqual(db1.selezioni()[0].parametri, []);

  const db2 = creaDbFinto();
  await classificaArretrate({ db: db2, llm, configLlm, opzioni: { limite: 3 }, ...ambiente() });
  assert.match(compatta(db2.selezioni()[0].sql), /ORDER BY id LIMIT \$1$/);
  assert.deepEqual(db2.selezioni()[0].parametri, [3]);

  const db3 = creaDbFinto();
  await classificaArretrate({ db: db3, llm, configLlm, opzioni: { id: 7 }, ...ambiente() });
  assert.match(compatta(db3.selezioni()[0].sql), /AND id = \$1 ORDER BY id$/);
  assert.deepEqual(db3.selezioni()[0].parametri, [7]);

  const db4 = creaDbFinto();
  await classificaArretrate({ db: db4, llm, configLlm, opzioni: { id: 7, limite: 2 }, ...ambiente() });
  const sql4 = compatta(db4.selezioni()[0].sql);
  assert.match(sql4, /AND id = \$1 ORDER BY id LIMIT \$2$/);
  assert.deepEqual(db4.selezioni()[0].parametri, [7, 2]);
});

test('UPDATE con COALESCE e con la condizione "*_llm IS NULL" nel WHERE', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(1, 42) });
  const llm = llmDaCopione([VALIDA]);

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...ambiente() });

  assert.equal(esito.classificate, 1);
  assert.equal(esito.rimaste, 0);
  assert.equal(esito.errori, 0);
  assert.equal(esito.bloccato, false);
  assert.equal(db.aggiornamenti().length, 1);
  const { sql, parametri } = db.aggiornamenti()[0];
  const s = compatta(sql);
  assert.match(s, /categoria_llm = \$2, urgenza_llm = \$3, impianto_id_llm = \$4/);
  assert.match(s, /categoria = COALESCE\(categoria, \$2\)/);
  assert.match(s, /urgenza = COALESCE\(urgenza, \$3\)/);
  assert.match(s, /impianto_id = COALESCE\(impianto_id, \$4\)/);
  assert.match(
    s,
    /WHERE id = \$1 AND categoria_llm IS NULL AND urgenza_llm IS NULL AND impianto_id_llm IS NULL$/,
  );
  assert.deepEqual(parametri, [42, 'guasto_impianto', 'alta', 1]);
  // La chiamata usa il timeout del recupero e chiede il JSON.
  assert.equal(llm.chiamate[0].timeoutMs, 20000);
  assert.equal(llm.chiamate[0].json, true);
});

test('--prova: classifica e chiama log, ma nessun UPDATE', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(2) });
  const llm = llmDaCopione([VALIDA]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: { prova: true }, ...amb });

  assert.equal(llm.chiamate.length, 2);
  assert.equal(db.aggiornamenti().length, 0);
  assert.equal(esito.classificate, 2);
  assert.equal(esito.rimaste, 0);
  assert.equal(amb.messaggi.length, 2);
  assert.ok(amb.messaggi.every((m) => m.includes('guasto_impianto') && m.includes('alta')));
  // Mai il testo del socio nel log.
  assert.ok(amb.messaggi.every((m) => !m.includes('testo ')));
});

test('pausa configLlm.batchPausaMs tra due righe', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(3) });
  const llm = llmDaCopione([VALIDA]);
  const amb = ambiente();

  await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  // Tre righe → due pause: nessuna prima della prima.
  assert.deepEqual(amb.pause, [1200, 1200]);
});

test('LlmLimite con attesaMs 3000 → attende 3000 e riprova la stessa riga', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(1, 5) });
  const llm = llmDaCopione([new LlmLimite(3000), VALIDA]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.deepEqual(amb.pause, [3000]);
  assert.equal(llm.chiamate.length, 2);
  assert.equal(esito.classificate, 1);
  assert.equal(esito.errori, 0);
  assert.equal(db.aggiornamenti().length, 1);
  assert.equal(db.aggiornamenti()[0].parametri[0], 5);
});

test('LlmLimite senza attesaMs → attende 30000', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(1) });
  const llm = llmDaCopione([new LlmLimite(), VALIDA]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.deepEqual(amb.pause, [30000]);
  assert.equal(esito.classificate, 1);
});

test('LlmLimite con attesa oltre 120 s → non aspetta, riga non classificata, si passa alla successiva', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(2) });
  const llm = llmDaCopione([new LlmLimite(3600000), VALIDA]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  // Solo la pausa normale tra le due righe: nessuna attesa di un'ora.
  assert.deepEqual(amb.pause, [1200]);
  assert.equal(llm.chiamate.length, 2);
  assert.equal(esito.errori, 1);
  assert.equal(esito.classificate, 1);
  assert.ok(amb.messaggi.some((m) => /3600 s, oltre il massimo di 120 s/.test(m)));
  assert.equal(db.aggiornamenti().length, 1);
  assert.equal(db.aggiornamenti()[0].parametri[0], 2);
});

test('LlmLimite con attesa di 120 s esatti → aspetta e riprova', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(1) });
  const llm = llmDaCopione([new LlmLimite(120000), VALIDA]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.deepEqual(amb.pause, [120000]);
  assert.equal(esito.classificate, 1);
});

test('LlmLimite 3 volte sulla stessa riga → errore e si passa alla successiva', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(2) });
  // Riga 1: tre limiti (1 tentativo + 2 nuovi). Riga 2: risposta valida.
  const llm = llmDaCopione([new LlmLimite(3000), new LlmLimite(3000), new LlmLimite(3000), VALIDA]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.equal(llm.chiamate.length, 4);
  // Due attese per i nuovi tentativi, poi la pausa normale tra le righe.
  assert.deepEqual(amb.pause, [3000, 3000, 1200]);
  assert.equal(esito.errori, 1);
  assert.equal(esito.classificate, 1);
  assert.equal(esito.rimaste, 1);
  assert.equal(esito.fermato, false);
  assert.equal(db.aggiornamenti().length, 1);
  assert.equal(db.aggiornamenti()[0].parametri[0], 2);
});

test('5 righe di fila non classificate → si ferma; errori = 5', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(7) });
  const llm = llmDaCopione(['non è json']);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.equal(esito.errori, 5);
  assert.equal(esito.fermato, true);
  assert.equal(esito.classificate, 0);
  assert.equal(esito.rimaste, 7);
  assert.equal(llm.chiamate.length, 5);
  assert.equal(db.aggiornamenti().length, 0);
});

test('anche il limite esaurito conta: 5 righe di fila senza classificazione → si ferma', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(6) });
  const llm = llmDaCopione([new LlmLimite(1)]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.equal(esito.errori, 5);
  assert.equal(esito.fermato, true);
  // 3 chiamate per riga (1 + 2 nuovi tentativi), 5 righe.
  assert.equal(llm.chiamate.length, 15);
});

test('un successo azzera il contatore degli errori di fila', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(9) });
  const sbagliata = 'non è json';
  const llm = llmDaCopione([
    sbagliata, sbagliata, sbagliata, sbagliata, // 4 errori
    VALIDA, // successo: azzera
    sbagliata, sbagliata, sbagliata, sbagliata, // altri 4 errori: ancora sotto soglia
  ]);
  const amb = ambiente();

  const esito = await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...amb });

  assert.equal(esito.fermato, false);
  assert.equal(esito.errori, 8);
  assert.equal(esito.classificate, 1);
  assert.equal(esito.rimaste, 8);
  assert.equal(llm.chiamate.length, 9);
});

test('il lock viene rilasciato e il client restituito anche in caso di errore', async () => {
  const db = creaDbFinto({ erroreSuSelezione: new Error('db giù') });
  const llm = llmDaCopione([VALIDA]);

  await assert.rejects(
    classificaArretrate({ db, llm, configLlm, opzioni: {}, ...ambiente() }),
    /db giù/,
  );

  assert.ok(db.clientChiamate.some((s) => s.includes('pg_advisory_unlock')));
  assert.equal(db.rilasci.length, 1);
});

test('lock e rilascio sul client dedicato anche nel caso normale', async () => {
  const db = creaDbFinto({ righeDaClassificare: righe(1) });
  const llm = llmDaCopione([VALIDA]);

  await classificaArretrate({ db, llm, configLlm, opzioni: {}, ...ambiente() });

  assert.match(db.clientChiamate[0], /pg_try_advisory_lock\(hashtext\('uts_classifica_segnalazioni'\)\)/);
  assert.match(db.clientChiamate[1], /pg_advisory_unlock\(hashtext\('uts_classifica_segnalazioni'\)\)/);
  assert.equal(db.rilasci.length, 1);
});
