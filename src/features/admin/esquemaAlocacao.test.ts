import { esquemaAlocacao, filtrarPessoas, paraRpc, paraRpcEdicao } from './esquemaAlocacao'

const base = { papel: 'secretario_ump' as const, umpId: 'ump-1', inicio: '2026-01-01', fim: '', tambemSocio: false }

describe('esquemaAlocacao', () => {
  it('aceita papel de UMP com UMP', () => {
    expect(esquemaAlocacao.safeParse(base).success).toBe(true)
  })

  it('exige UMP para papel de UMP', () => {
    const r = esquemaAlocacao.safeParse({ ...base, umpId: '' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(['umpId'])
  })

  it('papel de federação dispensa UMP', () => {
    expect(esquemaAlocacao.safeParse({ ...base, papel: 'mesa_federacao', umpId: '' }).success).toBe(true)
  })

  it('fim antes do início é inválido', () => {
    const r = esquemaAlocacao.safeParse({ ...base, fim: '2025-12-31' })
    expect(r.error?.issues[0].message).toBe('O fim não pode ser antes do início.')
  })
})

describe('paraRpc', () => {
  it('papel de federação nunca envia UMP', () => {
    expect(paraRpc('p', { ...base, papel: 'mesa_federacao' }).p_ump).toBeUndefined()
  })
  it('fim vazio vira undefined', () => {
    expect(paraRpc('p', base)).toEqual({
      p_perfil: 'p',
      p_papel: 'secretario_ump',
      p_ump: 'ump-1',
      p_inicio: '2026-01-01',
      p_fim: undefined,
      p_tambem_socio: false,
    })
  })
  it('pede o papel de sócio só junto com cargo de UMP', () => {
    const marcado = { ...base, tambemSocio: true }
    expect(paraRpc('p', marcado).p_tambem_socio).toBe(true)
    expect(paraRpc('p', { ...marcado, papel: 'mesa_federacao' }).p_tambem_socio).toBe(false)
    expect(paraRpc('p', { ...marcado, papel: 'socio' }).p_tambem_socio).toBe(false)
  })
})

describe('paraRpcEdicao', () => {
  it('identifica o vínculo e leva os campos do formulário', () => {
    expect(paraRpcEdicao('v', { ...base, fim: '2026-12-31' })).toEqual({
      p_vinculo: 'v',
      p_papel: 'secretario_ump',
      p_ump: 'ump-1',
      p_inicio: '2026-01-01',
      p_fim: '2026-12-31',
    })
  })
  it('trocar para papel de federação solta a UMP', () => {
    expect(paraRpcEdicao('v', { ...base, papel: 'mesa_federacao' }).p_ump).toBeUndefined()
  })
})

describe('filtrarPessoas', () => {
  const pessoas = [
    { nome: 'José Fictício', email: 'jf@exemplo.test' },
    { nome: '', email: 'sem.nome@exemplo.test' },
  ]
  it('ignora acentos e maiúsculas, e acha pelo e-mail', () => {
    expect(filtrarPessoas(pessoas, ' JOSE ')).toEqual([pessoas[0]])
    expect(filtrarPessoas(pessoas, 'sem.nome')).toEqual([pessoas[1]])
  })
  it('busca vazia mostra todos', () => {
    expect(filtrarPessoas(pessoas, ' ')).toEqual(pessoas)
  })
})
