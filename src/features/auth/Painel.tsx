import { Link } from 'react-router'

import { Cartao } from '../../components/Cartao'
import { formatarDataISO } from '../../lib/datas'
import { ROTULO_PAPEL } from './papeis'
import { usePerfil } from './usePerfil'

export function Painel() {
  const { data: perfil } = usePerfil()
  if (!perfil) return null

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">Olá{perfil.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}</h1>

      <Cartao>
        <h2 className="text-lg">Seus papéis</h2>
        <ul className="mt-3 divide-y divide-texto/10">
          {perfil.vinculos.map((v) => (
            <li key={v.id} className="py-2">
              <span className="font-semibold">{ROTULO_PAPEL[v.papel]}</span>
              <span className="text-texto/80"> · {v.umps?.nome ?? 'Federação'}</span>
              <span className="block text-sm text-texto/70">
                desde {formatarDataISO(v.inicio)}
                {v.fim ? ` até ${formatarDataISO(v.fim)}` : ''}
              </span>
            </li>
          ))}
        </ul>
      </Cartao>

      {perfil.ehAdmin && (
        <Cartao>
          <h2 className="text-lg">Administração</h2>
          <Link to="/app/admin/usuarios" className="mt-2 inline-block font-semibold">
            Usuários e papéis →
          </Link>
        </Cartao>
      )}
    </div>
  )
}
