// Dinheiro sempre em centavos (inteiro). Nunca float.

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function exigirInteiro(centavos: number): void {
  if (!Number.isSafeInteger(centavos)) {
    throw new RangeError(`Valor em centavos deve ser inteiro: ${centavos}`)
  }
}

/** 12345 -> "R$ 123,45" */
export function formatarCentavos(centavos: number): string {
  exigirInteiro(centavos)
  // Divisão só para exibição; o valor guardado continua inteiro.
  return formatador.format(centavos / 100)
}

/**
 * Converte texto digitado em reais para centavos, sem passar por float.
 * Aceita "1.234,56", "1234,5", "R$ 10", "-3,00". Retorna null se inválido.
 */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.replace(/R\$|\s| /g, '')
  const m = /^(-)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(limpo)
  if (!m) return null
  const [, sinal, inteiros, frac = ''] = m
  const centavos = BigInt(inteiros.replace(/\./g, '')) * 100n + BigInt(frac.padEnd(2, '0') || '0')
  const n = Number(sinal ? -centavos : centavos)
  return Number.isSafeInteger(n) ? n : null
}
