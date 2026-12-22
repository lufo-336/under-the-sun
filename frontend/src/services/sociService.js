import apiClient from './apiClient'

const costruisciQuery = ({ tipo, pagina } = {}) => {
  const parametri = new URLSearchParams()
  if (tipo) parametri.set('tipo', tipo)
  if (pagina != null) parametri.set('pagina', pagina)

  const query = parametri.toString()
  return query ? `?${query}` : ''
}

export const sociService = {
  elenco: (filtri) => apiClient.get(`/soci${costruisciQuery(filtri)}`),
  riepilogo: (id, anno) => apiClient.get(`/soci/${id}/riepilogo?anno=${anno}`)
}

export default sociService
