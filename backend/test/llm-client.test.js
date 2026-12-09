// Test unitari per configurazione LLM, trasporto client.js e provider finto.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leggiConfig } from '../src/config.js';
import { creaLlm, LlmErrore, LlmLimite, LlmTimeout } from '../src/servizi/llm/client.js';
import { rispostaFinta } from '../src/servizi/llm/finto.js';

const configOpenAi = {
  provider: 'openai',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
  apiKey: 'chiave-segreta',
  modello: 'gemini-3.5-flash-lite',
  timeoutMs: 5000,
};

test('openai: manda model, messages e temperature 0, e restituisce choices[0].message.content', async () => {
  const chiamate = [];
  const fetchFinto = async (url, opzioni) => {
    chiamate.push({ url, opzioni, body: JSON.parse(opzioni.body) });
    return {
      ok: true,
      status: 200,
      headers: new Headers(),
      async json() {
        return { choices: [{ message: { content: 'risposta testo' } }] };
      },
    };
  };

  const llm = creaLlm(configOpenAi, { fetch: fetchFinto });

  const testo = await llm.completa({ system: 'Sei utile', user: 'Ciao', maxTokens: 150 });
  assert.equal(testo, 'risposta testo');
  assert.equal(chiamate[0].url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.equal(chiamate[0].opzioni.method, 'POST');
  assert.equal(chiamate[0].opzioni.headers.Authorization, 'Bearer chiave-segreta');
  assert.equal(chiamate[0].body.model, 'gemini-3.5-flash-lite');
  assert.equal(chiamate[0].body.temperature, 0);
  assert.equal(chiamate[0].body.max_tokens, 150);
  assert.deepEqual(chiamate[0].body.messages, [
    { role: 'system', content: 'Sei utile' },
    { role: 'user', content: 'Ciao' },
  ]);
  assert.equal('response_format' in chiamate[0].body, false);
  assert.equal('reasoning_effort' in chiamate[0].body, false);

  await llm.completa({ system: 'Sys', user: 'Usr', json: true });
  assert.deepEqual(chiamate[1].body.response_format, { type: 'json_object' });
});

test('openai: 429 con Retry-After 7 → LlmLimite con attesaMs 7000; senza Retry-After → null', async () => {
  const llmConRetry = creaLlm(configOpenAi, {
    fetch: async () => ({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '7' }),
    }),
  });
  await assert.rejects(
    () => llmConRetry.completa({ system: 's', user: 'u' }),
    (err) => err instanceof LlmLimite && err.attesaMs === 7000,
  );

  const llmSenzaRetry = creaLlm(configOpenAi, {
    fetch: async () => ({
      ok: false,
      status: 429,
      headers: new Headers(),
    }),
  });
  await assert.rejects(
    () => llmSenzaRetry.completa({ system: 's', user: 'u' }),
    (err) => err instanceof LlmLimite && err.attesaMs === null,
  );
});

test('openai: errore di rete → LlmErrore con status null', async () => {
  const llm = creaLlm(configOpenAi, {
    fetch: async () => {
      throw new TypeError('fetch failed');
    },
  });
  await assert.rejects(
    () => llm.completa({ system: 's', user: 'u' }),
    (err) => err instanceof LlmErrore && err.status === null,
  );
});

test('openai: 500 → LlmErrore con status 500', async () => {
  const llm = creaLlm(configOpenAi, {
    fetch: async () => ({
      ok: false,
      status: 500,
      headers: new Headers(),
    }),
  });
  await assert.rejects(
    () => llm.completa({ system: 's', user: 'u' }),
    (err) => err instanceof LlmErrore && err.status === 500,
  );
});

test('openai: timeout → LlmTimeout', async () => {
  const llm = creaLlm(configOpenAi, {
    fetch: async () => {
      const err = new Error('The operation was aborted due to timeout');
      err.name = 'TimeoutError';
      throw err;
    },
  });
  await assert.rejects(
    () => llm.completa({ system: 's', user: 'u' }),
    (err) => err instanceof LlmTimeout,
  );
});

test("finto: «l'inverter di Tetto scuola è spento» con impianto 3 Tetto scuola", async () => {
  const system = 'Impianti:\n- 1: Tetto municipio (Alba)\n- 3: Tetto scuola (Bra)';
  const user = "<segnalazione>l'inverter di Tetto scuola è spento</segnalazione>";

  const risultato = rispostaFinta({ system, user });
  assert.equal(risultato, '{"categoria":"guasto_impianto","urgenza":"alta","impianto_id":3}');

  const llm = creaLlm({ provider: 'finto' }, {
    fetch: async () => {
      throw new Error('non deve chiamare fetch');
    },
  });
  assert.equal(await llm.completa({ system, user, json: true }), risultato);
});

test('finto: testo generico → informazioni/bassa/null; stesso input, stessa risposta', () => {
  const system = 'Impianti:\n- 3: Tetto scuola (Bra)';
  const user = '<segnalazione>Vorrei sapere quando si riunisce la comunità</segnalazione>';

  const prima = rispostaFinta({ system, user });
  const seconda = rispostaFinta({ system, user });
  assert.equal(prima, '{"categoria":"informazioni","urgenza":"bassa","impianto_id":null}');
  assert.equal(prima, seconda);
});

test('finto: altre parole chiave (bolletta, incentivi, recesso, reclamo)', () => {
  assert.deepEqual(
    JSON.parse(rispostaFinta({ user: '<segnalazione>Errore nella bolletta</segnalazione>' })),
    { categoria: 'bolletta_pagamenti', urgenza: 'media', impianto_id: null },
  );
  assert.deepEqual(
    JSON.parse(rispostaFinta({ user: '<segnalazione>Domanda su incentivo</segnalazione>' })),
    { categoria: 'incentivi_ripartizione', urgenza: 'media', impianto_id: null },
  );
  assert.deepEqual(
    JSON.parse(rispostaFinta({ user: '<segnalazione>Vorrei fare recesso</segnalazione>' })),
    { categoria: 'adesione_recesso', urgenza: 'bassa', impianto_id: null },
  );
  assert.deepEqual(
    JSON.parse(rispostaFinta({ user: '<segnalazione>Situazione inaccettabile</segnalazione>' })),
    { categoria: 'reclamo', urgenza: 'media', impianto_id: null },
  );
});

test('config: default finto senza variabili LLM, errori su configurazioni invalide', () => {
  const baseEnv = {
    DATABASE_URL: 'postgres://uts:pwd@localhost:5433/uts',
    JWT_SECRET: 'segreto',
  };

  const cfg = leggiConfig(baseEnv);
  assert.deepEqual(cfg.llm, {
    provider: 'finto',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    apiKey: '',
    modello: 'gemini-3.5-flash-lite',
    timeoutMs: 20000,
    batchTimeoutMs: 20000,
    batchPausaMs: 1200,
    ragionamento: '',
  });

  const cfgVuoti = leggiConfig({
    ...baseEnv,
    LLM_PROVIDER: '',
    LLM_TIMEOUT_MS: '',
    LLM_BATCH_TIMEOUT_MS: '',
    LLM_BATCH_PAUSA_MS: '',
  });
  assert.equal(cfgVuoti.llm.provider, 'finto');
  assert.equal(cfgVuoti.llm.timeoutMs, 20000);
  assert.equal(cfgVuoti.llm.batchTimeoutMs, 20000);
  assert.equal(cfgVuoti.llm.batchPausaMs, 1200);

  const cfgOpenAi = leggiConfig({
    ...baseEnv,
    LLM_PROVIDER: 'openai',
    LLM_API_KEY: 'chiave',
  });
  assert.equal(cfgOpenAi.llm.provider, 'openai');
  assert.equal(cfgOpenAi.llm.apiKey, 'chiave');

  assert.throws(
    () => leggiConfig({ ...baseEnv, LLM_PROVIDER: 'openai' }),
    /LLM_API_KEY/,
  );
  assert.throws(
    () => leggiConfig({ ...baseEnv, LLM_PROVIDER: 'sconosciuto' }),
    /LLM_PROVIDER/,
  );
  for (const val of ['abc', '0', '-5']) {
    assert.throws(
      () => leggiConfig({ ...baseEnv, LLM_TIMEOUT_MS: val }),
      /LLM_TIMEOUT_MS/,
    );
  }
});

test('openai: con ragionamento impostato manda reasoning_effort', async () => {
  const corpi = [];
  const fetchFinto = async (_url, opzioni) => {
    corpi.push(JSON.parse(opzioni.body));
    return {
      ok: true,
      status: 200,
      headers: new Headers(),
      async json() {
        return { choices: [{ message: { content: '{}' } }] };
      },
    };
  };
  const llm = creaLlm({ ...configOpenAi, ragionamento: 'minimal' }, { fetch: fetchFinto });
  await llm.completa({ system: 's', user: 'u', json: true });
  assert.equal(corpi[0].reasoning_effort, 'minimal');
  assert.deepEqual(corpi[0].response_format, { type: 'json_object' });
});

test('config: LLM_REASONING_EFFORT ammesso, vuoto o non valido', () => {
  const baseEnv = { DATABASE_URL: 'postgres://u:p@localhost:5433/uts', JWT_SECRET: 'x' };
  assert.equal(leggiConfig({ ...baseEnv, LLM_REASONING_EFFORT: 'minimal' }).llm.ragionamento, 'minimal');
  assert.equal(leggiConfig({ ...baseEnv, LLM_REASONING_EFFORT: '' }).llm.ragionamento, '');
  assert.throws(() => leggiConfig({ ...baseEnv, LLM_REASONING_EFFORT: 'massimo' }), /LLM_REASONING_EFFORT non valido/);
});

test('config: SEGNALAZIONI_MAX_ORA predefinito 5, intero positivo o errore', () => {
  const baseEnv = { DATABASE_URL: 'postgres://u:p@localhost:5433/uts', JWT_SECRET: 'x' };
  assert.equal(leggiConfig(baseEnv).segnalazioniMaxOra, 5);
  assert.equal(leggiConfig({ ...baseEnv, SEGNALAZIONI_MAX_ORA: '' }).segnalazioniMaxOra, 5);
  assert.equal(leggiConfig({ ...baseEnv, SEGNALAZIONI_MAX_ORA: '12' }).segnalazioniMaxOra, 12);
  for (const val of ['0', '-1', '2.5', 'tanti']) {
    assert.throws(
      () => leggiConfig({ ...baseEnv, SEGNALAZIONI_MAX_ORA: val }),
      /SEGNALAZIONI_MAX_ORA deve essere un numero/,
      `valore ${val}`,
    );
  }
});
