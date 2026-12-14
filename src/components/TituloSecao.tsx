import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  como?: 'h1' | 'h2'
  claro?: boolean
}

/** Título centralizado, em caixa alta, com um traço `destaque` de cada lado (branco sobre fundo vermelho/escuro). */
export function TituloSecao({ children, como: Tag = 'h2', claro = false }: Props) {
  const traco = `h-1 w-10 shrink-0 rounded-full ${claro ? 'bg-branco' : 'bg-destaque'}`
  return (
    <div className="flex items-center justify-center gap-4">
      <span aria-hidden="true" className={traco} />
      <Tag
        className={`text-center text-2xl tracking-wide uppercase sm:text-3xl ${claro ? 'text-branco' : ''}`}
      >
        {children}
      </Tag>
      <span aria-hidden="true" className={traco} />
    </div>
  )
}
