import { enquadrar, ESTADO_INTEIRO } from './enquadramento'

const dentro = (c: ReturnType<typeof enquadrar>, p: { x: number; y: number }) =>
  p.x >= c.x && p.x <= c.x + c.largura && p.y >= c.y && p.y <= c.y + c.altura

describe('enquadrar', () => {
  it('sem pontos mostra o estado inteiro', () => {
    expect(enquadrar([])).toEqual(ESTADO_INTEIRO)
  })

  it('aproxima o litoral, com proporção 1000x600 e dentro dos limites', () => {
    const pontos = [
      { x: 965.5, y: 295.9 }, // João Pessoa
      { x: 968.3, y: 254.2 }, // Cabedelo
    ]
    const c = enquadrar(pontos)
    expect(c.largura).toBeGreaterThanOrEqual(260)
    expect(c.largura).toBeLessThan(400)
    expect(c.largura / c.altura).toBeCloseTo(1000 / 600, 1)
    expect(c.x + c.largura).toBeLessThanOrEqual(1000)
    for (const p of pontos) expect(dentro(c, p)).toBe(true)
  })

  it('pontos distantes voltam ao estado inteiro', () => {
    expect(enquadrar([{ x: 70, y: 235 }, { x: 965, y: 296 }])).toEqual(ESTADO_INTEIRO)
  })
})
