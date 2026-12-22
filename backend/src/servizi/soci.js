// Elenco dei soci per l'admin (paginato, con filtro facoltativo per tipo) e controllo di esistenza per /:id/riepilogo.

const SQL_ELENCO = `
  SELECT id, nome, tipo, comune, to_char(data_adesione, 'YYYY-MM-DD') AS data_adesione
  FROM socio
  WHERE $3::text IS NULL OR tipo = $3
  ORDER BY id
  LIMIT $1 OFFSET $2`;

const SQL_TOTALE = `
  SELECT count(*)::int AS totale
  FROM socio
  WHERE $1::text IS NULL OR tipo = $1`;

const SQL_ESISTE = `SELECT 1 FROM socio WHERE id = $1`;

// `tipo` null = tutti. Il totale rispetta il filtro, così la paginazione torna.
export async function elencoSoci(db, { offset, perPagina, tipo = null }) {
  const { rows: soci } = await db.query(SQL_ELENCO, [perPagina, offset, tipo]);
  const { rows: conteggio } = await db.query(SQL_TOTALE, [tipo]);
  return { dati: soci, totale: conteggio[0].totale };
}

export async function esisteSocio(db, id) {
  const { rows } = await db.query(SQL_ESISTE, [id]);
  return rows.length > 0;
}
