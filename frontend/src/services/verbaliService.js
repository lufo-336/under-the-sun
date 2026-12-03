import apiClient from './apiClient'

export const verbaliService = {
  elenco: () => apiClient.get('/verbali'),
  dettaglio: (id) => apiClient.get(`/verbali/${id}`)
}

export default verbaliService
