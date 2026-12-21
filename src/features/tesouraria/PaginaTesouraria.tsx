import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { formatarData, formatarDataHora, formatarDataISO, hojeISO } from '../../lib/datas'
import { formatarCentavos, reaisParaCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'
import { baixarTexto } from '../socios/csv'
import { useSocios } from '../socios/socios'
import { baixarComprovante, enviarComprovante } from './comprovantes'
import { useEscopos, type Escopo } from './escopos'
import { montarPacote, planejarPacote } from './pacoteComprovantes'
import { baixarBytes, csvDeLancamentos, pdfLivroCaixa, type LinhaRelatorio } from './relatorios'
import {
  esquemaLancamento,
  mensagemErro,
  MESES,
  resumoPorCategoria,
  ROTULO_FORMA,
  totais,
  useCategorias,
  useExercicios,
  useLancamentos,
  type Categoria,
  type DadosLancamento,
  type Exercicio,
  type Lancamento,
  type LancamentoValidado,
} from './tesouraria'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'
const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo disabled:opacity-50'
const botaoPrincipal = 'rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50'

export function PaginaTesouraria() {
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl">Tesouraria</h1>
        <div className="flex flex-wrap gap-3">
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
                className={campo}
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
              <select id="ano" value={exercicio?.ano} onChange={(e) => setAnoEscolhido(Number(e.target.value))} className={campo}>
                {exercicios.data.map((e) => (
                  <option key={e.id} value={e.ano}>{e.ano}{e.fechado_em ? ' (fechado)' : ''}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {escopo.desativada && (
        <p className="rounded-md bg-texto/10 px-3 py-2 text-sm">UMP desativada: tesouraria somente para leitura.</p>
      )}
      {exercicios.isError && <p role="alert">Não foi possível carregar os exercícios.</p>}
      {exercicios.data?.length === 0 && !escopo.podeLancar && <p>Nenhum exercício aberto ainda.</p>}
      {podeAbrirAtual && <AbrirExercicio umpId={escopo.id} ano={anoAtual} aoAbrir={setAnoEscolhido} />}
      {exercicio && <Exercicio escopo={escopo} exercicio={exercicio} />}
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
  const [mesRelatorio, setMesRelatorio] = useState<number | 0>(0)
  const [confirmarFechamento, setConfirmarFechamento] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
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

  async function gerarPdf() {
    const bytes = await pdfLivroCaixa({
      ump: escopo.nome,
      ano: exercicio.ano,
      mes: mesRelatorio || null,
      saldoInicialAno: exercicio.saldo_inicial_centavos,
      linhas: linhasRelatorio,
      fechado: !aberto,
    })
    baixarBytes(`livro-caixa-${prefixo}${mesRelatorio ? `-${String(mesRelatorio).padStart(2, '0')}` : ''}.pdf`, bytes, 'application/pdf')
  }

  const [progressoZip, setProgressoZip] = useState<string | null>(null)
  async function baixarZip() {
    setErro(null)
    const plano = planejarPacote(lista, mesRelatorio || null)
    if (!plano.itens.length) return setErro('Nenhum comprovante anexado no período escolhido.')
    try {
      const periodo = mesRelatorio ? `${MESES[mesRelatorio - 1]} de ${exercicio.ano}` : `ano de ${exercicio.ano}`
      const { bytes, falhas } = await montarPacote(
        plano,
        { ump: escopo.nome, periodo, geradoEm: formatarDataHora(new Date()) },
        (feitos, total) => setProgressoZip(`Baixando comprovantes: ${feitos} de ${total}…`),
      )
      baixarBytes(`comprovantes-${prefixo}${mesRelatorio ? `-${String(mesRelatorio).padStart(2, '0')}` : ''}.zip`, bytes, 'application/zip')
      if (falhas) setErro(`${falhas} comprovante(s) não puderam ser baixados; a lista está no LEIA-ME do zip.`)
    } catch (e) {
      setErro(`Não foi possível gerar o zip: ${(e as Error).message}`)
    } finally {
      setProgressoZip(null)
    }
  }

  async function fechar() {
    setErro(null)
    const { error } = await supabase.rpc('fechar_exercicio', { p_ump: escopo.id, p_ano: exercicio.ano })
    setConfirmarFechamento(false)
    if (error) return setErro(mensagemErro(error))
    await atualizar()
  }

  return (
    <>
      {!aberto && (
        <p className="rounded-md bg-texto/10 px-3 py-2 text-sm">
          Exercício de {exercicio.ano} fechado em {formatarData(exercicio.fechado_em!)}. Não aceita novos lançamentos.
        </p>
      )}
      {aberto && exercicio.reaberto_em && (
        <p className="rounded-md bg-destaque-suave px-3 py-2 text-sm">
          Reaberto pela federação em {formatarData(exercicio.reaberto_em)}: {exercicio.reaberto_motivo}
        </p>
      )}

      <Cartao>
        <h2 className="text-lg">Resumo de {exercicio.ano}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Valor rotulo="Saldo inicial" valor={t.saldoInicial} />
          <Valor rotulo="Entradas (+)" valor={t.entradas} />
          <Valor rotulo="Saídas (−)" valor={t.saidas} />
          <Valor rotulo="Saldo atual" valor={t.saldo} destaque />
        </dl>
        {categorias.data && lista.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold">Por categoria</summary>
            <ul className="mt-2 space-y-1 text-sm">
              {resumoPorCategoria(lista, categorias.data).map((c) => (
                <li key={c.id} className="flex justify-between gap-3">
                  <span>{c.tipo === 'entrada' ? 'Entrada' : 'Saída'} · {c.nome}</span>
                  <span className="tabular-nums">{formatarCentavos(c.total)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Cartao>

      <div className="flex flex-wrap items-end gap-2">
        {podeLancar && (
          <button type="button" onClick={() => setNovo(!novo)} className={botaoPrincipal}>Novo lançamento</button>
        )}
        <div>
          <label htmlFor="mes-relatorio" className="block text-sm font-semibold">Período do relatório</label>
          <select id="mes-relatorio" value={mesRelatorio} onChange={(e) => setMesRelatorio(Number(e.target.value))} className="mt-1 rounded-md border border-texto/30 px-3 py-1.5 text-sm">
            <option value={0}>Ano inteiro</option>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </div>
        <button type="button" onClick={gerarPdf} disabled={!lancamentos.data || !categorias.data} className={botao}>Livro caixa (PDF)</button>
        <button type="button" onClick={baixarZip} disabled={!lista.length || !!progressoZip} className={botao}>
          Comprovantes (.zip)
        </button>
        <button
          type="button"
          disabled={!lista.length}
          onClick={() => baixarTexto(`${prefixo}.csv`, csvDeLancamentos(linhasRelatorio))}
          className={botao}
        >
          Exportar CSV
        </button>
        {podeLancar &&
          (confirmarFechamento ? (
            <span className="ml-auto flex flex-wrap items-center gap-2 text-sm">
              Fechar {exercicio.ano}? Só a federação reabre.
              <button type="button" onClick={fechar} className="rounded-md px-3 py-1.5 font-semibold text-destaque-escuro hover:bg-destaque-suave">Confirmar fechamento</button>
              <button type="button" onClick={() => setConfirmarFechamento(false)} className={botao}>Cancelar</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmarFechamento(true)} className={`${botao} ml-auto`}>Fechar o ano</button>
          ))}
      </div>
      {progressoZip && <p aria-live="polite" className="text-sm">{progressoZip}</p>}
      {erro && <p role="alert" className="text-sm text-destaque-escuro">{erro}</p>}

      {novo && categorias.data && (
        <Cartao>
          <h2 className="text-lg">Novo lançamento</h2>
          <FormLancamento
            umpId={escopo.id}
            ano={exercicio.ano}
            categorias={categorias.data}
            aoConcluir={async (aviso) => {
              await atualizar()
              setNovo(false)
              setErro(aviso ?? null)
            }}
            aoCancelar={() => setNovo(false)}
          />
        </Cartao>
      )}

      {lancamentos.isPending && <p aria-live="polite">Carregando…</p>}
      {lancamentos.isError && <p role="alert">Não foi possível carregar os lançamentos.</p>}
      {lancamentos.data?.length === 0 && <p>Nenhum lançamento em {exercicio.ano}.</p>}
      <ul className="space-y-3" aria-label="Lançamentos">
        {[...lista].reverse().map((l) => (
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
    </>
  )
}

function Valor({ rotulo, valor, destaque = false }: { rotulo: string; valor: number; destaque?: boolean }) {
  return (
    <div>
      <dt className="text-sm">{rotulo}</dt>
      <dd className={`tabular-nums ${destaque ? 'text-xl font-bold' : 'text-lg font-semibold'}`}>{formatarCentavos(valor)}</dd>
    </div>
  )
}

function ItemLancamento({
  lanc: l,
  categoria,
  estornado,
  codigoOriginal,
  podeLancar,
  podeAnexar,
  aoMudar,
}: {
  lanc: Lancamento
  categoria: string
  estornado: boolean
  codigoOriginal?: string
  podeLancar: boolean
  podeAnexar: boolean
  aoMudar: () => Promise<unknown>
}) {
  const [estornando, setEstornando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const comprovantes = [...l.comprovantes].sort((a, b) => a.ordem - b.ordem)
  const entrada = l.tipo === 'entrada'

  async function estornar() {
    setErro(null)
    setOcupado(true)
    const { error } = await supabase.rpc('estornar_lancamento', { p_lancamento_id: l.id, p_motivo: motivo })
    setOcupado(false)
    if (error) return setErro(mensagemErro(error))
    setEstornando(false)
    await aoMudar()
  }

  async function anexar(arquivos: FileList | null) {
    if (!arquivos?.length) return
    setErro(null)
    setOcupado(true)
    try {
      let ordem = comprovantes.length
      for (const a of Array.from(arquivos)) await enviarComprovante(l, ++ordem, a)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
      await aoMudar()
    }
  }

  return (
    <Cartao className={estornado ? 'opacity-75' : ''}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            <span className="mr-2 rounded bg-texto/10 px-1.5 py-0.5 font-mono text-sm">{l.codigo}</span>
            {l.descricao}
          </p>
          <p className="text-sm">
            {formatarDataISO(l.data)} · {categoria} · {ROTULO_FORMA[l.forma_pagamento]}
            {codigoOriginal && ` · estorno do ${codigoOriginal}`}
            {estornado && ' · estornado'}
          </p>
        </div>
        <p className={`tabular-nums text-lg font-semibold ${entrada ? 'text-marinho' : 'text-destaque-escuro'}`}>
          <span className="sr-only">{entrada ? 'Entrada' : 'Saída'} de </span>
          <span aria-hidden="true">{entrada ? '+ ' : '− '}</span>
          {formatarCentavos(l.valor_centavos)}
          <span className="ml-1 text-xs font-normal" aria-hidden="true">{entrada ? 'entrada' : 'saída'}</span>
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        {comprovantes.length === 0 && l.estorno_de ? null : comprovantes.length === 0 ? (
          <span className="rounded bg-destaque-suave px-2 py-0.5 font-semibold text-destaque-escuro">Sem comprovante</span>
        ) : (
          comprovantes.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => baixarComprovante(c, l.codigo, c.ordem).catch((e: Error) => setErro(e.message))}
              className={botao}
            >
              Baixar {c.path.split('/').pop()}
            </button>
          ))
        )}
        {podeAnexar && (
          <label className={`${botao} cursor-pointer`}>
            Anexar comprovante
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              multiple
              disabled={ocupado}
              className="sr-only"
              onChange={(e) => {
                void anexar(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        )}
        {podeLancar && !estornado && !l.estorno_de && !estornando && (
          <button type="button" onClick={() => setEstornando(true)} className={`${botao} ml-auto`}>Estornar</button>
        )}
      </div>

      {estornando && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="grow">
            <label htmlFor={`motivo-${l.id}`} className="block text-sm font-semibold">Motivo do estorno</label>
            <input id={`motivo-${l.id}`} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo} />
          </div>
          <button type="button" onClick={estornar} disabled={ocupado || motivo.trim().length < 3} className={botaoPrincipal}>Confirmar estorno</button>
          <button type="button" onClick={() => setEstornando(false)} className={botao}>Cancelar</button>
        </div>
      )}
      {ocupado && <p aria-live="polite" className="mt-2 text-sm">Enviando…</p>}
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
    </Cartao>
  )
}

function FormLancamento({
  umpId,
  ano,
  categorias,
  aoConcluir,
  aoCancelar,
}: {
  umpId: string
  ano: number
  categorias: Categoria[]
  aoConcluir: (aviso?: string) => Promise<void>
  aoCancelar: () => void
}) {
  const socios = useSocios(umpId)
  const [erro, setErro] = useState<string | null>(null)
  const [arquivos, setArquivos] = useState<FileList | null>(null)
  const hoje = hojeISO()
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DadosLancamento, unknown, LancamentoValidado>({
    resolver: zodResolver(esquemaLancamento),
    defaultValues: {
      tipo: 'entrada',
      data: hoje.startsWith(String(ano)) ? hoje : `${ano}-12-31`,
      categoriaId: '',
      descricao: '',
      valor: '',
      formaPagamento: 'pix',
      socioId: '',
    },
  })
  const tipo = useWatch({ control, name: 'tipo' })
  const opcoes = categorias.filter((c) => c.tipo === tipo && c.ativa)

  async function salvar(d: LancamentoValidado) {
    setErro(null)
    if (!d.data.startsWith(String(ano))) return setErro(`A data precisa ser de ${ano}.`)
    const { data: lanc, error } = await supabase.rpc('registrar_lancamento', {
      p_ump: umpId,
      p_data: d.data,
      p_tipo: d.tipo,
      p_categoria_id: d.categoriaId,
      p_descricao: d.descricao,
      p_valor_centavos: d.valorCentavos,
      p_forma_pagamento: d.formaPagamento,
      ...(d.socioId ? { p_socio_id: d.socioId } : {}),
    })
    if (error) return setErro(mensagemErro(error))
    // O lançamento já está gravado. Se o anexo falhar, fica "sem comprovante" e pode ser anexado depois.
    try {
      let ordem = 0
      for (const a of Array.from(arquivos ?? [])) await enviarComprovante(lanc, ++ordem, a)
    } catch (e) {
      return aoConcluir(
        `Lançamento ${lanc.codigo} registrado, mas o comprovante não foi enviado (${(e as Error).message}). Use "Anexar comprovante" nele.`,
      )
    }
    await aoConcluir()
  }

  const erroCampo = (m?: string) => m && <p className="mt-1 text-sm text-destaque-escuro">{m}</p>
  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-4 sm:grid-cols-2" aria-label="Novo lançamento">
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-semibold">Tipo</legend>
        <div className="mt-1 flex gap-4">
          {(['entrada', 'saida'] as const).map((t) => (
            <label key={t} className="flex items-center gap-2">
              <input type="radio" value={t} {...register('tipo', { onChange: () => setValue('categoriaId', '') })} />
              {t === 'entrada' ? 'Entrada (+)' : 'Saída (−)'}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="l-data" className="block text-sm font-semibold">Data</label>
        <input id="l-data" type="date" min={`${ano}-01-01`} max={hoje} {...register('data')} className={campo} />
        {erroCampo(errors.data?.message)}
      </div>
      <div>
        <label htmlFor="l-valor" className="block text-sm font-semibold">Valor (R$)</label>
        <input id="l-valor" inputMode="decimal" placeholder="0,00" {...register('valor')} className={campo} />
        {erroCampo(errors.valor?.message)}
      </div>
      <div>
        <label htmlFor="l-categoria" className="block text-sm font-semibold">Categoria</label>
        <select id="l-categoria" {...register('categoriaId')} className={campo}>
          <option value="">Escolha…</option>
          {opcoes.map((c) => (
            <option key={c.id} value={c.id}>{c.nome}</option>
          ))}
        </select>
        {erroCampo(errors.categoriaId?.message)}
      </div>
      <div>
        <label htmlFor="l-forma" className="block text-sm font-semibold">Forma de pagamento</label>
        <select id="l-forma" {...register('formaPagamento')} className={campo}>
          {Object.entries(ROTULO_FORMA).map(([v, r]) => (
            <option key={v} value={v}>{r}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="l-descricao" className="block text-sm font-semibold">Descrição</label>
        <input id="l-descricao" {...register('descricao')} className={campo} autoComplete="off" />
        {erroCampo(errors.descricao?.message)}
      </div>
      <div>
        <label htmlFor="l-socio" className="block text-sm font-semibold">Sócio (opcional)</label>
        <select id="l-socio" {...register('socioId')} className={campo}>
          <option value="">Nenhum</option>
          {(socios.data ?? [])
            .filter((s) => s.situacao === 'arrolado')
            .map((s) => (
              <option key={s.id} value={s.id}>{s.nome}</option>
            ))}
        </select>
      </div>
      <div>
        <label htmlFor="l-arquivos" className="block text-sm font-semibold">Comprovantes (PDF, JPG ou PNG, até 5 MB)</label>
        <input id="l-arquivos" type="file" accept="application/pdf,image/jpeg,image/png" multiple onChange={(e) => setArquivos(e.target.files)} className="mt-1 w-full text-sm" />
      </div>
      {erro && <p role="alert" className="text-sm text-destaque-escuro sm:col-span-2">{erro}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={isSubmitting} className={botaoPrincipal}>Registrar</button>
        <button type="button" onClick={aoCancelar} className="rounded-md px-4 py-2 font-semibold text-marinho hover:bg-fundo">Cancelar</button>
      </div>
    </form>
  )
}
