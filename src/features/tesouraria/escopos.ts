import { papelBase } from '../auth/papeis'
import { usePerfil } from '../auth/usePerfil'
import { useUmps } from '../umps/umps'

export type Escopo = { id: string; nome: string; desativada: boolean; podeLancar: boolean }

/** UMPs cuja tesouraria o usuário vê; lança só o tesoureiro de UMP ativa (o banco confere de novo). */
export function useEscopos(): Escopo[] | null {
  const { data: eu } = usePerfil()
  const { data: umps } = useUmps()
  if (!eu || !umps) return null
  const papeis = new Map<string, Set<string>>()
  for (const v of eu.vinculos) {
    const papel = papelBase(v.papel)
    if (!v.ump_id || !['presidente_ump', 'tesoureiro_ump'].includes(papel)) continue
    papeis.set(v.ump_id, (papeis.get(v.ump_id) ?? new Set()).add(papel))
  }
  return umps
    .filter((u) => papeis.has(u.id))
    .map((u) => ({
      id: u.id,
      nome: u.nome,
      desativada: u.status === 'desativada',
      podeLancar: u.status === 'ativa' && papeis.get(u.id)!.has('tesoureiro_ump'),
    }))
}
