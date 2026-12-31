import { TopoPagina } from '../../components/TopoPagina'
import { hojeISO } from '../../lib/datas'
import { useTitulo } from '../../lib/titulo'
import { AgendaPublica } from '../publico/AgendaPublica'
import { seisMesesDepois } from '../publico/site'
import { useProgramacoes } from './programacoes'

/** Página pública: próximas programações públicas da federação e das UMPs (seis meses). */
export function PaginaEventos() {
  useTitulo('Eventos')
  const hoje = hojeISO()
  const programacoes = useProgramacoes(hoje, seisMesesDepois(hoje), true)

  return (
    <>
      <TopoPagina titulo="Eventos">
        <p>Próximas programações abertas da federação e das UMPs.</p>
      </TopoPagina>
      <section className="min-h-96 bg-fundo pt-28 pb-20 sm:pt-36">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="sr-only">Agenda</h2>
          <AgendaPublica consulta={programacoes} itens={programacoes.data ?? []} />
        </div>
      </section>
    </>
  )
}
