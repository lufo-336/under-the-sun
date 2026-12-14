// PostgreSQL vero per i test, senza Docker: PGlite (Postgres compilato in WebAssembly)
// gira dentro Node, in memoria. Applica le migrazioni di db/migrations, così i test
// provano le query SQL sullo stesso schema del progetto.
//
// Uso:  const db = await creaDbVero();  ...  await db.close();
// db.query(sql, params) restituisce { rows, rowCount }, come il pool di pg in src/db.js.

import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite, types } from '@electric-sql/pglite';

const CARTELLA_MIGRAZIONI = fileURLToPath(new URL('../../db/migrations/', import.meta.url));

// Solo la parte "-- migrate:up" di ogni file (dbmate: la parte "down" annulla la migrazione).
function parteUp(sql) {
  const inizio = sql.indexOf('-- migrate:up');
  const fine = sql.indexOf('-- migrate:down');
  return sql.slice(inizio, fine === -1 ? undefined : fine);
}

export async function creaDbVero() {
  // numeric → number, come fa src/db.js con pg (importo_eur, incentivo_eur, ...)
  const pg = new PGlite({ parsers: { [types.NUMERIC]: (valore) => Number(valore) } });

  const file = (await readdir(CARTELLA_MIGRAZIONI)).filter((f) => f.endsWith('.sql')).sort();
  for (const nome of file) {
    await pg.exec(parteUp(await readFile(CARTELLA_MIGRAZIONI + nome, 'utf8')));
  }

  const query = async (sql, params) => {
    const r = await pg.query(sql, params);
    return { ...r, rowCount: r.affectedRows ?? null };
  };

  return {
    // PGlite chiama affectedRows quello che pg chiama rowCount.
    query,
    // Per i test che usano una transazione (BEGIN/COMMIT): una sola connessione, come pg.
    connect: async () => ({ query, release: () => {} }),
    exec: (sql) => pg.exec(sql),
    close: () => pg.close(),
  };
}
