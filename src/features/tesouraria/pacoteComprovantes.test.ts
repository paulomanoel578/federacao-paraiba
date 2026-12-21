import { describe, expect, it } from 'vitest'

import { destinoNoZip, limparNome, planejarPacote, textoLeiaMe, type LancamentoPacote } from './pacoteComprovantes'

const base: LancamentoPacote = {
  codigo: '601',
  data: '2026-03-15',
  tipo: 'saida',
  descricao: 'Lanche do congresso',
  valor_centavos: 2500,
  estorno_de: null,
  comprovantes: [],
}

describe('pacote de comprovantes', () => {
  it('renomeia com código, data, tipo, descrição e valor, na pasta do mês', () => {
    expect(destinoNoZip(base, 1, 'pdf')).toBe('03-março/601 - 15-03-2026 - Saída - Lanche do congresso - R$ 25,00.pdf')
    expect(destinoNoZip({ ...base, tipo: 'entrada', valor_centavos: 123456 }, 2, 'jpg')).toBe(
      '03-março/601-2 - 15-03-2026 - Entrada - Lanche do congresso - R$ 1.234,56.jpg',
    )
    expect(destinoNoZip({ ...base, estorno_de: 'x' }, 1, 'pdf')).toContain(' - Estorno - ')
  })

  it('tira caracteres proibidos e encurta descrições longas', () => {
    expect(limparNome('Nota 1/2: "lanche" <ok>?')).toBe('Nota 1 2 lanche ok')
    const longo = limparNome('a'.repeat(100))
    expect(longo).toHaveLength(60)
    expect(longo.endsWith('…')).toBe(true)
  })

  it('filtra pelo mês e lista quem está sem comprovante (estorno não conta)', () => {
    const lancs: LancamentoPacote[] = [
      { ...base, comprovantes: [{ ordem: 2, path: 'u/2026/601-2.JPG' }, { ordem: 1, path: 'u/2026/601.pdf' }] },
      { ...base, codigo: '602' },
      { ...base, codigo: '603', estorno_de: 'id-601' },
      { ...base, codigo: '604', data: '2026-04-01', comprovantes: [{ ordem: 1, path: 'u/2026/604.png' }] },
    ]
    const marco = planejarPacote(lancs, 3)
    expect(marco.itens.map((i) => i.path)).toEqual(['u/2026/601.pdf', 'u/2026/601-2.JPG'])
    expect(marco.itens[1].destino.endsWith('.jpg')).toBe(true)
    expect(marco.semComprovante.map((l) => l.codigo)).toEqual(['602'])
    expect(marco.totalLancamentos).toBe(3)
    expect(planejarPacote(lancs, null).itens).toHaveLength(3)
  })

  it('LEIA-ME aponta pendências e falhas', () => {
    const txt = textoLeiaMe({
      ump: 'UMP Teste',
      periodo: 'março de 2026',
      geradoEm: '21/12/2026 10:00',
      incluidos: 1,
      totalLancamentos: 2,
      semComprovante: [{ ...base, codigo: '602' }],
      falhas: ['03-março/x.pdf'],
    })
    expect(txt).toContain('LANÇAMENTOS SEM COMPROVANTE:')
    expect(txt).toContain('- 602 · 15/03/2026 · Saída · Lanche do congresso · R$ 25,00')
    expect(txt).toContain('- 03-março/x.pdf')
  })
})
