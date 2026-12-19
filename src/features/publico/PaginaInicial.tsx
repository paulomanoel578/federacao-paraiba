import { Link } from 'react-router'

import { Cartao } from '../../components/Cartao'
import { TituloSecao } from '../../components/TituloSecao'
import { hojeISO } from '../../lib/datas'
import { useTitulo } from '../../lib/titulo'
import { separarGtsi, useDocumentos } from '../documentos/documentos'
import { CartaoProgramacao } from '../programacoes/PaginaProgramacoes'
import { useProgramacoes } from '../programacoes/programacoes'
import { BotaoInstalar } from '../pwa/BotaoInstalar'
import { useUmps } from '../umps/umps'
import { paragrafos, useConfigSite } from './site'

function seisMesesDepois(hoje: string) {
  const total = Number(hoje.slice(0, 4)) * 12 + Number(hoje.slice(5, 7)) - 1 + 6
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`
}

export function PaginaInicial() {
  useTitulo()
  const hoje = hojeISO()
  const programacoes = useProgramacoes(hoje, seisMesesDepois(hoje), true)
  const umps = useUmps()
  const site = useConfigSite()
  const documentos = useDocumentos(true)
  const ativas = umps.data?.filter((u) => u.status === 'ativa') ?? []
  const cidades = new Set(ativas.map((u) => u.cidade)).size
  const gtsi = separarGtsi(documentos.data ?? []).atual
  const proximas = programacoes.data?.filter((p) => !p.cancelada).slice(0, 3) ?? []

  return (
    <>
      <section className="relative overflow-hidden bg-noite pt-28 pb-24 text-branco sm:pt-36 sm:pb-32">
        <div className="mx-auto max-w-6xl px-4">
          <p className="font-sistema text-sm font-semibold tracking-widest text-branco/80 uppercase">
            União de Mocidade Presbiteriana
          </p>
          <h1 className="mt-3 max-w-2xl text-4xl leading-tight text-branco sm:text-5xl">Federação Paraíba de Mocidades</h1>
          {site.data && <p className="mt-4 max-w-xl text-lg text-branco/90">{paragrafos(site.data.sobre)[0]}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/eventos"
              className="rounded-md bg-destaque px-6 py-3 font-semibold text-branco no-underline hover:bg-destaque-escuro"
            >
              Próximas programações
            </Link>
            <Link
              to="/umps"
              className="rounded-md border-2 border-branco px-6 py-3 font-semibold text-branco no-underline hover:bg-branco hover:text-noite"
            >
              Conheça as UMPs
            </Link>
            <BotaoInstalar claro />
          </div>
        </div>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-12 origin-bottom-left -skew-y-2 translate-y-6 bg-fundo" />
      </section>

      <section className="bg-fundo py-16">
        <div className="mx-auto max-w-6xl px-4">
          <TituloSecao>Próximas programações</TituloSecao>
          {programacoes.isPending && <p className="mt-8 text-center" aria-live="polite">Carregando…</p>}
          {programacoes.data && proximas.length === 0 && (
            <p className="mt-8 text-center">Nenhuma programação pública marcada por enquanto.</p>
          )}
          <ul className="mx-auto mt-10 max-w-4xl space-y-4" aria-label="Próximas programações">
            {proximas.map((p) => (
              <li key={p.id}>
                <CartaoProgramacao programacao={p} />
              </li>
            ))}
          </ul>
          {proximas.length > 0 && (
            <p className="mt-6 text-center">
              <Link to="/eventos" className="font-semibold">Ver a agenda completa</Link>
            </p>
          )}
        </div>
      </section>

      <section className="bg-branco py-16">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:grid-cols-2 lg:grid-cols-3">
          <Cartao className="border border-marinho/10">
            <h2 className="text-xl">Nossas UMPs</h2>
            <p className="mt-2">
              {umps.data
                ? `${ativas.length} ${ativas.length === 1 ? 'UMP' : 'UMPs'} em ${cidades} ${cidades === 1 ? 'cidade' : 'cidades'} da Paraíba.`
                : 'Carregando…'}
            </p>
            <Link to="/umps" className="mt-4 inline-block font-semibold">Ver o mapa</Link>
          </Cartao>
          <Cartao className="border border-marinho/10">
            <h2 className="text-xl">A Federação</h2>
            <p className="mt-2">Quem somos e a diretoria atual.</p>
            <Link to="/federacao" className="mt-4 inline-block font-semibold">Conhecer</Link>
          </Cartao>
          <Cartao className="border border-marinho/10">
            <h2 className="text-xl">Downloads</h2>
            <p className="mt-2">{gtsi ? 'GTSI e materiais da federação.' : 'Materiais da federação para as UMPs.'}</p>
            <Link to="/downloads" className="mt-4 inline-block font-semibold">Ver materiais</Link>
          </Cartao>
        </div>
      </section>
    </>
  )
}
