import apiClient from './apiClient'

export const socioService = {
  riepilogo: (anno) => apiClient.get(`/me/riepilogo?anno=${anno}`),
  consumi: ({ da, a, granularita }) =>
    apiClient.get(`/me/consumi?${new URLSearchParams({ da, a, granularita })}`),
  bollette: (anno) => apiClient.get(`/me/bollette?anno=${anno}`),
  simulazione: (input) => apiClient.post('/me/simulazione', input),
  elencoSegnalazioni: () => apiClient.get('/me/segnalazioni'),
  inviaSegnalazione: (testo) => apiClient.post('/me/segnalazioni', { testo })
}

export default socioService
