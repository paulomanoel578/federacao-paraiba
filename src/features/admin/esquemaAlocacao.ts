import { z } from 'zod'

import { ehPapelFederacao, PAPEIS } from '../auth/papeis'

const dataISO = /^\d{4}-\d{2}-\d{2}$/

export const esquemaAlocacao = z
  .object({
    papel: z.enum(PAPEIS, { error: 'Escolha o papel.' }),
    umpId: z.string(),
    inicio: z.string().regex(dataISO, 'Informe a data de início.'),
    fim: z.string(),
    tambemSocio: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!ehPapelFederacao(v.papel) && !v.umpId) {
      ctx.addIssue({ code: 'custom', path: ['umpId'], message: 'Escolha a UMP.' })
    }
    if (v.fim) {
      if (!dataISO.test(v.fim)) ctx.addIssue({ code: 'custom', path: ['fim'], message: 'Data inválida.' })
      else if (v.fim < v.inicio) ctx.addIssue({ code: 'custom', path: ['fim'], message: 'O fim não pode ser antes do início.' })
    }
  })

export type DadosAlocacao = z.infer<typeof esquemaAlocacao>

function camposRpc(d: DadosAlocacao) {
  return {
    p_papel: d.papel,
    // Papel de federação nunca leva UMP, mesmo que algo tenha ficado selecionado.
    p_ump: ehPapelFederacao(d.papel) ? undefined : d.umpId,
    p_inicio: d.inicio,
    p_fim: d.fim || undefined,
  }
}

/** Converte o formulário nos parâmetros da RPC alocar_usuario. */
export function paraRpc(perfilId: string, d: DadosAlocacao) {
  return {
    p_perfil: perfilId,
    ...camposRpc(d),
    // Só faz sentido junto com um cargo de UMP.
    p_tambem_socio: d.tambemSocio && !ehPapelFederacao(d.papel) && d.papel !== 'socio',
  }
}

/** Converte o formulário nos parâmetros da RPC editar_vinculo. */
export function paraRpcEdicao(vinculoId: string, d: DadosAlocacao) {
  return { p_vinculo: vinculoId, ...camposRpc(d) }
}

const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

/** Busca por nome ou e-mail, sem diferenciar acentos e maiúsculas. */
export function filtrarPessoas<T extends { nome: string; email: string }>(pessoas: T[], busca: string): T[] {
  const alvo = normalizar(busca)
  return alvo ? pessoas.filter((p) => normalizar(`${p.nome} ${p.email}`).includes(alvo)) : pessoas
}
