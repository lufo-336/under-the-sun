import { rispostaFinta } from './finto.js';

export class LlmTimeout extends Error {
  constructor(messaggio = 'Richiesta LLM scaduta') {
    super(messaggio);
    this.name = 'LlmTimeout';
  }
}

export class LlmLimite extends Error {
  constructor(attesaMs = null, messaggio = 'Limite di richieste LLM raggiunto') {
    super(messaggio);
    this.name = 'LlmLimite';
    this.attesaMs = attesaMs;
  }
}

export class LlmErrore extends Error {
  constructor(status = null, messaggio = 'Errore nella chiamata LLM') {
    super(messaggio);
    this.name = 'LlmErrore';
    this.status = status;
  }
}

function leggiAttesaMs(headers) {
  const retryAfter = headers?.get?.('retry-after') ?? headers?.get?.('Retry-After');
  if (retryAfter === undefined || retryAfter === null || String(retryAfter).trim() === '') {
    return null;
  }
  const secondi = Number(retryAfter);
  return Number.isFinite(secondi) && secondi >= 0 ? secondi * 1000 : null;
}

function traduciErroreRete(err) {
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return new LlmTimeout();
  }
  return new LlmErrore(null, err?.message || 'Errore di rete nella chiamata LLM');
}

// Strato di trasporto LLM: astrae il fornitore ('finto' o OpenAI-compatibile).
export function creaLlm(configLlm, { fetch = globalThis.fetch } = {}) {
  if (!configLlm || (configLlm.provider !== 'finto' && configLlm.provider !== 'openai')) {
    throw new Error(`Provider LLM non supportato: ${configLlm?.provider}`);
  }

  if (configLlm.provider === 'finto') {
    return {
      async completa({ system = '', user = '' } = {}) {
        return rispostaFinta({ system, user });
      },
    };
  }

  const baseUrl = String(configLlm.baseUrl ?? '').replace(/\/+$/, '');
  const url = `${baseUrl}/chat/completions`;

  return {
    async completa({ system, user, json = false, maxTokens = 200, timeoutMs } = {}) {
      const messaggi = [];
      if (system) messaggi.push({ role: 'system', content: system });
      messaggi.push({ role: 'user', content: user ?? '' });

      const corpo = {
        model: configLlm.modello,
        messages: messaggi,
        temperature: 0,
        max_tokens: maxTokens,
      };
      if (json) {
        corpo.response_format = { type: 'json_object' };
      }
      if (configLlm.ragionamento) {
        corpo.reasoning_effort = configLlm.ragionamento;
      }

      const timeout = timeoutMs ?? configLlm.timeoutMs;
      const opzioni = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${configLlm.apiKey}`,
        },
        body: JSON.stringify(corpo),
      };
      if (Number.isFinite(timeout) && timeout > 0) {
        opzioni.signal = AbortSignal.timeout(timeout);
      }

      let risposta;
      try {
        risposta = await fetch(url, opzioni);
      } catch (err) {
        throw traduciErroreRete(err);
      }

      if (risposta.status === 429) {
        throw new LlmLimite(leggiAttesaMs(risposta.headers));
      }

      if (!risposta.ok) {
        throw new LlmErrore(risposta.status, `Risposta HTTP ${risposta.status} dall'LLM`);
      }

      let dati;
      try {
        dati = await risposta.json();
      } catch (err) {
        if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
          throw new LlmTimeout();
        }
        throw new LlmErrore(risposta.status, "Risposta JSON non valida dall'LLM");
      }

      const contenuto = dati?.choices?.[0]?.message?.content;
      if (typeof contenuto !== 'string') {
        throw new LlmErrore(risposta.status, 'Risposta LLM priva di contenuto testuale');
      }
      return contenuto;
    },
  };
}
