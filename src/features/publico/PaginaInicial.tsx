import { Link } from 'react-router'

import { Cartao } from '../../components/Cartao'
import { TituloSecao } from '../../components/TituloSecao'

// Conteúdo provisório da Fase 0: estrutura e estilo. Textos e dados reais entram na Fase 9.
export function PaginaInicial() {
  return (
    <>
      <section className="relative overflow-hidden bg-noite pt-28 pb-24 text-branco sm:pt-36 sm:pb-32">
        <div className="mx-auto max-w-6xl px-4">
          <p className="font-sistema text-sm font-semibold tracking-widest text-branco/70 uppercase">
            União de Mocidade Presbiteriana
          </p>
          <h1 className="mt-3 max-w-2xl text-4xl leading-tight text-branco sm:text-5xl">
            Federação Paraíba de Mocidades
          </h1>
          <p className="mt-4 max-w-xl text-lg text-branco/80">
            As UMPs de João Pessoa, Santa Rita, Mamanguape, Cruz do Espírito Santo e Cabedelo em um só lugar.
          </p>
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
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-12 origin-bottom-left -skew-y-2 translate-y-6 bg-fundo"
        />
      </section>

      <section className="bg-fundo py-16">
        <div className="mx-auto max-w-6xl px-4">
          <TituloSecao>Nossas UMPs</TituloSecao>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {['Mapa das UMPs', 'Diretoria', 'Downloads'].map((t) => (
              <Cartao key={t}>
                <h3 className="text-xl">{t}</h3>
                <p className="mt-2">Em construção.</p>
              </Cartao>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-destaque py-14 text-branco">
        <div className="mx-auto max-w-6xl px-4 text-center">
          <TituloSecao claro>Programações</TituloSecao>
          <p className="mt-4 text-branco/90">A agenda da federação e das UMPs aparecerá aqui.</p>
        </div>
      </section>
    </>
  )
}
