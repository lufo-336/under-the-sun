import apiClient from './apiClient'

const costruisciQuery = (filtri = {}) => {
  const parametri = new URLSearchParams()

  for (const chiave of ['impianto_id', 'da', 'a', 'tipo', 'stato']) {
    const valore = filtri[chiave]
    if (valore != null && valore !== '') {
      parametri.set(chiave, valore)
    }
  }

  const query = parametri.toString()
  return query ? `?${query}` : ''
}

export const anomalieService = {
  elenco: (filtri) => apiClient.get(`/anomalie${costruisciQuery(filtri)}`),
  aggiornaStato: (id, stato) => apiClient.patch(`/anomalie/${id}`, { stato })
}

export default anomalieService
