import { Link, Outlet } from 'react-router'

import { Logo } from '../../components/Logo'

/** Telas internas: sóbrias, fundo `fundo`, cartões brancos, sem faixas decorativas. */
export function LayoutInterno() {
  return (
    <div className="flex min-h-dvh flex-col bg-fundo">
      <header className="border-b border-marinho/10 bg-branco">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link to="/app" className="h-10" aria-label="Painel">
            <Logo variante="horizontal" className="h-full" />
          </Link>
          <Link to="/" className="font-sistema text-sm font-semibold">
            Site público
          </Link>
        </div>
      </header>
      <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
