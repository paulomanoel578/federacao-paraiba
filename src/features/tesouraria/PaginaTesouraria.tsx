import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { CabecalhoPagina } from '../../components/CabecalhoPagina'
import { Cartao } from '../../components/Cartao'
import { aviso, botao, botaoPrincipal, campo, nota } from '../../components/estilos'
import { Icone } from '../../components/Icone'
import { formatarData, formatarDataHora, hojeISO } from '../../lib/datas'
import { formatarCentavos, reaisParaCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'
import { useTitulo } from '../../lib/titulo'
import { baixarTexto } from '../socios/csv'
import { useEscopos, type Escopo } from './escopos'
import { FormLancamento } from './FormLancamento'
import { ItemLancamento } from './ItemLancamento'
import { montarPacote, planejarPacote } from './pacoteComprovantes'
import { baixarBytes, csvDeLancamentos, pdfLivroCaixa, type LinhaRelatorio } from './relatorios'
import {
  mensagemErro,
  MESES,
  resumoPorCategoria,
  totais,
  useCategorias,
  useExercicios,
  useLancamentos,
  type Exercicio,
  type Lancamento,
} from './tesouraria'

const seletor = 'mt-1 rounded-lg border border-texto/25 bg-branco px-3 py-2 text-sm'

export function PaginaTesouraria() {
  useTitulo('Tesouraria')
  const escopos = useEscopos()
  const [umpEscolhida, setUmpEscolhida] = useState<string | null>(null)
  const escopo = escopos?.find((e) => e.id === umpEscolhida) ?? escopos?.[0] ?? null
  const exercicios = useExercicios(escopo?.id ?? null)
  const [anoEscolhido, setAnoEscolhido] = useState<number | null>(null)
  const exercicio = exercicios.data?.find((e) => e.ano === anoEscolhido) ?? exercicios.data?.[0] ?? null

  if (!escopos) return <p aria-live="polite">Carregando…</p>
  if (!escopo) return <p role="alert">A tesouraria é vista pelo tesoureiro e pelo presidente da UMP.</p>

  const anoAtual = Number(hojeISO().slice(0, 4))
  const podeAbrirAtual = escopo.podeLancar && !!exercicios.data && !exercicios.data.some((e) => e.ano === anoAtual)

  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo="Tesouraria" icone="tesouraria" descricao={escopo.nome}>
        {escopos.length > 1 && (
          <div>
            <label htmlFor="ump" className="block text-sm font-semibold">UMP</label>
            <select
              id="ump"
              value={escopo.id}
              onChange={(e) => {
                setUmpEscolhida(e.target.value)
                setAnoEscolhido(null)
              }}
              className={seletor}
            >
              {escopos.map((e) => (
                <option key={e.id} value={e.id}>{e.nome}</option>
              ))}
            </select>
          </div>
        )}
        {exercicios.data && exercicios.data.length > 0 && (
          <div>
            <label htmlFor="ano" className="block text-sm font-semibold">Ano</label>
            <select id="ano" value={exercicio?.ano} onChange={(e) => setAnoEscolhido(Number(e.target.value))} className={seletor}>
              {exercicios.data.map((e) => (
                <option key={e.id} value={e.ano}>{e.ano}{e.fechado_em ? ' (fechado)' : ''}</option>
              ))}
            </select>
          </div>
        )}
      </CabecalhoPagina>

      {escopo.desativada && <p className={nota}>UMP desativada: tesouraria somente para leitura.</p>}
      {exercicios.isError && <p role="alert">Não foi possível carregar os exercícios.</p>}
      {exercicios.data?.length === 0 && !escopo.podeLancar && <p>Nenhum exercício aberto ainda.</p>}
      {podeAbrirAtual && <AbrirExercicio umpId={escopo.id} ano={anoAtual} aoAbrir={setAnoEscolhido} />}
      {exercicio && <Exercicio key={`${escopo.id}-${exercicio.ano}`} escopo={escopo} exercicio={exercicio} />}
    </div>
  )
}

function AbrirExercicio({ umpId, ano, aoAbrir }: { umpId: string; ano: number; aoAbrir: (ano: number) => void }) {
  const queryClient = useQueryClient()
  const [saldo, setSaldo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function abrir() {
    setErro(null)
    const centavos = saldo.trim() === '' ? null : reaisParaCentavos(saldo)
    if (saldo.trim() !== '' && centavos === null) return setErro('Saldo inválido (ex.: 150,00).')
    setEnviando(true)
    const { error } = await supabase.rpc('abrir_exercicio', {
      p_ump: umpId,
      p_ano: ano,
      ...(centavos === null ? {} : { p_saldo_inicial_centavos: centavos }),
    })
    setEnviando(false)
    if (error) return setErro(mensagemErro(error))
    await queryClient.invalidateQueries({ queryKey: ['exercicios', umpId] })
    aoAbrir(ano)
  }

  return (
    <Cartao>
      <h2 className="text-lg">Abrir o exercício de {ano}</h2>
      <p className="mt-1 text-sm">
        Deixe o saldo inicial em branco para usar o saldo final de {ano - 1} (o ano anterior precisa estar fechado).
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="saldo-inicial" className="block text-sm font-semibold">Saldo inicial (R$)</label>
          <input id="saldo-inicial" inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} className={campo} placeholder="0,00" />
        </div>
        <button type="button" onClick={abrir} disabled={enviando} className={botaoPrincipal}>Abrir {ano}</button>
      </div>
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
    </Cartao>
  )
}

function Exercicio({ escopo, exercicio }: { escopo: Escopo; exercicio: Exercicio }) {
  const queryClient = useQueryClient()
  const lancamentos = useLancamentos(escopo.id, exercicio.ano)
  const categorias = useCategorias(escopo.id)
  const [novo, setNovo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const aberto = !exercicio.fechado_em
  const podeLancar = escopo.podeLancar && aberto
  const atualizar = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['lancamentos', escopo.id, exercicio.ano] }),
      queryClient.invalidateQueries({ queryKey: ['exercicios', escopo.id] }),
    ])

  const lista = lancamentos.data ?? []
  const t = totais(exercicio.saldo_inicial_centavos, lista)
  const nomeCategoria = new Map((categorias.data ?? []).map((c) => [c.id, c.nome]))
  const estornados = new Set(lista.map((l) => l.estorno_de).filter(Boolean))
  const semComprovante = lista.filter((l) => l.comprovantes.length === 0 && !l.estorno_de).length

  const termo = busca.trim().toLowerCase()
  const filtrados = termo
    ? lista.filter((l) =>
        [l.codigo, l.descricao, nomeCategoria.get(l.categoria_id) ?? ''].some((x) => x.toLowerCase().includes(termo)),
      )
    : lista
  const porMes = agruparPorMes(filtrados)

  return (
    <>
      {!aberto && (
        <p className={`${nota} flex items-center gap-2`}>
          <Icone nome="cadeado" className="h-4 w-4 shrink-0" />
          Exercício de {exercicio.ano} fechado em {formatarData(exercicio.fechado_em!)}. Não aceita novos lançamentos.
        </p>
      )}
      {aberto && exercicio.reaberto_em && (
        <p className={aviso}>
          Reaberto pela federação em {formatarData(exercicio.reaberto_em)}: {exercicio.reaberto_motivo}
        </p>
      )}

      {/* Resumo: o saldo em destaque */}
      <section aria-labelledby="resumo" className="overflow-hidden rounded-cartao bg-marinho text-branco shadow-cartao">
        <div className="p-5 sm:p-6">
          <h2 id="resumo" className="text-sm font-semibold tracking-wider text-branco/80 uppercase font-sistema">
            Resumo de {exercicio.ano}
          </h2>
          <p className="mt-2 text-sm text-branco/80">Saldo atual</p>
          <p className="font-sistema text-3xl font-bold tabular-nums sm:text-4xl">{formatarCentavos(t.saldo)}</p>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-branco/15 border-t border-branco/15 bg-noite/25 font-sistema">
          <Valor rotulo="Saldo inicial" valor={t.saldoInicial} />
          <Valor rotulo="Entradas (+)" valor={t.entradas} />
          <Valor rotulo="Saídas (−)" valor={t.saidas} />
        </dl>
      </section>

      {podeLancar && !novo && (
        <button type="button" onClick={() => setNovo(true)} className={`${botaoPrincipal} w-full sm:w-auto`}>
          <Icone nome="mais_item" /> Novo lançamento
        </button>
      )}
      {erro && <p role="alert" className="text-sm text-destaque-escuro">{erro}</p>}

      {novo && categorias.data && (
        <Cartao className="ring-2 ring-marinho/20">
          <h2 className="mb-4 text-lg">Novo lançamento</h2>
          <FormLancamento
            umpId={escopo.id}
            ano={exercicio.ano}
            categorias={categorias.data}
            aoConcluir={async (msg) => {
              await atualizar()
              setNovo(false)
              setErro(msg ?? null)
            }}
            aoCancelar={() => setNovo(false)}
          />
        </Cartao>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="titulo-lancamentos" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="titulo-lancamentos" className="text-xl">Lançamentos</h2>
            {lista.length > 0 && (
              <div className="w-full sm:w-64">
                <label htmlFor="busca" className="sr-only">Buscar lançamento</label>
                <input
                  id="busca"
                  type="search"
                  placeholder="Buscar por código, descrição…"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full rounded-lg border border-texto/25 bg-branco px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>
          {semComprovante > 0 && (
            <p className={aviso}>
              {semComprovante === 1 ? '1 lançamento está' : `${semComprovante} lançamentos estão`} sem comprovante.
            </p>
          )}
          {lancamentos.isPending && <p aria-live="polite">Carregando…</p>}
          {lancamentos.isError && <p role="alert">Não foi possível carregar os lançamentos.</p>}
          {lancamentos.data?.length === 0 && (
            <Cartao className="text-center">
              <p className="font-semibold text-marinho">Nenhum lançamento em {exercicio.ano}.</p>
              {podeLancar && <p className="mt-1 text-sm">Use “Novo lançamento” para registrar a primeira entrada ou saída.</p>}
            </Cartao>
          )}
          {termo && filtrados.length === 0 && <p>Nenhum lançamento encontrado para “{busca}”.</p>}

          {porMes.map(({ mes, itens }) => {
            const tm = totais(0, itens)
            return (
              <div key={mes} className="rounded-cartao bg-branco shadow-cartao">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-texto/10 px-4 py-3 sm:px-5">
                  <h3 className="text-base capitalize">{MESES[mes - 1]}</h3>
                  <p className="font-sistema text-sm tabular-nums text-texto/80">
                    <span className="text-marinho">+ {formatarCentavos(tm.entradas)}</span>
                    <span className="mx-2">·</span>
                    <span className="text-destaque-escuro">− {formatarCentavos(tm.saidas)}</span>
                  </p>
                </div>
                <ul aria-label={`Lançamentos de ${MESES[mes - 1]}`} className="divide-y divide-texto/10 px-4 sm:px-5">
                  {itens.map((l) => (
                    <li key={l.id}>
                      <ItemLancamento
                        lanc={l}
                        categoria={nomeCategoria.get(l.categoria_id) ?? ''}
                        estornado={estornados.has(l.id)}
                        codigoOriginal={l.estorno_de ? lista.find((o) => o.id === l.estorno_de)?.codigo : undefined}
                        podeLancar={podeLancar}
                        podeAnexar={escopo.podeLancar}
                        aoMudar={atualizar}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-8">
          <Relatorios pronto={!!lancamentos.data && !!categorias.data} escopo={escopo} exercicio={exercicio} lista={lista} nomeCategoria={nomeCategoria} estornados={estornados} aoErro={setErro} />
          {categorias.data && lista.length > 0 && (
            <Cartao>
              <h2 className="text-lg">Por categoria</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {resumoPorCategoria(lista, categorias.data).map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span>
                      <span className={c.tipo === 'entrada' ? 'text-marinho' : 'text-destaque-escuro'} aria-hidden="true">
                        {c.tipo === 'entrada' ? '+ ' : '− '}
                      </span>
                      <span className="sr-only">{c.tipo === 'entrada' ? 'Entrada' : 'Saída'}: </span>
                      {c.nome}
                    </span>
                    <span className="font-sistema tabular-nums">{formatarCentavos(c.total)}</span>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
          {podeLancar && <FecharAno escopo={escopo} ano={exercicio.ano} aoFechar={atualizar} aoErro={setErro} />}
        </aside>
      </div>
    </>
  )
}

/** Meses do mais recente para o mais antigo; dentro do mês, o último lançamento primeiro. */
function agruparPorMes(lista: readonly Lancamento[]) {
  const grupos = new Map<number, Lancamento[]>()
  for (const l of [...lista].reverse()) {
    const mes = Number(l.data.slice(5, 7))
    grupos.set(mes, [...(grupos.get(mes) ?? []), l])
  }
  return [...grupos.entries()].sort((a, b) => b[0] - a[0]).map(([mes, itens]) => ({ mes, itens }))
}

function Valor({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="px-3 py-3 sm:px-5">
      <dt className="text-xs text-branco/80">{rotulo}</dt>
      <dd className="text-sm font-semibold tabular-nums sm:text-base">{formatarCentavos(valor)}</dd>
    </div>
  )
}

function Relatorios({
  pronto,
  escopo,
  exercicio,
  lista,
  nomeCategoria,
  estornados,
  aoErro,
}: {
  pronto: boolean
  escopo: Escopo
  exercicio: Exercicio
  lista: readonly Lancamento[]
  nomeCategoria: Map<string, string>
  estornados: Set<string | null>
  aoErro: (m: string | null) => void
}) {
  const [mesRelatorio, setMesRelatorio] = useState<number | 0>(0)
  const [progressoZip, setProgressoZip] = useState<string | null>(null)
  const linhasRelatorio: LinhaRelatorio[] = lista.map((l) => ({
    codigo: l.codigo,
    data: l.data,
    tipo: l.tipo,
    descricao: l.descricao,
    categoria: nomeCategoria.get(l.categoria_id) ?? '',
    forma_pagamento: l.forma_pagamento,
    valor_centavos: l.valor_centavos,
    estornado: estornados.has(l.id),
    estorno: !!l.estorno_de,
    comprovantes: l.comprovantes.length,
  }))
  const prefixo = `tesouraria-${escopo.nome.toLowerCase().replace(/\W+/g, '-')}-${exercicio.ano}`
  const sufixoMes = mesRelatorio ? `-${String(mesRelatorio).padStart(2, '0')}` : ''

  async function gerarPdf() {
    const bytes = await pdfLivroCaixa({
      ump: escopo.nome,
      ano: exercicio.ano,
      mes: mesRelatorio || null,
      saldoInicialAno: exercicio.saldo_inicial_centavos,
      linhas: linhasRelatorio,
      fechado: !!exercicio.fechado_em,
    })
    baixarBytes(`livro-caixa-${prefixo}${sufixoMes}.pdf`, bytes, 'application/pdf')
  }

  async function baixarZip() {
    aoErro(null)
    const plano = planejarPacote(lista, mesRelatorio || null)
    if (!plano.itens.length) return aoErro('Nenhum comprovante anexado no período escolhido.')
    try {
      const periodo = mesRelatorio ? `${MESES[mesRelatorio - 1]} de ${exercicio.ano}` : `ano de ${exercicio.ano}`
      const { bytes, falhas } = await montarPacote(
        plano,
        { ump: escopo.nome, periodo, geradoEm: formatarDataHora(new Date()) },
        (feitos, total) => setProgressoZip(`Baixando comprovantes: ${feitos} de ${total}…`),
      )
      baixarBytes(`comprovantes-${prefixo}${sufixoMes}.zip`, bytes, 'application/zip')
      if (falhas) aoErro(`${falhas} comprovante(s) não puderam ser baixados; a lista está no LEIA-ME do zip.`)
    } catch (e) {
      aoErro(`Não foi possível gerar o zip: ${(e as Error).message}`)
    } finally {
      setProgressoZip(null)
    }
  }

  const vazio = lista.length === 0
  return (
    <Cartao>
      <h2 className="text-lg">Relatórios</h2>
      <label htmlFor="mes-relatorio" className="mt-3 block text-sm font-semibold">Período</label>
      <select id="mes-relatorio" value={mesRelatorio} onChange={(e) => setMesRelatorio(Number(e.target.value))} className={`${seletor} w-full`}>
        <option value={0}>Ano inteiro</option>
        {MESES.map((m, i) => (
          <option key={m} value={i + 1}>{m}</option>
        ))}
      </select>
      <div className="mt-3 grid gap-2">
        <button type="button" onClick={gerarPdf} disabled={!pronto} className={`${botao} justify-start`}>
          <Icone nome="documentos" className="h-4 w-4" /> Livro caixa (PDF)
        </button>
        <button type="button" onClick={baixarZip} disabled={vazio || !!progressoZip} className={`${botao} justify-start`}>
          <Icone nome="baixar" className="h-4 w-4" /> Comprovantes (.zip)
        </button>
        <button
          type="button"
          disabled={vazio}
          onClick={() => baixarTexto(`${prefixo}.csv`, csvDeLancamentos(linhasRelatorio))}
          className={`${botao} justify-start`}
        >
          <Icone nome="percapita" className="h-4 w-4" /> Exportar CSV (ano)
        </button>
      </div>
      <p className="mt-2 text-xs text-texto/80">O zip traz os comprovantes renomeados e separados por mês.</p>
      {progressoZip && <p aria-live="polite" className="mt-2 text-sm font-semibold text-marinho">{progressoZip}</p>}
    </Cartao>
  )
}

function FecharAno({
  escopo,
  ano,
  aoFechar,
  aoErro,
}: {
  escopo: Escopo
  ano: number
  aoFechar: () => Promise<unknown>
  aoErro: (m: string | null) => void
}) {
  const [confirmar, setConfirmar] = useState(false)
  async function fechar() {
    aoErro(null)
    const { error } = await supabase.rpc('fechar_exercicio', { p_ump: escopo.id, p_ano: ano })
    setConfirmar(false)
    if (error) return aoErro(mensagemErro(error))
    await aoFechar()
  }
  return (
    <Cartao>
      <h2 className="text-lg">Encerramento</h2>
      <p className="mt-1 text-sm">Ao fechar {ano}, ninguém lança mais nada nele. Só a federação reabre.</p>
      {confirmar ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={fechar} className={`${botao} border-destaque-escuro text-destaque-escuro hover:bg-destaque-suave`}>
            Confirmar fechamento
          </button>
          <button type="button" onClick={() => setConfirmar(false)} className={botao}>Cancelar</button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmar(true)} className={`${botao} mt-3`}>
          <Icone nome="cadeado" className="h-4 w-4" /> Fechar o ano
        </button>
      )}
    </Cartao>
  )
}
