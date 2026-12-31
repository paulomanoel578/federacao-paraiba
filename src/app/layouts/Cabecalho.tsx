import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'

import { Logo } from '../../components/Logo'
import { menuPublico } from '../navegacao'

const temTopoEscuro = (caminho: string) =>
  caminho === '/' || menuPublico.some((m) => caminho === m.para || caminho.startsWith(`${m.para}/`))

/** Transparente sobre o topo escuro das páginas; sólido (`noite`) ao rolar. */
export function Cabecalho() {
  const [rolou, setRolou] = useState(false)
  const [aberto, setAberto] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    const aoRolar = () => setRolou(window.scrollY > 24)
    aoRolar()
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => window.removeEventListener('scroll', aoRolar)
  }, [])

  const fechar = () => setAberto(false)

  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberto])

  // As páginas do site abrem com um topo escuro; a de erro, não.
  const solido = rolou || aberto || !temTopoEscuro(pathname)

  return (
    <header
      className={`cabecalho-site fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        solido ? 'bg-noite shadow-lg' : 'bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:h-20">
        <Link to="/" viewTransition className="h-11 sm:h-14" aria-label="Início">
          <Logo variante="horizontal" sobreEscuro className="h-full" />
        </Link>

        <nav aria-label="Principal" className="hidden font-sistema lg:block">
          <ul className="flex items-center gap-1">
            {menuPublico.map((item) => (
              <li key={item.para}>
                <NavLink
                  to={item.para}
                  viewTransition
                  className={({ isActive }) =>
                    `block border-b-2 px-3 py-2 text-sm font-semibold tracking-wide text-branco uppercase no-underline transition-colors hover:border-branco ${
                      isActive ? 'border-destaque' : 'border-transparent'
                    }`
                  }
                >
                  {item.rotulo}
                </NavLink>
              </li>
            ))}
            <li className="ml-2">
              <Link
                to="/app"
                className="rounded-md bg-destaque px-4 py-2 text-sm font-semibold text-branco no-underline transition-colors hover:bg-destaque-escuro"
              >
                Entrar
              </Link>
            </li>
          </ul>
        </nav>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-md text-branco hover:bg-branco/10 lg:hidden"
          aria-expanded={aberto}
          aria-controls="menu-celular"
          aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
          onClick={() => setAberto((v) => !v)}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {aberto ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {aberto && (
        <nav id="menu-celular" aria-label="Principal" onClick={fechar} className="menu-abrir border-t border-branco/10 bg-noite font-sistema lg:hidden">
          <ul className="mx-auto max-w-6xl px-4 py-3">
            {menuPublico.map((item) => (
              <li key={item.para}>
                <NavLink
                  to={item.para}
                  viewTransition
                  className="block rounded-md px-3 py-3 font-semibold tracking-wide text-branco uppercase no-underline hover:bg-branco/10"
                >
                  {item.rotulo}
                </NavLink>
              </li>
            ))}
            <li className="mt-2">
              <Link
                to="/app"
                className="block rounded-md bg-destaque px-3 py-3 text-center font-semibold text-branco no-underline hover:bg-destaque-escuro"
              >
                Entrar
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  )
}
