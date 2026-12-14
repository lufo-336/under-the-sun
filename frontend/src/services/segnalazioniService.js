import apiClient from './apiClient'

const costruisciQuery = (filtri = {}) => {
  const parametri = new URLSearchParams()

  for (const chiave of ['stato', 'categoria', 'urgenza', 'pagina']) {
    const valore = filtri[chiave]
    if (valore != null && valore !== '') {
      parametri.set(chiave, valore)
    }
  }

  const query = parametri.toString()
  return query ? `?${query}` : ''
}

export const segnalazioniService = {
  elenco: (filtri) => apiClient.get(`/segnalazioni${costruisciQuery(filtri)}`),
  dettaglio: (id) => apiClient.get(`/segnalazioni/${id}`),
  aggiorna: (id, campi) => apiClient.patch(`/segnalazioni/${id}`, campi)
}

export default segnalazioniService
