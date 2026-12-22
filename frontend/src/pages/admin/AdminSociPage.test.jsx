import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdminSociPage from './AdminSociPage'
import sociService from '../../services/sociService'

vi.mock('../../services/sociService', () => ({
  default: { elenco: vi.fn(), riepilogo: vi.fn() }
}))

const forno = { id: 2, nome: 'Forno Gianni', tipo: 'impresa', comune: 'Pinerolo', data_adesione: '2024-03-15' }

describe('AdminSociPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sociService.elenco.mockResolvedValue({ dati: [forno], totale: 120 })
  })

  afterEach(() => {
    cleanup()
  })

  it('il filtro per tipo riparte dalla prima pagina', async () => {
    render(<AdminSociPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Successiva' }))
    await waitFor(() => expect(sociService.elenco).toHaveBeenLastCalledWith({ tipo: '', pagina: 2 }))

    fireEvent.click(screen.getByRole('button', { name: 'Imprese' }))
    await waitFor(() => expect(sociService.elenco).toHaveBeenLastCalledWith({ tipo: 'impresa', pagina: 1 }))
    expect(screen.getByRole('button', { name: 'Imprese' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('apre il dettaglio, mostra "—" nei mesi non calcolati e torna al filtro di prima', async () => {
    sociService.riepilogo.mockResolvedValue({
      anno: 2026, kwh_consumati: 260.1, kwh_condivisi: null, incentivo_eur: null, co2_evitata_kg: null,
      mesi: [{ mese: '2026-01', kwh_consumati: 260.1, kwh_condivisi: null, incentivo_eur: null, co2_evitata_kg: null }]
    })
    render(<AdminSociPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Imprese' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Dettaglio di Forno Gianni' }))

    const riga = (await screen.findByRole('rowheader', { name: 'gennaio 2026' })).closest('tr')
    expect([...riga.querySelectorAll('td')].map((td) => td.textContent)).toEqual(['260,1', '—', '—', '—'])
    // Gli anni vanno dall'adesione alla demo.
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['2026', '2025', '2024'])

    fireEvent.change(screen.getByLabelText('Anno'), { target: { value: '2025' } })
    await waitFor(() => expect(sociService.riepilogo).toHaveBeenLastCalledWith(2, 2025))

    fireEvent.click(screen.getByRole('button', { name: "Torna all'elenco" }))
    expect(screen.getByRole('button', { name: 'Imprese' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('mostra l\'errore e riprova', async () => {
    sociService.elenco.mockRejectedValueOnce(new Error('Server non raggiungibile'))
    render(<AdminSociPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Server non raggiungibile')
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText('Forno Gianni')).toBeInTheDocument()
  })
})
