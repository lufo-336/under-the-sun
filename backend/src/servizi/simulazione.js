// Simulatore di risparmio del socio (US-04).
//
// ATTENZIONE: la formula è PROVVISORIA e va confermata con il team dati (vedi il
// commento di docs/api.md su POST /api/me/simulazione). Il modello è volutamente
// semplice e trasparente:
//   - i kWh spostati nelle ore diurne (quota % del consumo annuo) diventano energia
//     condivisa in più, fino al consumo totale del socio;
//   - l'incentivo usa il tasso €/kWh condiviso già presente nella ripartizione del
//     socio (o, se il batch non è ancora passato, la tariffa premio in `parametro`);
//   - la CO2 usa il fattore ISPRA in `parametro`.
// Quando il team dati fisserà input e formula definitivi si aggiorna solo questo file.

import { riepilogoSocio } from './riepilogo.js';

const TARIFFA_PREDEFINITA = 0.13;

const arrotonda = (valore, cifre) =>
  valore == null ? null : Math.round(valore * 10 ** cifre) / 10 ** cifre;

async function leggiParametri(db, chiavi) {
  const { rows } = await db.query('SELECT chiave, valore FROM parametro WHERE chiave = ANY($1)', [chiavi]);
  return Object.fromEntries(rows.map((r) => [r.chiave, r.valore]));
}

export async function simulaSocio(db, socioId, { consumoAnnuoKwh, quotaPct }, anno) {
  const attuale = await riepilogoSocio(db, socioId, anno);
  const parametri = await leggiParametri(db, ['tariffa_premio_eur_kwh', 'fattore_co2_kg_kwh']);

  const consumoAnnuo = consumoAnnuoKwh ?? attuale.kwh_consumati ?? 0;
  const quota = quotaPct ?? 0;

  const kwhCondivisiAttuali = attuale.kwh_condivisi ?? 0;
  const incentivoAttuale = attuale.incentivo_eur ?? 0;

  const kwhSpostati = (consumoAnnuo * quota) / 100;
  // Non si può condividere più di quanto si consuma: il tetto è il consumo annuo.
  const kwhCondivisiStimati =
    consumoAnnuo > 0
      ? Math.max(kwhCondivisiAttuali, Math.min(kwhCondivisiAttuali + kwhSpostati, consumoAnnuo))
      : kwhCondivisiAttuali;

  const tasso =
    kwhCondivisiAttuali > 0
      ? incentivoAttuale / kwhCondivisiAttuali
      : parametri.tariffa_premio_eur_kwh ?? TARIFFA_PREDEFINITA;
  const incentivoStimato = kwhCondivisiStimati * tasso;

  const fattoreCo2 = parametri.fattore_co2_kg_kwh ?? 0;
  const co2Stimata = kwhCondivisiStimati * fattoreCo2;

  return {
    kwh_condivisi_stimati: arrotonda(kwhCondivisiStimati, 1),
    incentivo_eur_stimato: arrotonda(incentivoStimato, 2),
    co2_evitata_kg_stimata: arrotonda(co2Stimata, 1),
    confronto_attuale: {
      kwh_condivisi: attuale.kwh_condivisi,
      incentivo_eur: attuale.incentivo_eur,
    },
  };
}
