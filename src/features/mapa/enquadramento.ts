// Recorte do mapa (viewBox) para aproximar a região das UMPs, mantendo a proporção 1000x600.

export const MAPA = { largura: 1000, altura: 600 } as const

export type Caixa = { x: number; y: number; largura: number; altura: number }

export const ESTADO_INTEIRO: Caixa = { x: 0, y: 0, ...MAPA }

export function enquadrar(pontos: readonly { x: number; y: number }[], margem = 60, larguraMinima = 260): Caixa {
  if (pontos.length === 0) return ESTADO_INTEIRO
  const xs = pontos.map((p) => p.x)
  const ys = pontos.map((p) => p.y)
  const proporcao = MAPA.altura / MAPA.largura
  let largura = Math.max(Math.max(...xs) - Math.min(...xs) + 2 * margem, larguraMinima)
  let altura = largura * proporcao
  const alturaNecessaria = Math.max(...ys) - Math.min(...ys) + 2 * margem
  if (alturaNecessaria > altura) {
    altura = alturaNecessaria
    largura = altura / proporcao
  }
  // Arredonda as dimensões antes de limitar a posição, para a caixa nunca passar da borda.
  largura = Math.round(Math.min(largura, MAPA.largura))
  altura = Math.round(Math.min(altura, MAPA.altura))
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const x = Math.min(Math.max(Math.round(cx - largura / 2), 0), MAPA.largura - largura)
  const y = Math.min(Math.max(Math.round(cy - altura / 2), 0), MAPA.altura - altura)
  return { x, y, largura, altura }
}

export const paraViewBox = (c: Caixa) => `${c.x} ${c.y} ${c.largura} ${c.altura}`
