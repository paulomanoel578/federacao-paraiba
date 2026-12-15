import { Link } from 'react-router'

import { Cartao } from '../../components/Cartao'
import { formatarDataISO } from '../../lib/datas'
import { ROTULO_PAPEL } from './papeis'
import { usePerfil } from './usePerfil'

export function Painel() {
  const { data: perfil } = usePerfil()
  if (!perfil) return null
  const editaDiretoria =
    perfil.ehAdmin || perfil.vinculos.some((v) => v.papel === 'presidente_ump' || v.papel === 'secretario_ump')
  const atalhos = [
    ...(perfil.ehAdmin
      ? [
          { para: '/app/admin/usuarios', rotulo: 'Usuários e papéis' },
          { para: '/app/admin/umps', rotulo: 'UMPs' },
        ]
      : []),
    ...(editaDiretoria ? [{ para: '/app/diretoria', rotulo: 'Diretoria' }] : []),
  ]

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

      {atalhos.length > 0 && (
        <Cartao>
          <h2 className="text-lg">Gestão</h2>
          <ul className="mt-2 space-y-2">
            {atalhos.map((a) => (
              <li key={a.para}>
                <Link to={a.para} className="font-semibold">
                  {a.rotulo} →
                </Link>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </div>
  )
}
