// Menu das telas internas. Só esconde o que o papel não usa: quem controla o acesso é a RLS no banco.

import type { NomeIcone } from '../components/Icone'
import { ehPapelFederacao, papelBase, type Papel } from '../features/auth/papeis'

export type ItemMenu = { para: string; rotulo: string; descricao: string; icone: NomeIcone; alerta?: number }
export type GrupoMenu = { titulo: string; itens: ItemMenu[] }

export function menuInterno(p: { ehAdmin: boolean; papeis: readonly Papel[] }): GrupoMenu[] {
  const tem = (...ps: Papel[]) => p.papeis.some((x) => ps.includes(papelBase(x)))
  const veSocios = tem('secretario_ump', 'presidente_ump', 'tesoureiro_ump')
  const veTesouraria = tem('presidente_ump', 'tesoureiro_ump')
  const daFederacao = p.papeis.some(ehPapelFederacao)
  const vinculado = p.papeis.length > 0

  const ump: ItemMenu[] = [
    ...(veSocios ? [{ para: '/app/socios', rotulo: 'Sócios', descricao: 'Cadastro e contas dos sócios', icone: 'socios' as const }] : []),
    ...(p.ehAdmin || tem('presidente_ump', 'secretario_ump')
      ? [{ para: '/app/diretoria', rotulo: 'Diretoria', descricao: 'Quem compõe a diretoria', icone: 'diretoria' as const }]
      : []),
    ...(vinculado
      ? [
          { para: '/app/programacoes', rotulo: 'Programações', descricao: 'Eventos e agenda', icone: 'programacoes' as const },
          { para: '/app/documentos', rotulo: 'Documentos e GTSI', descricao: 'Arquivos oficiais e modelos', icone: 'documentos' as const },
        ]
      : []),
    ...(veSocios || tem('admin_federacao', 'mesa_federacao')
      ? [{ para: '/app/envios', rotulo: 'Envios à federação', descricao: 'Relatórios e documentos enviados', icone: 'envios' as const }]
      : []),
  ]
  const financas: ItemMenu[] = [
    ...(veTesouraria
      ? [
          { para: '/app/tesouraria', rotulo: 'Tesouraria', descricao: 'Lançamentos, saldo e comprovantes', icone: 'tesouraria' as const },
          { para: '/app/contribuicoes', rotulo: 'Contribuições', descricao: 'Mensalidades dos sócios', icone: 'contribuicoes' as const },
        ]
      : []),
    ...(veTesouraria || daFederacao
      ? [{ para: '/app/per-capita', rotulo: 'Per capita', descricao: 'Repasses à federação', icone: 'percapita' as const }]
      : []),
  ]
  const admin: ItemMenu[] = p.ehAdmin
    ? [
        { para: '/app/admin/usuarios', rotulo: 'Usuários e papéis', descricao: 'Liberar acessos e definir papéis', icone: 'usuarios' },
        { para: '/app/admin/umps', rotulo: 'UMPs', descricao: 'Cadastro das UMPs', icone: 'umps' },
        { para: '/app/admin/emails', rotulo: 'E-mails automáticos', descricao: 'Avisos enviados pelo app', icone: 'emails' },
        { para: '/app/admin/site', rotulo: 'Site público', descricao: 'Textos e contato do site', icone: 'site' },
      ]
    : []

  return [
    { titulo: 'Finanças', itens: financas },
    { titulo: 'UMP', itens: ump },
    { titulo: 'Administração', itens: admin },
  ].filter((g) => g.itens.length > 0)
}

/** Barra de baixo do celular: Início + até três atalhos; o resto fica em "Mais". */
export function atalhosCelular(grupos: readonly GrupoMenu[]) {
  const todos = grupos.flatMap((g) => g.itens)
  const atalhos = todos.length <= 4 ? todos : todos.slice(0, 3)
  const escondidos = todos.slice(atalhos.length)
  return {
    atalhos,
    temMais: escondidos.length > 0,
    alertaEmMais: escondidos.reduce((n, i) => n + (i.alerta ?? 0), 0),
  }
}

/** Põe o número de pendências nos itens (ex.: { '/app/admin/usuarios': 3 }). */
export function comAlertas(grupos: readonly GrupoMenu[], alertas: Record<string, number | undefined>): GrupoMenu[] {
  return grupos.map((g) => ({ ...g, itens: g.itens.map((i) => (alertas[i.para] ? { ...i, alerta: alertas[i.para] } : i)) }))
}
