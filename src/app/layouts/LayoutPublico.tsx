import { Outlet, ScrollRestoration } from 'react-router'

import { Cabecalho } from './Cabecalho'
import { Rodape } from './Rodape'

export function LayoutPublico() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only z-[60] rounded bg-branco px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <Cabecalho />
      <main id="conteudo" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Rodape />
      <ScrollRestoration />
    </div>
  )
}
