import apiClient from './apiClient'

export const comunitaService = {
  kpi: (anno) => apiClient.get(`/comunita/kpi${anno != null ? `?anno=${anno}` : ''}`),
  energia: ({ da, a, granularita }) =>
    apiClient.get(`/comunita/energia?${new URLSearchParams({ da, a, granularita })}`)
}

export default comunitaService
