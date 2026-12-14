import { useQuery } from '@tanstack/react-query'

import { hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { vinculoVigente } from './papeis'
import { useAuth } from './sessao'

export function usePerfil() {
  const { sessao } = useAuth()
  const uid = sessao?.user.id

  return useQuery({
    queryKey: ['perfil', uid],
    enabled: !!uid,
    queryFn: async () => {
      const perfil = await supabase
        .from('perfis')
        .select('id, nome, email, status, termo_versao, termo_aceito_em')
        .eq('id', uid!)
        .single()
      if (perfil.error) throw perfil.error

      const vinculos = await supabase
        .from('vinculos')
        .select('id, papel, ump_id, inicio, fim, encerrado_em, umps(nome)')
        .eq('perfil_id', uid!)
      if (vinculos.error) throw vinculos.error

      const hoje = hojeISO()
      const vigentes = vinculos.data.filter((v) => vinculoVigente(v, hoje))
      return {
        ...perfil.data,
        vinculos: vigentes,
        // Só para a interface; o banco valida de novo em cada operação.
        ehAdmin: vigentes.some((v) => v.papel === 'admin_federacao'),
      }
    },
  })
}
