import type { ReactNode } from 'react'

import { Icone } from '../../components/Icone'
import { textoPendencias } from './pendencias'

/** Notificação para o administrador: quem aguarda liberação e quem está sem papel. */
export function AvisoPendencias({
  aguardando,
  semPapel,
  children,
}: {
  aguardando: number
  semPapel: number
  children?: ReactNode
}) {
  if (!aguardando && !semPapel) return null
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-cartao border-l-4 border-destaque bg-branco p-4 shadow-cartao">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destaque-suave text-destaque-escuro">
        <Icone nome="usuarios" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-marinho">Acessos pendentes</p>
        <p className="text-sm">{textoPendencias(aguardando, semPapel)}.</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}
