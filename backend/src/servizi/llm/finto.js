// Fornitore LLM deterministico per test, CI e demo senza rete né chiavi API.

const REGOLE = [
  { parole: ['inverter', 'non produce', 'fermo', 'spento'], categoria: 'guasto_impianto', urgenza: 'alta' },
  { parole: ['bolletta', 'pagament'], categoria: 'bolletta_pagamenti', urgenza: 'media' },
  { parole: ['incentiv', 'sconto'], categoria: 'incentivi_ripartizione', urgenza: 'media' },
  { parole: ['recesso', 'adesion', 'uscire'], categoria: 'adesione_recesso', urgenza: 'bassa' },
  { parole: ['reclamo', 'vergogna', 'inaccettabile'], categoria: 'reclamo', urgenza: 'media' },
];

const RIGA_IMPIANTO = /^\s*-\s*(\d+)\s*:\s*(.+?)\s*(?:\([^()]*\)\s*)?$/;

function estraiTestoSegnalazione(user) {
  const testo = String(user ?? '');
  const corrispondenza = testo.match(/<segnalazione>([\s\S]*?)<\/segnalazione>/i);
  return (corrispondenza ? corrispondenza[1] : testo).toLowerCase();
}

function trovaImpiantoId(system, testoMinuscolo) {
  for (const riga of String(system ?? '').split(/\r?\n/)) {
    const corrispondenza = riga.match(RIGA_IMPIANTO);
    if (!corrispondenza) continue;
    const nome = corrispondenza[2].trim().toLowerCase();
    if (nome && testoMinuscolo.includes(nome)) {
      return Number(corrispondenza[1]);
    }
  }
  return null;
}

export function rispostaFinta({ system = '', user = '' } = {}) {
  const testo = estraiTestoSegnalazione(user);
  const regola = REGOLE.find((r) => r.parole.some((p) => testo.includes(p)));
  const categoria = regola ? regola.categoria : 'informazioni';
  const urgenza = regola ? regola.urgenza : 'bassa';
  const impianto_id = trovaImpiantoId(system, testo);

  return JSON.stringify({ categoria, urgenza, impianto_id });
}
