import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import OperatoreImpiantiPage from './OperatoreImpiantiPage'
import impiantiService from '../../services/impiantiService'
import anomalieService from '../../services/anomalieService'

vi.mock('../../services/impiantiService', () => ({
  default: { elenco: vi.fn(), produzione: vi.fn() }
}))

vi.mock('../../services/anomalieService', () => ({
  default: { elenco: vi.fn(), aggiornaStato: vi.fn() }
}))

describe('OperatoreImpiantiPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    impiantiService.produzione.mockResolvedValue([])
    anomalieService.elenco.mockResolvedValue([])
  })

  afterEach(() => {
    cleanup()
  })

  it('legge l\'elenco come array e mostra lo stato vuoto senza errori', async () => {
    impiantiService.elenco.mockResolvedValue([])

    render(<OperatoreImpiantiPage />)

    expect(await screen.findByText('Nessun impianto disponibile.')).toBeInTheDocument()
    await waitFor(() => expect(impiantiService.elenco).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('Impossibile caricare gli impianti.')).not.toBeInTheDocument()
  })

  it('mostra gli impianti restituiti dal service', async () => {
    impiantiService.elenco.mockResolvedValue([
      { id: 1, nome: 'Scuola media', comune: 'Roma', kwp: 20, anomalie_aperte: 0 }
    ])

    render(<OperatoreImpiantiPage />)

    expect(await screen.findByRole('heading', { name: 'Scuola media' })).toBeInTheDocument()
  })
})
