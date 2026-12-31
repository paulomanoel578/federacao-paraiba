import type { ReactNode } from 'react'

import { TituloSecao } from './TituloSecao'

/** Topo escuro das páginas do site, com a divisória inclinada. A seção seguinte precisa de `pt-24` ou mais. */
export function TopoPagina({ titulo, antes, children }: { titulo: string; antes?: ReactNode; children?: ReactNode }) {
  return (
    <section className="corte-inclinado bg-noite pt-32 pb-20 text-branco sm:pt-40 sm:pb-28">
      <div className="mx-auto max-w-3xl px-4 text-center">
        {antes}
        <TituloSecao como="h1" claro>
          {titulo}
        </TituloSecao>
        {children && <div className="mt-5 text-lg text-branco/90">{children}</div>}
      </div>
    </section>
  )
}
