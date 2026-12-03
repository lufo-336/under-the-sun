// Tutta la configurazione arriva dalle variabili d'ambiente (file .env nella
// radice del repo, mai committato). Se manca qualcosa di indispensabile il
// server non parte, così l'errore si vede subito e non al primo login.

function obbligatoria(env, nome) {
  const valore = env[nome];
  if (!valore) {
    throw new Error(`Manca la variabile d'ambiente ${nome}: copia .env.example in .env`);
  }
  return valore;
}

function testoO(valore, predefinito) {
  if (valore === undefined || valore === null) return predefinito;
  const pulito = String(valore).trim();
  return pulito === '' ? predefinito : pulito;
}

function numeroPositivo(env, nome, predefinito) {
  const grezzo = env[nome];
  if (grezzo === undefined || grezzo === null || String(grezzo).trim() === '') {
    return predefinito;
  }
  const numero = Number(grezzo);
  if (!Number.isFinite(numero) || numero <= 0) {
    throw new Error(`La variabile d'ambiente ${nome} deve essere un numero finito maggiore di 0`);
  }
  return numero;
}

function leggiConfigLlm(env) {
  const provider = testoO(env.LLM_PROVIDER, 'finto');
  if (provider !== 'finto' && provider !== 'openai') {
    throw new Error(`LLM_PROVIDER non valido (${provider}): ammessi 'finto' o 'openai'`);
  }

  const apiKey = testoO(env.LLM_API_KEY, '');
  if (provider === 'openai' && !apiKey) {
    throw new Error("Manca LLM_API_KEY: obbligatoria quando LLM_PROVIDER è 'openai'");
  }

  return {
    provider,
    baseUrl: testoO(env.LLM_BASE_URL, 'https://api.mistral.ai/v1').replace(/\/+$/, ''),
    apiKey,
    modello: testoO(env.LLM_MODEL, 'mistral-small-latest'),
    timeoutMs: numeroPositivo(env, 'LLM_TIMEOUT_MS', 5000),
    batchTimeoutMs: numeroPositivo(env, 'LLM_BATCH_TIMEOUT_MS', 20000),
    batchPausaMs: numeroPositivo(env, 'LLM_BATCH_PAUSA_MS', 1200),
  };
}

export function leggiConfig(env = process.env) {
  return {
    porta: Number(env.PORT ?? 3000),
    databaseUrl: obbligatoria(env, 'DATABASE_URL'),
    jwtSegreto: obbligatoria(env, 'JWT_SECRET'),
    jwtScadenza: env.JWT_SCADENZA ?? '8h',
    llm: leggiConfigLlm(env),
  };
}
