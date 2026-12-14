import apiClient from './apiClient'

export const impiantiService = {
  elenco: async () => {
    const dati = await apiClient.get('/impianti')
    if (!Array.isArray(dati)) {
      throw new Error('La risposta del server per gli impianti non è valida.')
    }
    return dati
  },
  produzione: (id, { da, a, granularita }) =>
    apiClient.get(`/impianti/${id}/produzione?${new URLSearchParams({ da, a, granularita })}`)
}

export default impiantiService
