import { Cartao } from '../../components/Cartao'
import { formatarCentavos } from '../../lib/moeda'
import { ROTULO_STATUS, rotuloCompetencia, situacaoSocio, useMinhasCobrancas } from './contribuicoes'
import { SeloSituacao } from './PaginaContribuicoes'

/** Para o sócio: a própria situação de contribuição (só aparece se o cadastro estiver ligado à conta). */
export function MinhaSituacao({ perfilId }: { perfilId: string }) {
  const minhas = useMinhasCobrancas(perfilId)
  if (minhas.isPending) return null
  if (minhas.isError) return <p role="alert">Não foi possível carregar a sua contribuição.</p>

  return (
    <Cartao>
      <h2 className="text-lg">Minha contribuição</h2>
      {minhas.data.socios.length === 0 && (
        <p className="mt-2 text-sm">Seu cadastro de sócio ainda não foi ligado à sua conta. Fale com o secretário da sua UMP.</p>
      )}
      {minhas.data.socios.map((s) => {
        const cobrancas = minhas.data.cobrancas.filter((c) => c.socio_id === s.id)
        return (
          <div key={s.id} className="mt-3">
            <p>
              Situação: <SeloSituacao situacao={situacaoSocio(cobrancas)} />
            </p>
            {cobrancas.length > 0 && (
              <ul className="mt-2 divide-y divide-texto/10 text-sm" aria-label="Minhas cobranças">
                {cobrancas.slice(0, 12).map((c) => (
                  <li key={c.id} className="flex justify-between gap-3 py-1.5">
                    <span>{rotuloCompetencia(c.competencia, c.modalidade)}</span>
                    <span className="tabular-nums">
                      {formatarCentavos(c.valor_centavos)} · {ROTULO_STATUS[c.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </Cartao>
  )
}
