// Pendências de acesso para o administrador: quem espera liberação e quem foi liberado mas está sem papel.
// É só um aviso de interface; a RLS já impede que um não-administrador leia esses dados.

import { useQuery } from '@tanstack/react-query'

import { hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'

type VinculoAberto = { perfil_id: string; fim: string | null; encerrado_em: string | null }

/** Sem papel: ativo e sem vínculo em aberto (um vínculo que ainda vai começar conta como papel atribuído). */
export function semPapel<T extends { id: string }>(ativos: readonly T[], vinculos: readonly VinculoAberto[], hoje: string) {
  const comPapel = new Set(
    vinculos.filter((v) => v.encerrado_em === null && (v.fim === null || v.fim >= hoje)).map((v) => v.perfil_id),
  )
  return ativos.filter((p) => !comPapel.has(p.id))
}

export function textoPendencias(aguardando: number, semPapelQtd: number) {
  const partes: string[] = []
  if (aguardando) partes.push(aguardando === 1 ? '1 pessoa aguarda liberação' : `${aguardando} pessoas aguardam liberação`)
  if (semPapelQtd) partes.push(semPapelQtd === 1 ? '1 pessoa está sem papel' : `${semPapelQtd} pessoas estão sem papel`)
  return partes.join(' e ')
}

export function usePendenciasAcesso(ativo: boolean) {
  return useQuery({
    queryKey: ['admin', 'pendencias'],
    enabled: ativo,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [pendentes, ativos, vinculos] = await Promise.all([
        supabase.from('perfis').select('id').eq('status', 'pendente'),
        supabase.from('perfis').select('id').eq('status', 'ativo'),
        supabase.from('vinculos').select('perfil_id, fim, encerrado_em').is('encerrado_em', null),
      ])
      for (const r of [pendentes, ativos, vinculos]) if (r.error) throw r.error
      const aguardando = pendentes.data?.length ?? 0
      const sem = semPapel(ativos.data ?? [], vinculos.data ?? [], hojeISO()).length
      return { aguardando, semPapel: sem, total: aguardando + sem }
    },
  })
}
