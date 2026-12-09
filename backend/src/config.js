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

// Intero > 0 (per i limiti, dove 2,5 non ha senso).
function interoPositivo(env, nome, predefinito) {
  const numero = numeroPositivo(env, nome, predefinito);
  if (!Number.isInteger(numero)) {
    throw new Error(`La variabile d'ambiente ${nome} deve essere un numero intero maggiore di 0`);
  }
  return numero;
}

// Livello di ragionamento per i modelli che lo prevedono (Gemini 3: non si spegne, ma
// con 'minimal' risponde in circa 1 s invece di 3-4). Vuoto: il parametro non si manda.
const RAGIONAMENTO_AMMESSO = ['none', 'minimal', 'low', 'medium', 'high'];

function leggiConfigLlm(env) {
  const provider = testoO(env.LLM_PROVIDER, 'finto');
  if (provider !== 'finto' && provider !== 'openai') {
    throw new Error(`LLM_PROVIDER non valido (${provider}): ammessi 'finto' o 'openai'`);
  }

  const apiKey = testoO(env.LLM_API_KEY, '');
  if (provider === 'openai' && !apiKey) {
    throw new Error("Manca LLM_API_KEY: obbligatoria quando LLM_PROVIDER è 'openai'");
  }

  const ragionamento = testoO(env.LLM_REASONING_EFFORT, '');
  if (ragionamento && !RAGIONAMENTO_AMMESSO.includes(ragionamento)) {
    throw new Error(
      `LLM_REASONING_EFFORT non valido (${ragionamento}): ammessi ${RAGIONAMENTO_AMMESSO.join(', ')} o vuoto`,
    );
  }

  return {
    provider,
    baseUrl: testoO(env.LLM_BASE_URL, 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, ''),
    apiKey,
    modello: testoO(env.LLM_MODEL, 'gemini-3.5-flash-lite'),
    timeoutMs: numeroPositivo(env, 'LLM_TIMEOUT_MS', 20000),
    batchTimeoutMs: numeroPositivo(env, 'LLM_BATCH_TIMEOUT_MS', 20000),
    batchPausaMs: numeroPositivo(env, 'LLM_BATCH_PAUSA_MS', 1200),
    ragionamento,
  };
}

export function leggiConfig(env = process.env) {
  return {
    porta: Number(env.PORT ?? 3000),
    databaseUrl: obbligatoria(env, 'DATABASE_URL'),
    jwtSegreto: obbligatoria(env, 'JWT_SECRET'),
    jwtScadenza: env.JWT_SCADENZA ?? '8h',
    llm: leggiConfigLlm(env),
    // Segnalazioni che un socio può inviare in un'ora: ognuna è una chiamata all'LLM.
    segnalazioniMaxOra: interoPositivo(env, 'SEGNALAZIONI_MAX_ORA', 5),
  };
}
