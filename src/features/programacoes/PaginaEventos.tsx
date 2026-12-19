import { TituloSecao } from '../../components/TituloSecao'
import { useTitulo } from '../../lib/titulo'
import { hojeISO } from '../../lib/datas'
import { CartaoProgramacao } from './PaginaProgramacoes'
import { useProgramacoes } from './programacoes'

/** Página pública: próximas programações públicas da federação e das UMPs (seis meses). */
export function PaginaEventos() {
  useTitulo('Eventos')
  const hoje = hojeISO()
  const [a, m] = [Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7))]
  const total = a * 12 + (m - 1) + 6
  const ate = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`
  const programacoes = useProgramacoes(hoje, ate, true)

  return (
    <section className="bg-fundo pt-28 pb-20 sm:pt-36">
      <div className="mx-auto max-w-4xl space-y-6 px-4">
        <TituloSecao como="h1">Eventos</TituloSecao>
        <p className="text-center">Próximas programações abertas da federação e das UMPs.</p>
        {programacoes.isPending && <p aria-live="polite">Carregando…</p>}
        {programacoes.isError && <p role="alert">Não foi possível carregar a agenda.</p>}
        {programacoes.data?.length === 0 && <p className="text-center">Nenhuma programação pública marcada por enquanto.</p>}
        <ul className="space-y-4" aria-label="Próximas programações">
          {programacoes.data?.map((p) => (
            <li key={p.id}>
              <CartaoProgramacao programacao={p} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
