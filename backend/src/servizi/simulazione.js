// Simulatore di risparmio del socio (US-04), formula ufficiale del team dati.
// Periodo della demo: ultimi 12 mesi completi prima del 1/11/2026.

const DA = new Date('2025-11-01T00:00:00Z');
const A = new Date('2026-11-01T00:00:00Z');
const TARIFFA_PREDEFINITA = 0.138;
const ORE_NOTTE = new Set([19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7]);
const ORE_GIORNO = new Set([10, 11, 12, 13, 14, 15]);

const arrotonda = (valore, cifre) =>
  valore == null ? null : Math.round(valore * 10 ** cifre) / 10 ** cifre;

async function leggiParametri(db, chiavi) {
  const { rows } = await db.query('SELECT chiave, valore FROM parametro WHERE chiave = ANY($1)', [chiavi]);
  return Object.fromEntries(rows.map((r) => [r.chiave, r.valore]));
}

function formattatoreLocale() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23',
  });
}

function oraLocale(ts, formatter) {
  const parti = Object.fromEntries(formatter.formatToParts(ts).map((p) => [p.type, p.value]));
  return {
    giorno: `${parti.year}-${parti.month}-${parti.day}`,
    ora: Number(parti.hour),
  };
}

function spostaConsumi(profile, pct) {
  if (pct === 0) return profile.map((riga) => ({ ...riga }));

  const formatter = formattatoreLocale();
  const locali = profile.map((riga) => {
    const ts = new Date(riga.ts);
    return { ...riga, ts, ...oraLocale(ts, formatter) };
  });

  const oreGiornoPerGiorno = new Map();
  for (const riga of locali) {
    if (ORE_GIORNO.has(riga.ora)) {
      oreGiornoPerGiorno.set(riga.giorno, (oreGiornoPerGiorno.get(riga.giorno) ?? 0) + 1);
    }
  }

  const toltoPerGiorno = new Map();
  for (const riga of locali) {
    if (ORE_NOTTE.has(riga.ora) && oreGiornoPerGiorno.has(riga.giorno)) {
      const tolto = riga.kwh * pct / 100;
      toltoPerGiorno.set(riga.giorno, (toltoPerGiorno.get(riga.giorno) ?? 0) + tolto);
    }
  }

  return locali.map((riga) => {
    let kwh = riga.kwh;
    if (ORE_NOTTE.has(riga.ora) && oreGiornoPerGiorno.has(riga.giorno)) {
      kwh -= riga.kwh * pct / 100;
    }
    if (ORE_GIORNO.has(riga.ora) && oreGiornoPerGiorno.has(riga.giorno)) {
      kwh += (toltoPerGiorno.get(riga.giorno) ?? 0) / oreGiornoPerGiorno.get(riga.giorno);
    }
    return { ts: riga.ts, kwh };
  });
}

export async function simulaSocio(db, socioId, { consumoAnnuoKwh, quotaPct }, anno) {
  void anno;
  const parametri = await leggiParametri(db, [
    'tariffa_premio_eur_kwh',
    'valorizzazione_arera_eur_kwh',
    'fattore_co2_kg_kwh',
  ]);

  const { rows: membri } = await db.query(`
    SELECT data_adesione::timestamp AT TIME ZONE 'UTC' AS data_adesione
    FROM socio WHERE id = $1`, [socioId]);

  const vuoto = {
    kwh_condivisi_stimati: 0,
    incentivo_eur_stimato: 0,
    co2_evitata_kg_stimata: 0,
    confronto_attuale: { kwh_condivisi: 0, incentivo_eur: 0, co2_evitata_kg: 0 },
  };
  if (!membri[0]) return vuoto;

  const adesione = new Date(membri[0].data_adesione);
  const inizio = adesione > DA ? adesione : DA;

  const { rows: oreRealiRows } = await db.query(`
    SELECT co.ts, co.kwh
    FROM consumo_orario co
    WHERE co.socio_id = $1
      AND co.ts >= $2 AND co.ts < $3
      AND co.ts >= $4
    ORDER BY co.ts`, [socioId, DA, A, inizio]);

  if (!oreRealiRows.length) return vuoto;

  const oreReali = oreRealiRows.map((r) => ({ ts: new Date(r.ts), kwh: Number(r.kwh) }));
  const consumoReale = oreReali.reduce((somma, r) => somma + r.kwh, 0);

  let nuovo = oreReali.map((r) => ({ ...r }));
  if (consumoAnnuoKwh != null) {
    const oreAttive = new Set(oreReali.map((r) => r.ts.toISOString())).size;
    const obiettivo = consumoAnnuoKwh * oreAttive / 8760;
    if (consumoReale > 0) {
      nuovo = nuovo.map((r) => ({ ...r, kwh: r.kwh * obiettivo / consumoReale }));
    }
  }
  nuovo = spostaConsumi(nuovo, quotaPct ?? 0);

  const { rows: comunità } = await db.query(`
    WITH immessa AS (
      SELECT ts, sum(kwh) AS kwh
      FROM produzione_oraria
      WHERE ts >= $1 AND ts < $2
      GROUP BY ts
    ), prelevata AS (
      SELECT co.ts, sum(co.kwh) AS kwh
      FROM consumo_orario co
      JOIN socio s ON s.id = co.socio_id
      WHERE co.ts >= $1 AND co.ts < $2
        AND co.ts >= s.data_adesione::timestamp AT TIME ZONE 'UTC'
      GROUP BY co.ts
    )
    SELECT coalesce(i.ts, p.ts) AS ts,
           coalesce(i.kwh, 0) AS kwh_immessi,
           coalesce(p.kwh, 0) AS kwh_prelevati
    FROM immessa i
    FULL JOIN prelevata p ON p.ts = i.ts
    ORDER BY ts`, [DA, A]);

  const realePerOra = new Map(oreReali.map((r) => [r.ts.toISOString(), r.kwh]));
  const nuovoPerOra = new Map(nuovo.map((r) => [r.ts.toISOString(), r.kwh]));

  let stimati = 0;
  let attuali = 0;
  for (const riga of comunità) {
    const ts = new Date(riga.ts);
    const key = ts.toISOString();
    const immessi = Number(riga.kwh_immessi);
    const prelevati = Number(riga.kwh_prelevati);
    const vecchio = realePerOra.get(key) ?? 0;
    const nuovoValore = nuovoPerOra.get(key) ?? 0;

    const prelevatiStimati = prelevati - vecchio + nuovoValore;
    const condivisiStimati = Math.min(immessi, prelevatiStimati);
    if (prelevatiStimati > 0) stimati += condivisiStimati * nuovoValore / prelevatiStimati;

    const condivisiAttuali = Math.min(immessi, prelevati);
    if (prelevati > 0) attuali += condivisiAttuali * vecchio / prelevati;
  }

  const tariffa =
    (parametri.tariffa_premio_eur_kwh ?? 0.130) +
    (parametri.valorizzazione_arera_eur_kwh ?? 0.008);
  const fattoreCo2 = parametri.fattore_co2_kg_kwh ?? 0;

  return {
    kwh_condivisi_stimati: arrotonda(stimati, 1),
    incentivo_eur_stimato: arrotonda(stimati * tariffa, 2),
    co2_evitata_kg_stimata: arrotonda(stimati * fattoreCo2, 1),
    confronto_attuale: {
      kwh_condivisi: arrotonda(attuali, 1),
      incentivo_eur: arrotonda(attuali * tariffa, 2),
      co2_evitata_kg: arrotonda(attuali * fattoreCo2, 1),
    },
  };
}
