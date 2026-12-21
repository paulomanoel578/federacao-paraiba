import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { botaoPrincipal, campo } from '../../components/estilos'
import { Icone } from '../../components/Icone'
import { hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { useSocios } from '../socios/socios'
import { enviarComprovante } from './comprovantes'
import {
  esquemaLancamento,
  mensagemErro,
  ROTULO_FORMA,
  type Categoria,
  type DadosLancamento,
  type LancamentoValidado,
} from './tesouraria'

export function FormLancamento({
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
    <form onSubmit={handleSubmit(salvar)} className="grid gap-4 sm:grid-cols-2" aria-label="Novo lançamento">
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-semibold">Tipo</legend>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {(['entrada', 'saida'] as const).map((t) => (
            <label
              key={t}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 px-3 py-2.5 font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primaria ${
                tipo === t
                  ? t === 'entrada'
                    ? 'border-marinho bg-marinho text-branco'
                    : 'border-destaque-escuro bg-destaque-escuro text-branco'
                  : 'border-texto/20 bg-branco text-texto hover:border-texto/40'
              }`}
            >
              <input type="radio" value={t} className="sr-only" {...register('tipo', { onChange: () => setValue('categoriaId', '') })} />
              <Icone nome={t} className="h-5 w-5" />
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
        <input id="l-arquivos" type="file" accept="application/pdf,image/jpeg,image/png" multiple onChange={(e) => setArquivos(e.target.files)} className="mt-1 w-full rounded-lg border border-dashed border-texto/30 bg-fundo p-3 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-marinho file:px-3 file:py-1.5 file:font-semibold file:text-branco" />
      </div>
      {erro && <p role="alert" className="text-sm text-destaque-escuro sm:col-span-2">{erro}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={isSubmitting} className={botaoPrincipal}>Registrar</button>
        <button type="button" onClick={aoCancelar} className="rounded-lg px-4 py-2 font-semibold text-marinho hover:bg-fundo">Cancelar</button>
      </div>
    </form>
  )
}
