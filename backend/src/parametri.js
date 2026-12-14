// Controlli comuni sui parametri delle richieste, da usare in tutte le rotte.

import { datiNonValidi } from './errori.js';

// Le chiavi primarie sono `integer` di PostgreSQL: oltre questo valore la query fallirebbe
// con un 500 invece del 400 giusto.
export const ID_MASSIMO = 2147483647;

// Anno predefinito della demo: il dataset arriva fino al 31 ottobre 2026.
export const ANNO_DEMO = 2026;

// Id da un parametro dell'URL (`req.params.id`): solo cifre, tra 1 e ID_MASSIMO.
// '1e3', '1.5', '-1', ' 7' e '' → 400 (Number() ne accetterebbe alcuni).
// `nome` finisce nel messaggio: leggiId(req.params.id, 'Id del verbale') → "Id del verbale non valido".
export function leggiId(valore, nome = 'Id') {
  const testo = typeof valore === 'string' ? valore : '';
  const id = /^\d+$/.test(testo) ? Number(testo) : NaN;
  if (!(id >= 1 && id <= ID_MASSIMO)) {
    throw datiNonValidi(`${nome} non valido`);
  }
  return id;
}

// ?anno= facoltativo: senza, l'anno predefinito della demo (2026); tra 2000 e 2100.
export function leggiAnno(valore) {
  if (valore === undefined) return ANNO_DEMO;
  if (typeof valore !== 'string' || !/^\d{4}$/.test(valore) || valore < '2000' || valore > '2100') {
    throw datiNonValidi('anno deve essere un anno tra 2000 e 2100, es. ?anno=2026');
  }
  return Number(valore);
}
