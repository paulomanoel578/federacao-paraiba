import { Link, useParams } from 'react-router'

import { NaoEncontrado } from '../../app/NaoEncontrado'
import { TituloSecao } from '../../components/TituloSecao'
import { urlPublica } from '../../lib/armazenamento'
import { hojeISO } from '../../lib/datas'
import { useTitulo } from '../../lib/titulo'
import { CartaoMembro } from '../diretoria/CartaoMembro'
import { useDiretoriaPublica } from '../diretoria/diretoria'
import { CartaoProgramacao } from '../programacoes/PaginaProgramacoes'
import { useProgramacoes } from '../programacoes/programacoes'
import { useUmps } from '../umps/umps'

function seisMesesDepois(hoje: string) {
  const total = Number(hoje.slice(0, 4)) * 12 + Number(hoje.slice(5, 7)) - 1 + 6
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`
}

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

  if (umps.isPending) return <p className="pt-36 text-center" aria-live="polite">Carregando…</p>
  if (!ump) return <NaoEncontrado />

  return (
    <>
      <section className="bg-fundo pt-28 pb-16 sm:pt-36">
        <div className="mx-auto max-w-3xl px-4 text-center">
          {ump.logo_path && (
            <img src={urlPublica(ump.logo_path)!} alt="" className="mx-auto mb-4 h-24 w-24 rounded-cartao object-contain" />
          )}
          <TituloSecao como="h1">{ump.nome}</TituloSecao>
          <p className="mt-4">
            {ump.igreja ? `${ump.igreja} · ` : ''}
            {ump.cidade}
          </p>
          {ump.status === 'desativada' && (
            <p className="mt-2">
              <span className="rounded bg-texto/10 px-2 py-0.5 font-sistema text-xs font-semibold uppercase">Desativada</span>
            </p>
          )}
          {ump.redes_sociais.instagram && (
            <p className="mt-2">
              <a href={`https://instagram.com/${ump.redes_sociais.instagram}`} target="_blank" rel="noopener noreferrer">
                @{ump.redes_sociais.instagram}
              </a>
            </p>
          )}
          <p className="mt-4">
            <Link to="/umps">Voltar ao mapa</Link>
          </p>
        </div>
      </section>

      <section className="bg-branco py-16">
        <div className="mx-auto max-w-6xl px-4">
          <TituloSecao>Diretoria</TituloSecao>
          {diretoria.isPending && <p className="mt-8 text-center" aria-live="polite">Carregando…</p>}
          {diretoria.data?.length === 0 && <p className="mt-8 text-center">Diretoria em atualização.</p>}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {diretoria.data?.map((m) => <CartaoMembro key={m.id} {...m} />)}
          </div>
        </div>
      </section>

      <section className="bg-fundo py-16">
        <div className="mx-auto max-w-4xl px-4">
          <TituloSecao>Próximas programações</TituloSecao>
          {programacoes.data && daUmp.length === 0 && (
            <p className="mt-8 text-center">Nenhuma programação pública marcada por enquanto.</p>
          )}
          <ul className="mt-10 space-y-4" aria-label={`Programações da ${ump.nome}`}>
            {daUmp.map((p) => (
              <li key={p.id}>
                <CartaoProgramacao programacao={p} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
