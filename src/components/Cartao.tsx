import type { HTMLAttributes } from 'react'

/** Cartão branco, cantos de 12 px, sombra leve. */
export function Cartao({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-cartao bg-branco p-5 shadow-cartao ${className}`} {...props} />
}
