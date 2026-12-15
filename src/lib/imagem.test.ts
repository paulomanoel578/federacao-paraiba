import { calcularDimensoes, validarImagem } from './imagem'

describe('calcularDimensoes', () => {
  it('reduz pelo lado maior', () => {
    expect(calcularDimensoes(4000, 3000, 1600)).toEqual({ largura: 1600, altura: 1200 })
    expect(calcularDimensoes(1000, 3000, 1600)).toEqual({ largura: 533, altura: 1600 })
  })
  it('nunca amplia', () => {
    expect(calcularDimensoes(300, 200, 1600)).toEqual({ largura: 300, altura: 200 })
  })
})

describe('validarImagem', () => {
  const arq = (tipo: string, tamanho = 10) => new File([new Uint8Array(tamanho)], 'x', { type: tipo })
  it('aceita JPG, PNG e WebP', () => {
    expect(validarImagem(arq('image/jpeg'))).toBeNull()
    expect(validarImagem(arq('image/png'))).toBeNull()
    expect(validarImagem(arq('image/webp'))).toBeNull()
  })
  it('recusa outros tipos', () => {
    expect(validarImagem(arq('application/pdf'))).toMatch(/JPG/)
    expect(validarImagem(arq('image/svg+xml'))).toMatch(/JPG/)
  })
})
