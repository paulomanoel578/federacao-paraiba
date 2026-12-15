import { aniversariantes, avisoFaixa, esquemaSocio, FAIXA_PADRAO, paraLinhaSocio } from './socios'

const base = {
  nome: 'Ana Fictícia',
  dataNascimento: '2000-01-02',
  categoria: 'ativo' as const,
  situacao: 'arrolado' as const,
  admitidoEm: '2020-01-01',
  desligadoEm: '',
  telefone: '',
  email: '',
}

describe('avisoFaixa', () => {
  it('avisa fora da faixa, sem bloquear', () => {
    expect(avisoFaixa('2000-12-14', FAIXA_PADRAO, '2026-12-14')).toBeNull()
    expect(avisoFaixa('2008-12-15', FAIXA_PADRAO, '2026-12-14')).toMatch(/Abaixo/)
    // 35 anos completos ainda está na faixa; 36, não.
    expect(avisoFaixa('1991-12-14', FAIXA_PADRAO, '2026-12-14')).toBeNull()
    expect(avisoFaixa('1990-12-14', FAIXA_PADRAO, '2026-12-14')).toMatch(/Acima/)
  })
})

describe('aniversariantes', () => {
  it('só arrolados do mês, por dia', () => {
    const lista = [
      { nome: 'B', data_nascimento: '1999-12-20', situacao: 'arrolado' },
      { nome: 'A', data_nascimento: '2001-12-05', situacao: 'arrolado' },
      { nome: 'C', data_nascimento: '2001-12-01', situacao: 'desligado' },
      { nome: 'D', data_nascimento: '2001-11-05', situacao: 'arrolado' },
    ]
    expect(aniversariantes(lista, 12).map((s) => s.nome)).toEqual(['A', 'B'])
  })
})

describe('esquemaSocio', () => {
  it('converte para a linha do banco', () => {
    expect(paraLinhaSocio(esquemaSocio.parse(base))).toEqual({
      nome: 'Ana Fictícia',
      data_nascimento: '2000-01-02',
      categoria: 'ativo',
      situacao: 'arrolado',
      admitido_em: '2020-01-01',
      desligado_em: null,
      telefone: null,
      email: null,
    })
  })

  it('desligar exige data posterior à admissão', () => {
    expect(esquemaSocio.safeParse({ ...base, situacao: 'desligado' }).success).toBe(false)
    expect(esquemaSocio.safeParse({ ...base, situacao: 'desligado', desligadoEm: '2019-01-01' }).success).toBe(false)
    expect(esquemaSocio.safeParse({ ...base, situacao: 'desligado', desligadoEm: '2021-01-01' }).success).toBe(true)
  })

  it('recusa admissão antes do nascimento e contatos inválidos', () => {
    expect(esquemaSocio.safeParse({ ...base, admitidoEm: '1999-01-01' }).success).toBe(false)
    expect(esquemaSocio.safeParse({ ...base, telefone: 'abc' }).success).toBe(false)
    expect(esquemaSocio.safeParse({ ...base, email: 'x' }).success).toBe(false)
  })
})
