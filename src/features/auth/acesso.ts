// Decide o que a área interna mostra. Isto é só interface: o controle real é a RLS no banco.

export const VERSAO_TERMO = '1'

export type EstadoAcesso = 'carregando' | 'entrar' | 'termo' | 'espera' | 'recusado' | 'liberado'

type Entrada = {
  carregando: boolean
  logado: boolean
  perfil: { status: 'pendente' | 'ativo' | 'bloqueado'; termo_versao: string | null } | null | undefined
}

export function decidirAcesso({ carregando, logado, perfil }: Entrada): EstadoAcesso {
  if (carregando) return 'carregando'
  if (!logado) return 'entrar'
  if (!perfil) return 'carregando'
  if (perfil.status === 'bloqueado') return 'recusado'
  // Termo no primeiro acesso, antes de qualquer outra tela.
  if (perfil.termo_versao !== VERSAO_TERMO) return 'termo'
  if (perfil.status === 'pendente') return 'espera'
  return 'liberado'
}
