// Controllo comune della paginazione (?pagina=&per_pagina=), come in docs/api.md:
// risposta { "dati": [...], "totale": N }.

import { datiNonValidi } from './errori.js';

export const PER_PAGINA_PREDEFINITO = 50;
export const PER_PAGINA_MASSIMO = 200;

// Un numero intero >= 1 arrivato dall'URL (stringa). Vuoto → predefinito.
function leggiIntero(valore, predefinito, nome) {
  if (valore === undefined) return predefinito;
  if (typeof valore !== 'string' || !/^\d+$/.test(valore) || Number(valore) < 1) {
    throw datiNonValidi(`${nome} deve essere un intero positivo`);
  }
  return Number(valore);
}

// → { pagina, perPagina, offset } con offset da usare in LIMIT/OFFSET.
export function leggiPaginazione(query) {
  const pagina = leggiIntero(query.pagina, 1, 'pagina');
  if (pagina > 400) {
    throw datiNonValidi(`pagina non può superare 400`);
  }
  const perPagina = leggiIntero(query.per_pagina, PER_PAGINA_PREDEFINITO, 'per_pagina');
  if (perPagina > PER_PAGINA_MASSIMO) {
    throw datiNonValidi(`per_pagina non può superare ${PER_PAGINA_MASSIMO}`);
  }
  return { pagina, perPagina, offset: (pagina - 1) * perPagina };
}
