// Elenco dei soci per l'admin (paginato) e controllo di esistenza per /:id/riepilogo.

const SQL_ELENCO = `
  SELECT id, nome, tipo, comune, to_char(data_adesione, 'YYYY-MM-DD') AS data_adesione
  FROM socio
  ORDER BY id
  LIMIT $1 OFFSET $2`;

const SQL_TOTALE = `SELECT count(*)::int AS totale FROM socio`;
const SQL_ESISTE = `SELECT 1 FROM socio WHERE id = $1`;

export async function elencoSoci(db, { offset, perPagina }) {
  const { rows: soci } = await db.query(SQL_ELENCO, [perPagina, offset]);
  const { rows: conteggio } = await db.query(SQL_TOTALE);
  return { dati: soci, totale: conteggio[0].totale };
}

export async function esisteSocio(db, id) {
  const { rows } = await db.query(SQL_ESISTE, [id]);
  return rows.length > 0;
}
