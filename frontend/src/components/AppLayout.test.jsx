import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import AppLayout from './AppLayout'

vi.mock('./UserBar', () => ({ default: () => <div>Barra utente</div> }))
vi.mock('./SidebarNav', () => ({ default: () => <nav>Navigazione</nav> }))

describe('AppLayout', () => {
  it('renders a skip link targeting the main content', () => {
    render(
      <AppLayout role="socio" navItems={[]} title="Dashboard">
        <p>Contenuto</p>
      </AppLayout>
    )

    const link = screen.getByRole('link', { name: 'Vai al contenuto principale' })
    expect(link).toHaveAttribute('href', '#contenuto-principale')
    expect(document.querySelector('#contenuto-principale')).toHaveAttribute('tabindex', '-1')
  })
})
