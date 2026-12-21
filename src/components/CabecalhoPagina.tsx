import type { ReactNode } from 'react'

import { Icone, type NomeIcone } from './Icone'

/** Título das telas internas: ícone, nome, uma linha de explicação e as ações principais à direita. */
export function CabecalhoPagina({
  titulo,
  descricao,
  icone,
  children,
}: {
  titulo: string
  descricao?: string
  icone?: NomeIcone
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {icone && (
          <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-marinho/10 text-marinho sm:flex">
            <Icone nome={icone} className="h-6 w-6" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl">{titulo}</h1>
          {descricao && <p className="text-sm text-texto/80">{descricao}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-end gap-3">{children}</div>}
    </div>
  )
}
