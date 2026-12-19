import { describe, expect, it } from 'vitest'

import {
  competenciasDoAno,
  configVigente,
  esquemaConfig,
  resumoCobrancas,
  rotuloCompetencia,
  situacaoPorSocio,
  situacaoSocio,
} from './contribuicoes'

const mensal = { modalidade: 'mensal' as const, vigente_desde: '2026-03-01' }
const anual = { modalidade: 'anual' as const, vigente_desde: '2027-01-01' }

describe('configVigente', () => {
  it('usa a configuração mais recente até a competência', () => {
    expect(configVigente([mensal, anual], '2026-02-01')).toBeNull()
    expect(configVigente([mensal, anual], '2026-12-01')).toBe(mensal)
    expect(configVigente([mensal, anual], '2027-05-01')).toBe(anual)
  })
})

describe('competenciasDoAno', () => {
  it('mensal: de março (vigência) até o mês de hoje', () => {
    expect(competenciasDoAno(2026, [mensal], '2026-06-15')).toEqual(['2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01'])
  })
  it('anual: só janeiro', () => {
    expect(competenciasDoAno(2027, [mensal, anual], '2027-12-31')).toEqual(['2027-01-01'])
  })
  it('sem configuração, nenhuma competência', () => {
    expect(competenciasDoAno(2026, [], '2026-12-31')).toEqual([])
  })
})

describe('rotuloCompetencia', () => {
  it('formata mês/ano ou só o ano', () => {
    expect(rotuloCompetencia('2026-12-01', 'mensal')).toBe('12/2026')
    expect(rotuloCompetencia('2027-01-01', 'anual')).toBe('2027')
  })
})

describe('situacaoSocio', () => {
  it('pendente prevalece; isento só se tudo isento; senão em dia', () => {
    expect(situacaoSocio([])).toBe('sem_cobranca')
    expect(situacaoSocio([{ status: 'paga' }, { status: 'pendente' }])).toBe('pendente')
    expect(situacaoSocio([{ status: 'isenta' }, { status: 'isenta' }])).toBe('isento')
    expect(situacaoSocio([{ status: 'paga' }, { status: 'isenta' }])).toBe('em_dia')
  })
})

describe('esquemaConfig', () => {
  it('converte o valor para centavos e a vigência para o dia 1º', () => {
    const r = esquemaConfig.parse({ modalidade: 'mensal', valor: '12,50', incluiCooperadores: true, vigenteDesde: '2026-12' })
    expect(r.valorCentavos).toBe(1250)
    expect(r.vigenteDesdeISO).toBe('2026-12-01')
  })
  it('anuidade só a partir de janeiro; valor positivo', () => {
    expect(esquemaConfig.safeParse({ modalidade: 'anual', valor: '120', incluiCooperadores: true, vigenteDesde: '2026-07' }).success).toBe(false)
    expect(esquemaConfig.safeParse({ modalidade: 'mensal', valor: '0', incluiCooperadores: true, vigenteDesde: '2026-07' }).success).toBe(false)
  })
})

// Validação da Fase 5: UMP fictícia conferida contra a planilha de valores esperados (feita à mão).
// Mensalidade R$ 10,00 de março a dezembro de 2026; 3 sócios.
//   Ana:   paga todas as 10                        -> devido 100,00, pago 100,00
//   Bruno: paga 6, 4 pendentes                      -> devido 100,00, pago  60,00, aberto 40,00
//   Carla: cooperadora isenta o ano todo (10 isentas) -> devido 0, isento 100,00
// Totais: devido 200,00; recebido 160,00; em aberto 40,00; isento 100,00.
describe('planilha da UMP fictícia', () => {
  const meses = competenciasDoAno(2026, [mensal], '2026-12-31')
  const cobrancas = meses.flatMap((comp, i) => [
    { socio_id: 'a', socios: { nome: 'Ana Fictícia' }, competencia: comp, status: 'paga' as const, valor_centavos: 1000 },
    { socio_id: 'b', socios: { nome: 'Bruno Fictício' }, competencia: comp, status: (i < 6 ? 'paga' : 'pendente') as 'paga' | 'pendente', valor_centavos: 1000 },
    { socio_id: 'c', socios: { nome: 'Carla Fictícia' }, competencia: comp, status: 'isenta' as const, valor_centavos: 1000 },
  ])
  it('10 competências no ano', () => expect(meses).toHaveLength(10))
  it('totais batem com a planilha', () => {
    expect(resumoCobrancas(cobrancas)).toEqual({ devido: 20000, pago: 16000, pendente: 4000, isento: 10000 })
  })
  it('situação por sócio bate com a planilha', () => {
    expect(situacaoPorSocio(cobrancas)).toEqual([
      { socioId: 'a', nome: 'Ana Fictícia', situacao: 'em_dia', emAberto: 0 },
      { socioId: 'b', nome: 'Bruno Fictício', situacao: 'pendente', emAberto: 4000 },
      { socioId: 'c', nome: 'Carla Fictícia', situacao: 'isento', emAberto: 0 },
    ])
  })
})
