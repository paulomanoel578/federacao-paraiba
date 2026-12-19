import { Link } from 'react-router'

import { Cartao } from '../../components/Cartao'
import { formatarDataISO } from '../../lib/datas'
import { MinhaSituacao } from '../contribuicoes/MinhaSituacao'
import { ConfigFaixaEtaria, TotaisSocios } from '../socios/PainelFederacao'
import { TotaisTesouraria } from '../tesouraria/TotaisTesouraria'
import { ehPapelFederacao, ROTULO_PAPEL } from './papeis'
import { usePerfil } from './usePerfil'
import { useTitulo } from '../../lib/titulo'

export function Painel() {
  useTitulo('Painel')
  const { data: perfil } = usePerfil()
  if (!perfil) return null
  const editaDiretoria =
    perfil.ehAdmin || perfil.vinculos.some((v) => v.papel === 'presidente_ump' || v.papel === 'secretario_ump')
  const veSocios = perfil.vinculos.some((v) =>
    ['secretario_ump', 'presidente_ump', 'tesoureiro_ump'].includes(v.papel),
  )
  const veTesouraria = perfil.vinculos.some((v) => ['presidente_ump', 'tesoureiro_ump'].includes(v.papel))
  const daFederacao = perfil.vinculos.some((v) => ehPapelFederacao(v.papel))
  const ehSocio = perfil.vinculos.some((v) => v.papel === 'socio')
  const atalhos = [
    ...(perfil.ehAdmin
      ? [
          { para: '/app/admin/usuarios', rotulo: 'Usuários e papéis' },
          { para: '/app/admin/umps', rotulo: 'UMPs' },
          { para: '/app/admin/emails', rotulo: 'E-mails automáticos' },
          { para: '/app/admin/site', rotulo: 'Site público' },
        ]
      : []),
    ...(perfil.vinculos.length > 0
      ? [
          { para: '/app/programacoes', rotulo: 'Programações' },
          { para: '/app/documentos', rotulo: 'Documentos e GTSI' },
        ]
      : []),
    ...(veSocios || perfil.vinculos.some((v) => v.papel === 'admin_federacao' || v.papel === 'mesa_federacao')
      ? [{ para: '/app/envios', rotulo: 'Envios à federação' }]
      : []),
    ...(editaDiretoria ? [{ para: '/app/diretoria', rotulo: 'Diretoria' }] : []),
    ...(veSocios ? [{ para: '/app/socios', rotulo: 'Sócios' }] : []),
    ...(veTesouraria
      ? [
          { para: '/app/tesouraria', rotulo: 'Tesouraria' },
          { para: '/app/contribuicoes', rotulo: 'Contribuições' },
        ]
      : []),
    ...(veTesouraria || daFederacao ? [{ para: '/app/per-capita', rotulo: 'Per capita' }] : []),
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
              <span className="block text-sm text-texto/80">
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

      {ehSocio && <MinhaSituacao perfilId={perfil.id} />}
      {daFederacao && <TotaisSocios />}
      {daFederacao && <TotaisTesouraria podeReabrir={perfil.ehAdmin} />}
      {perfil.ehAdmin && <ConfigFaixaEtaria />}
    </div>
  )
}
