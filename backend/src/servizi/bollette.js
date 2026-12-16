// Storico delle bollette di un socio (US-16): lo usa /api/me/bollette.
//
// - Viene dalla tabella `bolletta`, che è la fotografia dei documenti emessi:
//   kwh e importo_eur si leggono così come sono, senza ricalcoli.
// - Compaiono tutte le bollette del socio, anche prima di data_adesione:
//   sono bollette del fornitore, non della comunità (a differenza del riepilogo).
// - Mesi in UTC: `mese` è sempre il primo del mese, come nel resto dello schema.

const SQL_BOLLETTE = `
  SELECT to_char(mese, 'YYYY-MM') AS mese, kwh, importo_eur
  FROM bolletta
  WHERE socio_id = $1 AND extract(year FROM mese)::int = $2::int
  ORDER BY mese`;

const SQL_ANNI = `
  SELECT DISTINCT extract(year FROM mese)::int AS anno
  FROM bolletta
  WHERE socio_id = $1
  ORDER BY anno`;

const arrotonda = (valore, cifre) => Math.round(valore * 10 ** cifre) / 10 ** cifre;

export async function bolletteSocio(db, socioId, anno) {
  const [bollette, anni] = await Promise.all([
    db.query(SQL_BOLLETTE, [socioId, anno]),
    db.query(SQL_ANNI, [socioId]),
  ]);
  const righe = bollette.rows;

  // I totali si calcolano sui valori non arrotondati, poi si arrotondano (come nel riepilogo).
  const somma = (campo) => righe.reduce((totale, r) => totale + Number(r[campo]), 0);

  return {
    anno,
    anni_disponibili: anni.rows.map((r) => r.anno),
    kwh: arrotonda(somma('kwh'), 1),
    importo_eur: arrotonda(somma('importo_eur'), 2),
    bollette: righe.map((r) => ({
      mese: r.mese,
      kwh: arrotonda(Number(r.kwh), 1),
      importo_eur: arrotonda(Number(r.importo_eur), 2),
    })),
  };
}
