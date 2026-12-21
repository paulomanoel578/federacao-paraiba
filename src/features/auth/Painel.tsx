import { Link } from 'react-router'

import { comAlertas, menuInterno } from '../../app/navegacaoInterna'
import { botaoPrincipal } from '../../components/estilos'
import { Icone } from '../../components/Icone'
import { formatarDataISO } from '../../lib/datas'
import { useTitulo } from '../../lib/titulo'
import { AvisoPendencias } from '../admin/AvisoPendencias'
import { usePendenciasAcesso } from '../admin/pendencias'
import { MinhaSituacao } from '../contribuicoes/MinhaSituacao'
import { ConfigFaixaEtaria, TotaisSocios } from '../socios/PainelFederacao'
import { TotaisTesouraria } from '../tesouraria/TotaisTesouraria'
import { ehPapelFederacao, ROTULO_PAPEL } from './papeis'
import { usePerfil } from './usePerfil'

export function Painel() {
  useTitulo('Painel')
  const { data: perfil } = usePerfil()
  const pendencias = usePendenciasAcesso(!!perfil?.ehAdmin)
  if (!perfil) return null
  const papeis = perfil.vinculos.map((v) => v.papel)
  const grupos = comAlertas(menuInterno({ ehAdmin: perfil.ehAdmin, papeis }), { '/app/admin/usuarios': pendencias.data?.total })
  const daFederacao = papeis.some(ehPapelFederacao)
  const ehSocio = papeis.includes('socio')

  return (
    <div className="space-y-8">
      <section aria-labelledby="ola">
        <h1 id="ola" className="text-2xl sm:text-3xl">
          Olá{perfil.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}
        </h1>
        <p id="seus-papeis" className="mt-3 text-xs font-semibold tracking-wider text-texto/80 uppercase font-sistema">
          Seus papéis
        </p>
        <ul aria-labelledby="seus-papeis" className="mt-2 flex flex-wrap gap-2">
          {perfil.vinculos.map((v) => (
            <li
              key={v.id}
              className="rounded-full border border-marinho/15 bg-branco px-3 py-1 text-sm"
              title={`desde ${formatarDataISO(v.inicio)}${v.fim ? ` até ${formatarDataISO(v.fim)}` : ''}`}
            >
              <span className="font-semibold text-marinho">{ROTULO_PAPEL[v.papel]}</span>
              <span className="text-texto/80"> · {v.umps?.nome ?? 'Federação'}</span>
            </li>
          ))}
        </ul>
      </section>

      {perfil.ehAdmin && pendencias.data && (
        <AvisoPendencias aguardando={pendencias.data.aguardando} semPapel={pendencias.data.semPapel}>
          <Link to="/app/admin/usuarios" className={`${botaoPrincipal} no-underline`}>
            Resolver agora
          </Link>
        </AvisoPendencias>
      )}

      {grupos.map((g) => (
        <section key={g.titulo} aria-labelledby={`grupo-${g.titulo}`}>
          <h2 id={`grupo-${g.titulo}`} className="text-sm font-semibold tracking-wider text-texto/80 uppercase font-sistema">
            {g.titulo}
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.itens.map((i) => (
              <li key={i.para}>
                <Link
                  to={i.para}
                  className="group flex h-full items-center gap-4 rounded-cartao bg-branco p-4 text-texto no-underline shadow-cartao ring-1 ring-transparent transition hover:-translate-y-0.5 hover:ring-marinho/20"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-marinho/10 text-marinho transition-colors group-hover:bg-marinho group-hover:text-branco">
                    <Icone nome={i.icone} className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-titulo text-lg font-bold text-marinho">{i.rotulo}</span>
                    <span className="block text-sm text-texto/80">{i.descricao}</span>
                  </span>
                  {i.alerta ? (
                    <span className="rounded-full bg-destaque px-2 text-xs leading-5 font-bold text-branco">
                      {i.alerta}
                      <span className="sr-only"> {i.alerta === 1 ? 'pendência' : 'pendências'}</span>
                    </span>
                  ) : (
                    <Icone nome="seta" className="h-5 w-5 shrink-0 text-texto/40 group-hover:text-marinho" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {ehSocio && <MinhaSituacao perfilId={perfil.id} />}
      {daFederacao && <TotaisSocios />}
      {daFederacao && <TotaisTesouraria podeReabrir={perfil.ehAdmin} />}
      {perfil.ehAdmin && <ConfigFaixaEtaria />}
    </div>
  )
}
