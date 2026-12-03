// Caso d'uso «classifica segnalazione»: prepara il prompt, chiama il trasporto LLM
// e valida la risposta. Non lancia eccezioni verso chi lo usa (tranne LlmLimite su richiesta).

import { readFileSync } from 'node:fs';
import { LlmLimite, LlmTimeout } from './client.js';
import { mascheraDatiPersonali } from './maschera.js';

// Il prompt sta in un file di testo che il team dati può migliorare senza toccare il codice.
const PROMPT = readFileSync(
  new URL('../../../prompts/classifica-segnalazione.txt', import.meta.url),
  'utf8',
);

const SEGNAPOSTO = /\{\{(CATEGORIE|URGENZE|IMPIANTI|COMUNE_SOCIO)\}\}/g;

function righeCodici(voci) {
  return (voci ?? []).map((v) => `- ${v.codice}: ${v.descrizione}`).join('\n');
}

function righeImpianti(impianti) {
  const righe = (impianti ?? []).map((i) => `- ${i.id}: ${i.nome} (${i.comune})`);
  return righe.length > 0 ? righe.join('\n') : '(nessun impianto)';
}

export function costruisciMessaggi({ testo, impianti, comuneSocio, categorie, urgenze }) {
  const valori = {
    CATEGORIE: righeCodici(categorie),
    URGENZE: righeCodici(urgenze),
    IMPIANTI: righeImpianti(impianti),
    COMUNE_SOCIO: comuneSocio ? String(comuneSocio) : 'non noto',
  };
  // Una sola passata: il testo inserito non viene mai rielaborato come segnaposto.
  const system = PROMPT.replace(SEGNAPOSTO, (_, nome) => valori[nome]);

  // Il socio non può chiudere da solo il delimitatore e uscire dal riquadro.
  // La rimozione si ripete finché il testo cambia: '<segnal<segnalazione>azione>' ricostruirebbe il tag.
  let pulito = mascheraDatiPersonali(testo);
  for (let precedente = null; precedente !== pulito; ) {
    precedente = pulito;
    pulito = pulito.replace(/<\/?\s*segnalazione\s*>/gi, '');
  }
  pulito = pulito.trim();
  const user = `<segnalazione>\n${pulito}\n</segnalazione>`;

  return { system, user };
}

function estraiJson(grezza) {
  const testo = grezza.trim();
  const recinto = testo.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (recinto ? recinto[1] : testo).trim();
}

function normalizzaCodice(valore, ammessi) {
  if (typeof valore !== 'string') return null;
  const codice = valore.trim().toLowerCase();
  return ammessi.includes(codice) ? codice : null;
}

function normalizzaImpianto(valore, impiantiId) {
  let numero = null;
  if (typeof valore === 'number' && Number.isInteger(valore)) {
    numero = valore;
  } else if (typeof valore === 'string' && /^\s*\d+\s*$/.test(valore)) {
    numero = Number(valore);
  }
  return numero !== null && impiantiId.includes(numero) ? numero : null;
}

// Categoria e urgenza: tutto o niente. L'impianto non valido degrada da solo a null.
export function leggiRisposta(grezza, { categorie = [], urgenze = [], impiantiId = [] } = {}) {
  if (typeof grezza !== 'string') return null;

  let dati;
  try {
    dati = JSON.parse(estraiJson(grezza));
  } catch {
    return null;
  }
  if (dati === null || typeof dati !== 'object' || Array.isArray(dati)) return null;

  const categoria = normalizzaCodice(dati.categoria, categorie);
  const urgenza = normalizzaCodice(dati.urgenza, urgenze);
  if (categoria === null || urgenza === null) return null;

  return { categoria, urgenza, impianto_id: normalizzaImpianto(dati.impianto_id, impiantiId) };
}

export async function classificaSegnalazione(
  llm,
  { testo, impianti, comuneSocio, categorie, urgenze, timeoutMs, rilanciaLimite = false },
) {
  let grezza;
  try {
    const { system, user } = costruisciMessaggi({
      testo,
      impianti,
      comuneSocio,
      categorie,
      urgenze,
    });
    grezza = await llm.completa({ system, user, json: true, maxTokens: 100, timeoutMs });
  } catch (err) {
    if (err instanceof LlmLimite) {
      if (rilanciaLimite) throw err;
      return { classificazione: null, errore: 'limite' };
    }
    if (err instanceof LlmTimeout) {
      return { classificazione: null, errore: 'timeout' };
    }
    return { classificazione: null, errore: 'errore_llm' };
  }

  const classificazione = leggiRisposta(grezza, {
    categorie: (categorie ?? []).map((c) => c.codice),
    urgenze: (urgenze ?? []).map((u) => u.codice),
    impiantiId: (impianti ?? []).map((i) => i.id),
  });
  if (classificazione === null) {
    return { classificazione: null, errore: 'risposta_non_valida' };
  }
  return { classificazione, errore: null };
}
