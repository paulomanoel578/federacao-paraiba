import { formatarCentavos, reaisParaCentavos } from './moeda'

const semNbsp = (s: string) => s.replace(/ /g, ' ')

describe('formatarCentavos', () => {
  it('formata em BRL', () => {
    expect(semNbsp(formatarCentavos(12345))).toBe('R$ 123,45')
    expect(semNbsp(formatarCentavos(0))).toBe('R$ 0,00')
    expect(semNbsp(formatarCentavos(123456789))).toBe('R$ 1.234.567,89')
  })

  it('recusa valor não inteiro', () => {
    expect(() => formatarCentavos(10.5)).toThrow(RangeError)
  })
})

describe('reaisParaCentavos', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,5', 123450],
    ['R$ 10', 1000],
    ['0,10', 10],
    ['-3,00', -300],
    ['0,29', 29], // 0.29 * 100 em float daria 28.999...
  ])('%s -> %i', (texto, esperado) => {
    expect(reaisParaCentavos(texto)).toBe(esperado)
  })

  it.each(['', 'abc', '1,234', '1.23,45', '10,'])('rejeita %j', (texto) => {
    expect(reaisParaCentavos(texto)).toBeNull()
  })
})
