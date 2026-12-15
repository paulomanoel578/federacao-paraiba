import { describe, expect, it } from 'vitest'

import { detectarTipo } from './comprovantes'
import { csvDeLancamentos, livroCaixa, pdfLivroCaixa, textoPdf, type LinhaRelatorio } from './relatorios'
import {
  caminhoComprovante,
  esquemaLancamento,
  nomeComprovante,
  resumoMensal,
  resumoPorCategoria,
  totais,
} from './tesouraria'

const CAT_OFERTA = '00000000-0000-4000-8000-000000000001'
const CAT_MATERIAL = '00000000-0000-4000-8000-000000000002'
const categorias = [
  { id: CAT_OFERTA, nome: 'Ofertas', tipo: 'entrada' as const },
  { id: CAT_MATERIAL, nome: 'Material', tipo: 'saida' as const },
]
// 601 entrada 30,00; 602 saída 20,00; 603 estorno do 602 (entrada na categoria de saída)
const movimentos = [
  { tipo: 'entrada' as const, valor_centavos: 3000, data: '2026-01-10', categoria_id: CAT_OFERTA },
  { tipo: 'saida' as const, valor_centavos: 2000, data: '2026-02-05', categoria_id: CAT_MATERIAL },
  { tipo: 'entrada' as const, valor_centavos: 2000, data: '2026-02-06', categoria_id: CAT_MATERIAL },
]

describe('totais e resumos', () => {
  it('saldo = inicial + entradas - saídas, incluindo estornos', () => {
    expect(totais(10000, movimentos)).toEqual({ saldoInicial: 10000, entradas: 5000, saidas: 2000, saldo: 13000 })
  })

  it('resumo mensal acumula o saldo', () => {
    const meses = resumoMensal(10000, movimentos)
    expect(meses).toHaveLength(12)
    expect(meses[0]).toMatchObject({ entradas: 3000, saidas: 0, saldo: 13000 })
    expect(meses[1]).toMatchObject({ entradas: 2000, saidas: 2000, saldo: 13000 })
    expect(meses[11].saldo).toBe(13000)
  })

  it('estorno zera a categoria estornada', () => {
    expect(resumoPorCategoria(movimentos, categorias)).toEqual([{ ...categorias[0], total: 3000 }])
  })
})

describe('comprovantes', () => {
  it('nome e caminho seguem o código', () => {
    expect(nomeComprovante('601', 1, 'pdf')).toBe('601.pdf')
    expect(nomeComprovante('601', 3, 'jpg')).toBe('601-3.jpg')
    expect(caminhoComprovante('u', 2026, '6100', 2, 'png')).toBe('u/2026/6100-2.png')
  })

  it('detecta o tipo real pelos bytes', () => {
    expect(detectarTipo(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))).toBe('pdf')
    expect(detectarTipo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg')
    expect(detectarTipo(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png')
    // Executável renomeado para .pdf
    expect(detectarTipo(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBeNull()
  })
})

describe('formulário de lançamento', () => {
  const base = {
    tipo: 'entrada' as const,
    data: '2026-01-10',
    categoriaId: CAT_OFERTA,
    descricao: 'Oferta fictícia',
    valor: '1.234,56',
    formaPagamento: 'pix' as const,
    socioId: '',
  }

  it('converte o valor para centavos inteiros', () => {
    const r = esquemaLancamento.parse(base)
    expect(r.valorCentavos).toBe(123456)
    expect(r.socioId).toBeNull()
  })

  it('recusa valor zero, negativo ou inválido', () => {
    for (const valor of ['0', '-5,00', 'abc', '1,234']) {
      expect(esquemaLancamento.safeParse({ ...base, valor }).success).toBe(false)
    }
  })

  it('recusa data no futuro', () => {
    expect(esquemaLancamento.safeParse({ ...base, data: '2999-01-01' }).success).toBe(false)
  })
})

const linhas: LinhaRelatorio[] = [
  { codigo: '602', data: '2026-02-05', tipo: 'saida', descricao: 'Material', categoria: 'Material', forma_pagamento: 'dinheiro', valor_centavos: 2000, estornado: true, comprovantes: 1 },
  { codigo: '601', data: '2026-01-10', tipo: 'entrada', descricao: '=HYPERLINK("x")', categoria: 'Ofertas', forma_pagamento: 'pix', valor_centavos: 3000, estornado: false, comprovantes: 0 },
  { codigo: '603', data: '2026-02-06', tipo: 'entrada', descricao: 'Estorno de 602: engano', categoria: 'Material', forma_pagamento: 'dinheiro', valor_centavos: 2000, estornado: false, comprovantes: 0 },
]

describe('livro caixa', () => {
  it('ano inteiro: ordem por data e saldo linha a linha', () => {
    const l = livroCaixa(10000, linhas, null)
    expect(l.linhas.map((x) => [x.codigo, x.saldo])).toEqual([['601', 13000], ['602', 11000], ['603', 13000]])
    expect(l.saldoFinal).toBe(13000)
  })

  it('mês: começa do saldo do mês anterior', () => {
    const l = livroCaixa(10000, linhas, 2)
    expect(l.saldoAnterior).toBe(13000)
    expect(l.linhas).toHaveLength(2)
    expect([l.entradas, l.saidas, l.saldoFinal]).toEqual([2000, 2000, 13000])
  })

  it('CSV neutraliza fórmula e usa valor com sinal', () => {
    const csv = csvDeLancamentos(linhas)
    expect(csv).toContain(`'=HYPERLINK`)
    expect(csv).toContain('-20,00')
  })

  it('PDF é gerado e troca caracteres fora do WinAnsi', async () => {
    expect(textoPdf('Saída → ok — “x”')).toBe('Saída ? ok - "x"')
    const bytes = await pdfLivroCaixa({ ump: 'UMP Fictícia', ano: 2026, mes: null, saldoInicialAno: 10000, linhas, fechado: false })
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
  })
})
