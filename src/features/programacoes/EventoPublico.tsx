import { descreverHorario, partes, useImagemProgramacao, type Programacao } from './programacoes'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Programação no site: selo vermelho com a data (dia sobre mês), o que é, quando e onde. */
export function EventoPublico({ programacao: p }: { programacao: Programacao }) {
  const imagem = useImagemProgramacao(p.imagem_path)
  const { data } = partes(p.inicio)
  return (
    <article className="flex flex-col overflow-hidden rounded-cartao bg-branco shadow-cartao sm:flex-row">
      {p.imagem_path && imagem.data && (
        <img src={imagem.data} alt="" width={448} height={252} loading="lazy" className="aspect-video w-full object-cover sm:aspect-auto sm:w-64" />
      )}
      <div className="flex min-w-0 flex-1 gap-4 p-5 sm:gap-6 sm:p-6">
        <div
          aria-hidden="true"
          className={`flex h-18 w-16 shrink-0 flex-col items-center justify-center rounded-lg font-sistema text-branco ${p.cancelada ? 'bg-texto' : 'bg-destaque'}`}
        >
          <span className="text-2xl leading-none font-bold tabular-nums">{data.slice(8, 10)}</span>
          <span className="mt-1 text-sm leading-none">{MESES[Number(data.slice(5, 7)) - 1]}</span>
        </div>
        <div className="min-w-0">
          <h3 className={`text-xl ${p.cancelada ? 'line-through' : ''}`}>{p.titulo}</h3>
          {p.cancelada && <p className="font-semibold text-destaque-escuro">Cancelada</p>}
          <p className="mt-1 font-semibold">{descreverHorario(p.inicio, p.fim)}</p>
          {p.local && <p>{p.local}</p>}
          <p className="text-sm text-texto/80">{p.umps?.nome ?? 'Federação'}</p>
          {p.descricao && <p className="mt-3 max-w-prose whitespace-pre-line">{p.descricao}</p>}
        </div>
      </div>
    </article>
  )
}
