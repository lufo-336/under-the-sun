// Filtro dei dati personali: sostituisce con segnaposto ciò che non deve arrivare all'LLM.
// Nel database resta il testo originale. I nomi propri non si toccano di proposito:
// toglierebbero anche nomi di impianti e comuni.

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const IBAN = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){4,7}(?:\s?[A-Z0-9]{1,3})?\b/gi;
const POD = /\bIT\d{3}E\d{8}\b/gi;
const CODICE_FISCALE = /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/gi;
const TELEFONO =
  /(?<![\w.,/+-])(?:(?:\+|00)39[\s.-]?)?\d{2,4}(?:[\s./-]?\d{2,4}){1,3}(?![\w])/g;

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const DATA_BREVE = /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/;

// Una sequenza di cifre è un telefono solo se ha una lunghezza plausibile e non è una data.
// I separatori ammessi sono spazio, punto, trattino e barra (011/0371500).
function sostituisciTelefono(trovato) {
  const cifre = trovato.replace(/\D/g, '');
  if (cifre.length < 8 || cifre.length > 13) return trovato;
  if (DATA_ISO.test(trovato) || DATA_BREVE.test(trovato)) return trovato;
  return '[TELEFONO]';
}

export function mascheraDatiPersonali(testo) {
  return String(testo ?? '')
    .replace(EMAIL, '[EMAIL]')
    .replace(IBAN, '[IBAN]')
    .replace(POD, '[POD]')
    .replace(CODICE_FISCALE, '[CF]')
    .replace(TELEFONO, sostituisciTelefono);
}
