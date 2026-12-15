import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router'

import { decidirAcesso } from './acesso'
import { sair, useAuth } from './sessao'
import { TelaAviso } from './TelaAviso'
import { TelaTermo } from './TelaTermo'
import { usePerfil } from './usePerfil'

/** Ordem: login -> recusado -> termo -> espera -> liberado. Só interface; a RLS é o controle real. */
export function GuardaApp() {
  const { sessao, carregando } = useAuth()
  const perfil = usePerfil()
  // Sessão de uma conta que não existe mais (removida): o perfil some; volta ao login.
  const contaRemovida = perfil.isError && (perfil.error as { code?: string }).code === 'PGRST116'
  useEffect(() => {
    if (contaRemovida) void sair()
  }, [contaRemovida])

  if (perfil.isError) {
    return (
      <div role="alert" className="py-10 text-center">
        <p>Não foi possível carregar seu perfil.</p>
        <div className="mt-4 flex justify-center gap-3">
          <button type="button" onClick={() => perfil.refetch()} className="rounded-md border border-texto/30 px-4 py-2 font-semibold hover:bg-fundo">
            Tentar de novo
          </button>
          <button type="button" onClick={() => void sair()} className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro">
            Entrar novamente
          </button>
        </div>
      </div>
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
