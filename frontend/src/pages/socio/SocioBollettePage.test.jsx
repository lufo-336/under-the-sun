import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SocioBollettePage from './SocioBollettePage'
import socioService from '../../services/socioService'

vi.mock('../../services/socioService', () => ({
  default: { bollette: vi.fn() }
}))

// recharts misura il contenitore: in jsdom è 0×0, quindi il grafico non disegna e non serve.
vi.mock('recharts', async (originale) => ({
  ...(await originale()),
  ResponsiveContainer: () => null
}))

const risposta2026 = {
  anno: 2026,
  anni_disponibili: [2024, 2025, 2026],
  kwh: 191.3,
  importo_eur: 67.13,
  bollette: [
    { mese: '2026-01', kwh: 102.5, importo_eur: 35.96 },
    { mese: '2026-02', kwh: 88.8, importo_eur: 31.17 }
  ]
}

describe('SocioBollettePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('chiede il 2026 e mostra totali e bollette dalla più recente', async () => {
    socioService.bollette.mockResolvedValue(risposta2026)

    render(<SocioBollettePage />)

    const tabella = await screen.findByRole('table')
    expect(socioService.bollette).toHaveBeenCalledWith(2026)
    const righe = within(tabella).getAllByRole('row').slice(1)
    expect(righe.map((riga) => within(riga).getByRole('rowheader').textContent)).toEqual(['febbraio 2026', 'gennaio 2026'])
    expect(within(righe[0]).getByText(/31,17/)).toBeInTheDocument()
    expect(screen.getByText(/67,13/)).toBeInTheDocument()
    expect(screen.getByText('2 bollette nel 2026')).toBeInTheDocument()
  })

  it('il selettore offre gli anni disponibili e ricarica l\'anno scelto', async () => {
    socioService.bollette.mockResolvedValue(risposta2026)

    render(<SocioBollettePage />)

    const selettore = await screen.findByLabelText('Anno')
    await waitFor(() => expect(selettore).not.toBeDisabled())
    expect(within(selettore).getAllByRole('option').map((o) => o.value)).toEqual(['2026', '2025', '2024'])

    socioService.bollette.mockResolvedValue({ ...risposta2026, anno: 2024, bollette: [] })
    fireEvent.change(selettore, { target: { value: '2024' } })

    expect(await screen.findByText('Nessuna bolletta per il 2024.')).toBeInTheDocument()
    expect(socioService.bollette).toHaveBeenLastCalledWith(2024)
  })

  it('in caso di errore mostra il messaggio e riprova', async () => {
    socioService.bollette.mockRejectedValueOnce(new Error('Servizio non raggiungibile'))
    socioService.bollette.mockResolvedValueOnce(risposta2026)

    render(<SocioBollettePage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Servizio non raggiungibile')
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(socioService.bollette).toHaveBeenCalledTimes(2)
  })
})
