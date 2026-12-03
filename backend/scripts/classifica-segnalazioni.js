// Recupera le segnalazioni rimaste senza classificazione dell'LLM.
//
//   npm run classifica                      tutte quelle senza classificazione
//   npm run classifica -- --limite 5        solo le prime 5
//   npm run classifica -- --id 42           solo la segnalazione 42
//   npm run classifica -- --prova           classifica e stampa, ma NON scrive
//
// Attenzione: le colonne *_llm si scrivono una volta sola (trigger). Sul database con le
// 282 segnalazioni del dataset usare sempre --prova finché il prompt non è approvato.
// Esce con 0; con 1 se un altro recupero è in corso o ci si è fermati per errori; con 2
// se le opzioni non sono valide.

import { leggiConfig } from '../src/config.js';
import { creaDb } from '../src/db.js';
import { creaLlm } from '../src/servizi/llm/client.js';
import { classificaArretrate } from '../src/servizi/recupero.js';

const USO = 'Uso: npm run classifica -- [--limite N] [--id N] [--prova]   (N intero maggiore di 0)';

function interoPositivo(valore) {
  // Tetto: il massimo di un integer di Postgres (oltre, la SELECT fallirebbe).
  const numero = /^\d+$/.test(valore ?? '') ? Number(valore) : 0;
  return numero > 0 && numero <= 2147483647 ? numero : null;
}

// Accetta sia `--limite 5` sia `--limite=5`. Restituisce null se qualcosa non va.
function leggiOpzioni(argomenti) {
  const opzioni = { limite: null, id: null, prova: false };
  for (let i = 0; i < argomenti.length; i += 1) {
    const [nome, inlinea] = argomenti[i].split('=', 2);
    if (nome === '--prova' && inlinea === undefined) {
      opzioni.prova = true;
    } else if (nome === '--limite' || nome === '--id') {
      const valore = inlinea ?? argomenti[++i];
      const numero = interoPositivo(valore);
      if (numero === null) return null;
      opzioni[nome.slice(2)] = numero;
    } else {
      return null;
    }
  }
  return opzioni;
}

const opzioni = leggiOpzioni(process.argv.slice(2));
if (opzioni === null) {
  console.error(USO);
  process.exit(2);
}

let config;
try {
  config = leggiConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const db = creaDb(config.databaseUrl);
try {
  const llm = creaLlm(config.llm);
  const esito = await classificaArretrate({ db, llm, configLlm: config.llm, opzioni });

  if (esito.bloccato) {
    console.error('Un altro recupero è già in corso: riprova più tardi.');
    process.exitCode = 1;
  } else {
    if (opzioni.prova) console.log('Modalità prova: nessuna scrittura nel database.');
    console.log(
      `Classificate: ${esito.classificate} · non classificate in questa esecuzione: ${esito.rimaste} · errori: ${esito.errori}`,
    );
    if (esito.fermato) {
      console.error('Fermato per troppi errori di fila: rilancia il comando più tardi.');
      process.exitCode = 1;
    }
  }
} finally {
  await db.end();
}
