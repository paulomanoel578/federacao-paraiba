// Compressão de imagens no navegador antes do envio (economiza o 1 GB do Storage gratuito).

export const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'] as const
const LIMITE_ORIGINAL = 15 * 1024 * 1024

/** Reduz para caber em `max` px no lado maior, mantendo a proporção. Nunca amplia. */
export function calcularDimensoes(largura: number, altura: number, max: number) {
  const fator = Math.min(1, max / Math.max(largura, altura))
  return { largura: Math.round(largura * fator), altura: Math.round(altura * fator) }
}

export function validarImagem(arquivo: File): string | null {
  if (!(TIPOS_IMAGEM as readonly string[]).includes(arquivo.type)) return 'Use uma imagem JPG, PNG ou WebP.'
  if (arquivo.size > LIMITE_ORIGINAL) return 'Imagem muito grande (máximo de 15 MB antes da compressão).'
  return null
}

/** Redimensiona e converte (WebP por padrão). `max` = lado maior em px (padrão do projeto: 1600). */
export async function comprimirImagem(
  arquivo: File,
  max = 1600,
  qualidade = 0.85,
  formato: 'image/webp' | 'image/jpeg' = 'image/webp',
): Promise<Blob> {
  const erro = validarImagem(arquivo)
  if (erro) throw new Error(erro)
  const bitmap = await createImageBitmap(arquivo)
  const { largura, altura } = calcularDimensoes(bitmap.width, bitmap.height, max)
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Navegador sem suporte a canvas.')
  if (formato === 'image/jpeg') {
    // JPEG não tem transparência: fundo branco em vez de preto.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, largura, altura)
  }
  ctx.drawImage(bitmap, 0, 0, largura, altura)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao comprimir a imagem.'))), formato, qualidade),
  )
}
