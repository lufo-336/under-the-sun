// Controlli comuni sui parametri delle richieste, da usare in tutte le rotte.

import { datiNonValidi } from './errori.js';

// Le chiavi primarie sono `integer` di PostgreSQL: oltre questo valore la query fallirebbe
// con un 500 invece del 400 giusto.
export const ID_MASSIMO = 2147483647;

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
