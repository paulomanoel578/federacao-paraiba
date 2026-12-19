import { describe, expect, it } from 'vitest'

import { diasAtePrazo, esquemaPerCapita, podeCongelar, resumoRepasses, valorDevido } from './percapita'

describe('valorDevido', () => {
  it('quantidade x valor, em centavos inteiros', () => {
    expect(valorDevido(12, 1500)).toBe(18000)
    expect(valorDevido(0, 1500)).toBe(0)
    expect(() => valorDevido(1.5, 1500)).toThrow(RangeError)
  })
})

describe('diasAtePrazo', () => {
  it('conta dias de calendário, inclusive virando o ano', () => {
    expect(diasAtePrazo('2026-04-30', '2026-04-15')).toBe(15)
    expect(diasAtePrazo('2026-04-30', '2026-04-27')).toBe(3)
    expect(diasAtePrazo('2027-01-02', '2026-12-31')).toBe(2)
    expect(diasAtePrazo('2026-04-30', '2026-05-02')).toBe(-2)
  })
})

describe('podeCongelar', () => {
  it('a partir da data de corte e só uma vez', () => {
    expect(podeCongelar({ data_corte: '2026-03-31', congelado_em: null }, '2026-03-30')).toBe(false)
    expect(podeCongelar({ data_corte: '2026-03-31', congelado_em: null }, '2026-03-31')).toBe(true)
    expect(podeCongelar({ data_corte: '2026-03-31', congelado_em: '2026-04-01T12:00:00Z' }, '2026-04-02')).toBe(false)
  })
})

describe('esquemaPerCapita', () => {
  it('prazo não pode ser antes do corte', () => {
    expect(esquemaPerCapita.safeParse({ valor: '15', dataCorte: '2026-03-31', prazo: '2026-03-01', contaCooperadores: false }).success).toBe(false)
    expect(esquemaPerCapita.parse({ valor: '15,00', dataCorte: '2026-03-31', prazo: '2026-04-30', contaCooperadores: false }).valorCentavos).toBe(1500)
  })
})

// Planilha do per capita fictício de 2026: R$ 15,00 por sócio.
//   UMP A: 12 sócios -> 180,00 confirmado
//   UMP B:  7 sócios -> 105,00 registrado (aguardando a federação)
//   UMP C:  4 sócios ->  60,00 pendente
// Totais: 23 sócios; devido 345,00; confirmado 180,00; aguardando 105,00; pendente 60,00.
describe('planilha do per capita', () => {
  it('totais batem', () => {
    const repasses = [
      { qtd_ativos: 12, valor_devido_centavos: valorDevido(12, 1500), status: 'confirmado' as const },
      { qtd_ativos: 7, valor_devido_centavos: valorDevido(7, 1500), status: 'registrado' as const },
      { qtd_ativos: 4, valor_devido_centavos: valorDevido(4, 1500), status: 'pendente' as const },
    ]
    expect(resumoRepasses(repasses)).toEqual({ socios: 23, devido: 34500, confirmado: 18000, aguardando: 10500, pendente: 6000 })
  })
})
