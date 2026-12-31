import { Link, useParams } from 'react-router'

import { NaoEncontrado } from '../../app/NaoEncontrado'
import { Esqueleto } from '../../components/Esqueleto'
import { TituloSecao } from '../../components/TituloSecao'
import { TopoPagina } from '../../components/TopoPagina'
import { urlPublica } from '../../lib/armazenamento'
import { hojeISO } from '../../lib/datas'
import { useTitulo } from '../../lib/titulo'
import { CartaoMembro } from '../diretoria/CartaoMembro'
import { useDiretoriaPublica } from '../diretoria/diretoria'
import { useProgramacoes } from '../programacoes/programacoes'
import { useUmps } from '../umps/umps'
import { AgendaPublica } from './AgendaPublica'
import { seisMesesDepois } from './site'

/** Página pública de uma UMP: dados, diretoria (só quem consentiu) e próximas programações públicas. */
export function PaginaUmp() {
  const { id = '' } = useParams()
  const umps = useUmps()
  const ump = umps.data?.find((u) => u.id === id)
  useTitulo(ump?.nome ?? 'UMP')
  const diretoria = useDiretoriaPublica(id)
  const hoje = hojeISO()
  const programacoes = useProgramacoes(hoje, seisMesesDepois(hoje), true)
  const daUmp = programacoes.data?.filter((p) => p.ump_id === id && !p.cancelada) ?? []

  if (umps.isPending) {
    return (
      <div className="min-h-dvh bg-noite">
        <span className="sr-only" aria-live="polite">Carregando…</span>
      </div>
    )
  }
  if (!ump) return <NaoEncontrado />

  return (
    <>
      <TopoPagina
        titulo={ump.nome}
        antes={
          ump.logo_path && (
            <img
              src={urlPublica(ump.logo_path)!}
              alt=""
              width={96}
              height={96}
              className="mx-auto mb-6 h-24 w-24 rounded-cartao bg-branco object-contain p-1.5"
            />
          )
        }
      >
        {ump.igreja && ump.igreja !== ump.cidade && <p>{ump.igreja}</p>}
        <p>{ump.cidade}</p>
        {ump.status === 'desativada' && (
          <p className="mt-3">
            <span className="rounded bg-branco/15 px-3 py-1 font-sistema text-sm font-semibold">Desativada</span>
          </p>
        )}
        <p className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2">
          {ump.redes_sociais.instagram && (
            <a
              href={`https://instagram.com/${ump.redes_sociais.instagram}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-branco"
            >
              @{ump.redes_sociais.instagram}
            </a>
          )}
          <Link to="/umps" viewTransition className="font-semibold text-branco">Voltar ao mapa</Link>
        </p>
      </TopoPagina>

      <section className="bg-fundo pt-28 pb-20 sm:pt-36">
        <div className="mx-auto max-w-6xl px-4">
          <TituloSecao>Diretoria</TituloSecao>
          {diretoria.isPending && <Esqueleto itens={4} item="h-60" className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4" />}
          {diretoria.data?.length === 0 && <p className="mt-8 text-center">Diretoria em atualização.</p>}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {diretoria.data?.map((m) => <CartaoMembro key={m.id} {...m} />)}
          </div>
        </div>
      </section>

      <section className="bg-branco py-20">
        <div className="mx-auto max-w-4xl px-4">
          <TituloSecao>Próximas programações</TituloSecao>
          <div className="mt-10">
            <AgendaPublica consulta={programacoes} itens={daUmp} rotulo={`Programações da ${ump.nome}`} />
          </div>
        </div>
      </section>
    </>
  )
}
