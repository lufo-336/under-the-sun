// Anomalie degli impianti: elenco filtrabile e cambio di stato (l'operatore chiude).
// `inizio` e `fine` escono come stringhe ISO in UTC (fine null se ancora in corso).

const COLONNE = `
  a.id, a.impianto_id,
  to_char(a.inizio AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS inizio,
  to_char(a.fine   AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS fine,
  a.tipo, a.score, a.stato`;

const SQL_ELENCO = `SELECT ${COLONNE} FROM anomalia a`;

// Filtri facoltativi: impiantoId, da (inclusa), a (esclusa, sull'inizio), tipo, stato.
function costruisciElenco({ impiantoId, da, a, tipo, stato }) {
  const condizioni = [];
  const parametri = [];
  if (impiantoId != null) {
    parametri.push(impiantoId);
    condizioni.push(`a.impianto_id = $${parametri.length}`);
  }
  if (da != null) {
    parametri.push(da);
    condizioni.push(`a.inizio >= $${parametri.length}`);
  }
  if (a != null) {
    parametri.push(a);
    condizioni.push(`a.inizio < $${parametri.length}`);
  }
  if (tipo != null) {
    parametri.push(tipo);
    condizioni.push(`a.tipo = $${parametri.length}`);
  }
  if (stato != null) {
    parametri.push(stato);
    condizioni.push(`a.stato = $${parametri.length}`);
  }
  const dove = condizioni.length ? ` WHERE ${condizioni.join(' AND ')}` : '';
  return { sql: `${SQL_ELENCO}${dove} ORDER BY a.inizio DESC, a.id DESC`, parametri };
}

export async function elencoAnomalie(db, filtri) {
  const { sql, parametri } = costruisciElenco(filtri);
  const { rows } = await db.query(sql, parametri);
  return rows;
}

const SQL_AGGIORNA = `
  UPDATE anomalia a SET stato = $2
  WHERE a.id = $1
  RETURNING ${COLONNE}`;

// → la riga aggiornata, oppure null se l'anomalia non esiste.
export async function aggiornaStatoAnomalia(db, id, stato) {
  const { rows } = await db.query(SQL_AGGIORNA, [id, stato]);
  return rows[0] ?? null;
}
