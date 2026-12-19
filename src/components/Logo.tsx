type Props = {
  variante?: 'horizontal' | 'emblema'
  /** Em fundo escuro, a logo vai sobre uma placa branca (a parte preta some no escuro). */
  sobreEscuro?: boolean
  className?: string
}

// Versões WebP reduzidas das logos oficiais de public/marca (mesmo desenho, só menores para a tela).
const arquivos = {
  horizontal: { src: '/marca/logo-horizontal.webp', largura: 480, altura: 165 },
  emblema: { src: '/marca/logo.webp', largura: 240, altura: 254 },
} as const

export function Logo({ variante = 'horizontal', sobreEscuro = false, className = '' }: Props) {
  const img = (
    <img
      src={arquivos[variante].src}
      width={arquivos[variante].largura}
      height={arquivos[variante].altura}
      alt="Federação Paraíba de Mocidades"
      className={`block h-full w-auto ${sobreEscuro ? '' : className}`}
    />
  )
  if (!sobreEscuro) return img
  return <span className={`inline-flex rounded-lg bg-branco p-1.5 ${className}`}>{img}</span>
}
