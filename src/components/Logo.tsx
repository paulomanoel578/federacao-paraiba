type Props = {
  variante?: 'horizontal' | 'emblema'
  /** Em fundo escuro, a logo vai sobre uma placa branca (a parte preta some no escuro). */
  sobreEscuro?: boolean
  className?: string
}

const arquivos = {
  horizontal: '/marca/logo-horizontal.png',
  emblema: '/marca/logo.png',
} as const

export function Logo({ variante = 'horizontal', sobreEscuro = false, className = '' }: Props) {
  const img = (
    <img
      src={arquivos[variante]}
      alt="Federação Paraíba de Mocidades"
      className={`block h-full w-auto ${sobreEscuro ? '' : className}`}
    />
  )
  if (!sobreEscuro) return img
  return <span className={`inline-flex rounded-lg bg-branco p-1.5 ${className}`}>{img}</span>
}
