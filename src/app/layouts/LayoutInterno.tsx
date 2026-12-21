import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'

import { Icone } from '../../components/Icone'
import { Logo } from '../../components/Logo'
import { decidirAcesso } from '../../features/auth/acesso'
import { sair, useAuth } from '../../features/auth/sessao'
import { usePerfil } from '../../features/auth/usePerfil'
import { usePendenciasAcesso } from '../../features/admin/pendencias'
import { atalhosCelular, comAlertas, menuInterno, type GrupoMenu, type ItemMenu } from '../navegacaoInterna'

/**
 * Telas internas: sóbrias, fundo `fundo`, cartões brancos.
 * Computador: menu lateral fixo. Celular: barra de atalhos embaixo e o restante em "Mais".
 */
export function LayoutInterno() {
  const { sessao, carregando } = useAuth()
  const perfil = usePerfil()
  const liberado = decidirAcesso({ carregando, logado: !!sessao, perfil: perfil.data }) === 'liberado'
  const pendencias = usePendenciasAcesso(liberado && !!perfil.data?.ehAdmin)
  const grupos =
    liberado && perfil.data
      ? comAlertas(menuInterno({ ehAdmin: perfil.data.ehAdmin, papeis: perfil.data.vinculos.map((v) => v.papel) }), {
          '/app/admin/usuarios': pendencias.data?.total,
        })
      : []
  // "Mais" fecha sozinho ao trocar de tela: fica aberto só no caminho em que foi aberto.
  const { pathname } = useLocation()
  const [maisEm, setMaisEm] = useState<string | null>(null)
  const maisAberto = maisEm === pathname

  const nome = perfil.data?.nome?.split(' ')[0]

  return (
    <div className="min-h-dvh bg-fundo lg:flex">
      <a
        href="#conteudo"
        className="sr-only z-[60] rounded bg-branco px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>

      {/* Computador: menu lateral */}
      {liberado && (
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-marinho/10 bg-branco lg:flex">
          <Link to="/app" className="block h-20 px-5 py-4" aria-label="Painel">
            <Logo variante="horizontal" className="h-full" />
          </Link>
          <nav aria-label="Menu do app" className="flex-1 overflow-y-auto px-3 pb-4 font-sistema">
            <ItemNav item={{ para: '/app', rotulo: 'Início', descricao: '', icone: 'inicio' }} fim />
            <ListaGrupos grupos={grupos} />
          </nav>
          <div className="border-t border-marinho/10 p-3 font-sistema text-sm">
            {nome && (
              <p className="px-3 pb-2">
                <span className="block font-semibold text-marinho">{nome}</span>
                {perfil.data?.email && <span className="block truncate text-xs text-texto/80">{perfil.data.email}</span>}
              </p>
            )}
            <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2 font-semibold no-underline hover:bg-fundo">
              <Icone nome="site" /> Ver o site
            </Link>
            <button type="button" onClick={sair} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 font-semibold text-marinho hover:bg-fundo">
              <Icone nome="sair" /> Sair
            </button>
          </div>
        </aside>
      )}

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        {/* Celular (e telas de login/termo): barra de cima */}
        <header className={`sticky top-0 z-40 border-b border-marinho/10 bg-branco/95 backdrop-blur ${liberado ? 'lg:hidden' : ''}`}>
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
            <Link to="/app" className="h-10 shrink-0" aria-label="Painel">
              <Logo variante="horizontal" className="h-full" />
            </Link>
            <nav aria-label="Conta" className="flex items-center gap-4 font-sistema text-sm font-semibold">
              {!liberado && <Link to="/">Ver o site</Link>}
              {sessao && (
                <button type="button" onClick={sair} className="flex items-center gap-1.5 text-marinho hover:underline">
                  <Icone nome="sair" className="h-4 w-4" /> Sair
                </button>
              )}
            </nav>
          </div>
        </header>

        <main
          id="conteudo"
          tabIndex={-1}
          className={`mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8 ${liberado ? 'pb-28 lg:pb-8' : ''}`}
        >
          <Outlet />
        </main>
      </div>

      {/* Celular: barra de baixo */}
      {liberado && (
        <BarraCelular grupos={grupos} maisAberto={maisAberto} alternarMais={() => setMaisEm(maisAberto ? null : pathname)} />
      )}
    </div>
  )
}

function ItemNav({ item, fim = false }: { item: ItemMenu; fim?: boolean }) {
  return (
    <NavLink
      to={item.para}
      end={fim}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold no-underline transition-colors ${
          isActive ? 'bg-marinho text-branco' : 'text-texto hover:bg-fundo hover:text-marinho'
        }`
      }
    >
      <Icone nome={item.icone} />
      <span className="flex-1">{item.rotulo}</span>
      <Selo n={item.alerta} />
    </NavLink>
  )
}

/** Bolinha vermelha com o número de pendências. */
function Selo({ n, className = '' }: { n?: number; className?: string }) {
  if (!n) return null
  return (
    <span className={`inline-flex min-w-5 items-center justify-center rounded-full bg-destaque px-1.5 text-xs leading-5 font-bold text-branco ${className}`}>
      {n > 99 ? '99+' : n}
      <span className="sr-only"> {n === 1 ? 'pendência' : 'pendências'}</span>
    </span>
  )
}

function ListaGrupos({ grupos }: { grupos: readonly GrupoMenu[] }) {
  return grupos.map((g) => (
    <div key={g.titulo} className="mt-5">
      <p className="px-3 pb-1 text-xs font-semibold tracking-wider text-texto/70 uppercase">{g.titulo}</p>
      <ul className="space-y-0.5">
        {g.itens.map((i) => (
          <li key={i.para}>
            <ItemNav item={i} />
          </li>
        ))}
      </ul>
    </div>
  ))
}

function BarraCelular({
  grupos,
  maisAberto,
  alternarMais,
}: {
  grupos: readonly GrupoMenu[]
  maisAberto: boolean
  alternarMais: () => void
}) {
  const { atalhos, temMais, alertaEmMais } = atalhosCelular(grupos)
  const aba = 'flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold no-underline leading-tight'
  const curto = (r: string) => r.replace(' à federação', '').replace(' e GTSI', '').replace(' e papéis', '')
  return (
    <>
      {maisAberto && (
        <div className="fixed inset-0 z-40 bg-noite/40 lg:hidden" onClick={alternarMais} aria-hidden="true" />
      )}
      {maisAberto && (
        <div
          id="menu-mais"
          role="dialog"
          aria-label="Mais opções"
          className="fixed inset-x-0 bottom-16 z-50 max-h-[70dvh] overflow-y-auto rounded-t-2xl bg-branco px-3 pt-2 pb-4 shadow-2xl lg:hidden"
        >
          <nav aria-label="Todas as telas" className="font-sistema">
            <ListaGrupos grupos={grupos} />
            <div className="mt-5 border-t border-marinho/10 pt-3">
              <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold no-underline hover:bg-fundo">
                <Icone nome="site" /> Ver o site
              </Link>
            </div>
          </nav>
        </div>
      )}
      <nav
        aria-label="Atalhos"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-marinho/10 bg-branco pb-[env(safe-area-inset-bottom)] font-sistema lg:hidden"
      >
        <ul className="mx-auto flex h-16 max-w-lg">
          {[{ para: '/app', rotulo: 'Início', descricao: '', icone: 'inicio' as const }, ...atalhos].map((a) => (
            <li key={a.para} className="flex flex-1">
              <NavLink
                to={a.para}
                end={a.para === '/app'}
                className={({ isActive }) => `${aba} ${isActive ? 'text-destaque' : 'text-texto/80'}`}
              >
                <span className="relative">
                  <Icone nome={a.icone} className="h-6 w-6" />
                  <Selo n={a.alerta} className="absolute -top-1.5 -right-3" />
                </span>
                {curto(a.rotulo)}
              </NavLink>
            </li>
          ))}
          {temMais && (
            <li className="flex flex-1">
              <button
                type="button"
                onClick={alternarMais}
                aria-expanded={maisAberto}
                aria-controls="menu-mais"
                className={`${aba} ${maisAberto ? 'text-destaque' : 'text-texto/80'}`}
              >
                <span className="relative">
                  <Icone nome={maisAberto ? 'fechar' : 'mais'} className="h-6 w-6" />
                  {!maisAberto && <Selo n={alertaEmMais} className="absolute -top-1.5 -right-3" />}
                </span>
                Mais
              </button>
            </li>
          )}
        </ul>
      </nav>
    </>
  )
}
