import { Link, Outlet } from 'react-router'

import { Logo } from '../../components/Logo'
import { sair, useAuth } from '../../features/auth/sessao'

/** Telas internas: sóbrias, fundo `fundo`, cartões brancos, sem faixas decorativas. */
export function LayoutInterno() {
  const { sessao } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col bg-fundo">
      <a
        href="#conteudo"
        className="sr-only z-[60] rounded bg-branco px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <header className="border-b border-marinho/10 bg-branco">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/app" className="h-10 shrink-0" aria-label="Painel">
            <Logo variante="horizontal" className="h-full" />
          </Link>
          <nav aria-label="Conta" className="flex items-center gap-4 font-sistema text-sm font-semibold">
            <Link to="/">Site público</Link>
            {sessao && (
              <button type="button" onClick={sair} className="text-marinho hover:underline">
                Sair
              </button>
            )}
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="focus:outline-none mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
