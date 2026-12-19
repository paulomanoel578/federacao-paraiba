import { describe, expect, it } from 'vitest'

import { esquemaDocumento, porCategoria, separarGtsi } from './documentos'

const doc = (titulo: string, categoria: string, gtsi = false, data_versao: string | null = null, criado_em = '2026-01-01T12:00:00Z') => ({
  titulo,
  categoria,
  gtsi,
  data_versao,
  criado_em,
})

describe('separarGtsi', () => {
  it('a versão vigente é a de data mais recente', () => {
    const r = separarGtsi([doc('GTSI', 'GTSI', true, '2020-01-10'), doc('Modelo', 'Modelos'), doc('GTSI', 'GTSI', true, '2025-06-01')])
    expect(r.atual?.data_versao).toBe('2025-06-01')
    expect(r.anteriores.map((d) => d.data_versao)).toEqual(['2020-01-10'])
    expect(r.demais.map((d) => d.titulo)).toEqual(['Modelo'])
  })
  it('no empate de data, vale o publicado por último', () => {
    const r = separarGtsi([
      doc('Antigo', 'GTSI', true, '2025-06-01', '2025-06-02T10:00:00Z'),
      doc('Corrigido', 'GTSI', true, '2025-06-01', '2025-06-05T10:00:00Z'),
    ])
    expect(r.atual?.titulo).toBe('Corrigido')
  })
  it('sem GTSI publicado', () => {
    expect(separarGtsi([doc('Modelo', 'Modelos')]).atual).toBeNull()
  })
})

describe('porCategoria', () => {
  it('agrupa e ordena em pt-BR', () => {
    const g = porCategoria([doc('Ofício', 'Modelos'), doc('Ata', 'Modelos'), doc('Hino', 'Áudios'), doc('Curso', 'Vídeos')])
    expect(g.map((x) => x.categoria)).toEqual(['Áudios', 'Modelos', 'Vídeos'])
    expect(g[1].itens.map((d) => d.titulo)).toEqual(['Ata', 'Ofício'])
  })
})

describe('esquemaDocumento', () => {
  const base = { tipo: 'arquivo' as const, titulo: 'Modelo de ata', categoria: 'Modelos', descricao: '', url: '', versao: '', dataVersao: '', gtsi: false, publico: false }
  it('link precisa ser https', () => {
    expect(esquemaDocumento.safeParse({ ...base, tipo: 'link', url: 'http://x.test' }).success).toBe(false)
    expect(esquemaDocumento.safeParse({ ...base, tipo: 'link', url: 'https://x.test/v' }).success).toBe(true)
  })
  it('GTSI exige a data da versão', () => {
    expect(esquemaDocumento.safeParse({ ...base, gtsi: true }).success).toBe(false)
    expect(esquemaDocumento.safeParse({ ...base, gtsi: true, dataVersao: '2025-06-01' }).success).toBe(true)
  })
})
