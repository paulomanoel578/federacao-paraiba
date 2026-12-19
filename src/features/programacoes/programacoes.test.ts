import { describe, expect, it } from 'vitest'

import { caminhoImagem, descreverHorario, esquemaProgramacao, gradeDoMes, instante, limitesDoMes, partes, porDia } from './programacoes'

describe('instante e partes (Fortaleza, UTC−3)', () => {
  it('ida e volta sem deslocar o dia', () => {
    const i = instante('2026-12-20', '22:30')
    expect(i).toBe('2026-12-20T22:30:00-03:00')
    expect(partes(i)).toEqual({ data: '2026-12-20', hora: '22:30' })
    // 01:30 UTC do dia 21 ainda é dia 20 em Fortaleza.
    expect(partes('2026-12-21T01:30:00Z')).toEqual({ data: '2026-12-20', hora: '22:30' })
  })
})

describe('limitesDoMes', () => {
  it('vira o ano em dezembro', () => {
    expect(limitesDoMes(2026, 12)).toEqual({ de: '2026-12-01', ate: '2027-01-01' })
    expect(limitesDoMes(2026, 2)).toEqual({ de: '2026-02-01', ate: '2026-03-01' })
  })
})

describe('gradeDoMes', () => {
  it('dezembro de 2026 começa numa terça e tem 31 dias', () => {
    const g = gradeDoMes(2026, 12)
    expect(g[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(g.flat().filter(Boolean)).toHaveLength(31)
    expect(g.every((s) => s.length === 7)).toBe(true)
  })
  it('fevereiro de 2028 (bissexto) tem 29 dias', () => {
    expect(gradeDoMes(2028, 2).flat().filter(Boolean)).toHaveLength(29)
  })
})

describe('porDia e descreverHorario', () => {
  it('agrupa pelo dia de Fortaleza', () => {
    const m = porDia([{ inicio: '2026-12-21T01:30:00Z' }, { inicio: '2026-12-20T12:00:00-03:00' }])
    expect([...m.keys()]).toEqual(['2026-12-20'])
    expect(m.get('2026-12-20')).toHaveLength(2)
  })
  it('mesmo dia mostra intervalo de horas; dias diferentes mostram a data final', () => {
    expect(descreverHorario('2026-12-20T19:00:00-03:00', '2026-12-20T21:00:00-03:00')).toMatch(/20\/12\/2026 · 19:00–21:00$/)
    expect(descreverHorario('2026-12-20T19:00:00-03:00', '2026-12-22T12:00:00-03:00')).toMatch(/19:00 até 22\/12 12:00$/)
    expect(descreverHorario('2026-12-20T19:00:00-03:00', null)).toMatch(/20\/12\/2026 · 19:00$/)
  })
})

describe('esquemaProgramacao', () => {
  const base = {
    escopo: 'federacao',
    titulo: 'Congresso',
    data: '2026-12-20',
    hora: '19:00',
    dataFim: '',
    horaFim: '',
    local: '',
    responsavel: '',
    descricao: '',
    visibilidade: 'publica' as const,
  }
  it('federação vira ump nulo; sem término, fim nulo', () => {
    const r = esquemaProgramacao.parse(base)
    expect(r.umpId).toBeNull()
    expect(r.inicio).toBe('2026-12-20T19:00:00-03:00')
    expect(r.fim).toBeNull()
  })
  it('só a hora de término usa o mesmo dia', () => {
    expect(esquemaProgramacao.parse({ ...base, horaFim: '21:00' }).fim).toBe('2026-12-20T21:00:00-03:00')
  })
  it('término antes do início ou data sem hora é recusado', () => {
    expect(esquemaProgramacao.safeParse({ ...base, horaFim: '18:00' }).success).toBe(false)
    expect(esquemaProgramacao.safeParse({ ...base, dataFim: '2026-12-21' }).success).toBe(false)
  })
})

describe('caminhoImagem', () => {
  it('pasta da UMP ou "federacao"', () => {
    expect(caminhoImagem(null, 'x')).toBe('federacao/x.webp')
    expect(caminhoImagem('u', 'x')).toBe('u/x.webp')
  })
})
