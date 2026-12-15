import { esquemaMembro, FEDERACAO, paraLinhaMembro } from './diretoria'

const base = {
  nome: 'Pessoa Fictícia',
  cargo: 'Presidente',
  ordem: '1',
  gestaoInicio: '2026-01-01',
  gestaoFim: '',
  instagram: '',
  publicar: false,
}

describe('esquemaMembro', () => {
  it('converte para a linha da federação', () => {
    const linha = paraLinhaMembro(FEDERACAO, esquemaMembro.parse(base))
    expect(linha).toEqual({
      ump_id: null,
      nome: 'Pessoa Fictícia',
      cargo: 'Presidente',
      ordem: 1,
      gestao_inicio: '2026-01-01',
      gestao_fim: null,
      instagram: null,
      publicar: false,
    })
  })

  it('usa a UMP do escopo', () => {
    expect(paraLinhaMembro('ump-1', esquemaMembro.parse(base)).ump_id).toBe('ump-1')
  })

  it('valida a gestão e o Instagram', () => {
    expect(esquemaMembro.safeParse({ ...base, gestaoFim: '2025-01-01' }).success).toBe(false)
    expect(esquemaMembro.parse({ ...base, instagram: '@pessoa.ficticia' }).instagram).toBe('pessoa.ficticia')
    expect(esquemaMembro.safeParse({ ...base, instagram: 'a b' }).success).toBe(false)
  })
})
