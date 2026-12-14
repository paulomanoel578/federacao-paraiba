import { Navigate, Outlet } from 'react-router'

import { decidirAcesso } from './acesso'
import { useAuth } from './sessao'
import { TelaAviso } from './TelaAviso'
import { TelaTermo } from './TelaTermo'
import { usePerfil } from './usePerfil'

/** Ordem: login -> recusado -> termo -> espera -> liberado. Só interface; a RLS é o controle real. */
export function GuardaApp() {
  const { sessao, carregando } = useAuth()
  const perfil = usePerfil()

  if (perfil.isError) {
    return (
      <p role="alert" className="text-center">
        Não foi possível carregar seu perfil. Recarregue a página.
      </p>
    )
  }

  const estado = decidirAcesso({ carregando, logado: !!sessao, perfil: perfil.data })
  switch (estado) {
    case 'carregando':
      return <p className="py-10 text-center" aria-live="polite">Carregando…</p>
    case 'entrar':
      return <Navigate to="/entrar" replace />
    case 'recusado':
      return <TelaAviso tipo="recusado" email={perfil.data?.email} />
    case 'termo':
      return <TelaTermo />
    case 'espera':
      return <TelaAviso tipo="espera" email={perfil.data?.email} />
    case 'liberado':
      return <Outlet />
  }
}
