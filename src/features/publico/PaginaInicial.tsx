import { Link } from 'react-router'

import { Esqueleto } from '../../components/Esqueleto'
import { TituloSecao } from '../../components/TituloSecao'
import { urlPublica } from '../../lib/armazenamento'
import { hojeISO } from '../../lib/datas'
import { useTitulo } from '../../lib/titulo'
import { separarGtsi, useDocumentos } from '../documentos/documentos'
import { useProgramacoes } from '../programacoes/programacoes'
import { BotaoInstalar } from '../pwa/BotaoInstalar'
import { useUmps } from '../umps/umps'
import { AgendaPublica } from './AgendaPublica'
import { MapaAbertura } from './MapaAbertura'
import { paragrafos, seisMesesDepois, useConfigSite } from './site'

export function PaginaInicial() {
  useTitulo()
  const hoje = hojeISO()
  const programacoes = useProgramacoes(hoje, seisMesesDepois(hoje), true)
  const umps = useUmps()
  const site = useConfigSite()
  const documentos = useDocumentos(true)
  const ativas = umps.data?.filter((u) => u.status === 'ativa') ?? []
  const gtsi = separarGtsi(documentos.data ?? []).atual
  const proximas = programacoes.data?.filter((p) => !p.cancelada).slice(0, 3) ?? []

  return (
    <>
      <section className="corte-inclinado bg-noite pt-28 pb-20 text-branco sm:pt-36 sm:pb-28">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:grid-cols-[5fr_6fr]">
          <div>
            <h1 className="text-5xl leading-[1.05] text-branco sm:text-6xl">Federação Paraíba de Mocidades</h1>
            <p className="mt-5 min-h-28 max-w-xl text-lg text-branco/90 sm:min-h-21">
              {site.data && paragrafos(site.data.sobre)[0]}
            </p>
            <div className="mt-8 flex flex-wrap items-start gap-3">
              <Link
                to="/eventos"
                viewTransition
                className="rounded-md border-2 border-destaque bg-destaque px-6 py-3 font-semibold text-branco no-underline transition-colors hover:border-destaque-escuro hover:bg-destaque-escuro"
              >
                Próximas programações
              </Link>
              <Link
                to="/federacao"
                viewTransition
                className="rounded-md border-2 border-branco px-6 py-3 font-semibold text-branco no-underline transition-colors hover:bg-branco hover:text-noite"
              >
                Conheça a federação
              </Link>
              <BotaoInstalar claro />
            </div>
          </div>
          <MapaAbertura umps={umps.data} />
        </div>
      </section>

      <section className="bg-fundo pt-28 pb-20 sm:pt-36">
        <div className="mx-auto max-w-4xl px-4">
          <TituloSecao>Próximas programações</TituloSecao>
          <div className="mt-10">
            <AgendaPublica consulta={programacoes} itens={proximas} />
          </div>
          {proximas.length > 0 && (
            <p className="mt-8 text-center">
              <Link to="/eventos" viewTransition className="font-semibold">Ver a agenda completa</Link>
            </p>
          )}
        </div>
      </section>

      <section className="bg-branco py-20">
        <div className="mx-auto max-w-6xl px-4">
          <TituloSecao>Nossas UMPs</TituloSecao>
          <div className="mt-10">
            {umps.isPending && <Esqueleto itens={4} item="h-20" className="grid gap-x-12 gap-y-4 sm:grid-cols-2" />}
            {umps.isError && <p role="alert" className="text-center">Não foi possível carregar as UMPs.</p>}
            {umps.data && ativas.length === 0 && <p className="text-center">Lista de UMPs em atualização.</p>}
            <ul className="grid gap-x-12 sm:grid-cols-2">
              {ativas.map((u) => (
                <li key={u.id} className="group relative flex items-center gap-4 border-b border-marinho/15 py-5">
                  <LogoUmp nome={u.nome} logo={u.logo_path} />
                  <span className="min-w-0 flex-1">
                    <Link
                      to={`/umps/${u.id}`}
                      viewTransition
                      className="link-cartao font-titulo text-xl font-bold text-marinho no-underline group-hover:underline"
                    >
                      {u.nome}
                    </Link>
                    <span className="block">{u.cidade}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-destaque py-16 text-branco">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-3xl text-branco">Faz parte de uma UMP?</h2>
            <p className="mt-3 text-lg">
              Entre com a sua conta Google para acompanhar a sua UMP.
              {gtsi ? ' O GTSI e os materiais da federação estão em Downloads.' : ' Os materiais da federação estão em Downloads.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/app" className="rounded-md border-2 border-branco bg-branco px-6 py-3 font-semibold text-destaque-escuro no-underline transition-colors hover:bg-destaque-suave">
              Entrar
            </Link>
            <Link
              to="/downloads"
              viewTransition
              className="rounded-md border-2 border-branco px-6 py-3 font-semibold text-branco no-underline transition-colors hover:bg-destaque-escuro"
            >
              Ver downloads
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}

function LogoUmp({ nome, logo }: { nome: string; logo: string | null }) {
  const src = urlPublica(logo)
  if (src) return <img src={src} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 shrink-0 object-contain" />
  return (
    <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-marinho font-titulo text-xl font-bold text-branco">
      {nome.replace(/^UMP\s+/i, '').charAt(0).toUpperCase()}
    </span>
  )
}
