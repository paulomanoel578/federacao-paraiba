import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { Cabecalho } from './Cabecalho'

function renderizar() {
  const router = createMemoryRouter([{ path: '*', element: <Cabecalho /> }])
  return render(<RouterProvider router={router} />)
}

describe('Cabecalho', () => {
  it('abre e fecha o menu do celular', () => {
    renderizar()
    const botao = screen.getByRole('button', { name: 'Abrir menu' })
    expect(botao).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(botao)
    expect(screen.getByRole('button', { name: 'Fechar menu' })).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById('menu-celular')).toBeInTheDocument()
  })

  it('fica sólido ao rolar', () => {
    renderizar()
    const header = screen.getByRole('banner')
    expect(header.className).toContain('bg-transparent')
    Object.defineProperty(window, 'scrollY', { value: 100, configurable: true })
    fireEvent.scroll(window)
    expect(header.className).toContain('bg-noite')
  })
})
