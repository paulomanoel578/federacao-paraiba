import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import {
  baixarArquivo,
  formatarTamanho,
  lerTipo,
  MIME,
  nomeArquivo,
  ROTULO_EXTENSAO,
  useLinksAssinados,
  type Extensao,
} from '../../lib/arquivos'
import { formatarDataISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { usePerfil } from '../auth/usePerfil'
import { mensagemErro } from '../tesouraria/tesouraria'
import {
  esquemaDocumento,
  porCategoria,
  separarGtsi,
  useDocumentos,
  type DadosDocumento,
  type Documento,
  type DocumentoValidado,
} from './documentos'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'
const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo disabled:opacity-50'
const botaoPrincipal = 'rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50'
const ACEITOS: readonly Extensao[] = ['pdf', 'pptx', 'docx', 'xlsx']
const LIMITE = 20 * 1024 * 1024

/** Área interna: GTSI (versão vigente e anteriores) e biblioteca. Só o admin publica. */
export function PaginaDocumentos() {
  const { data: eu } = usePerfil()
  const documentos = useDocumentos()
  const [aba, setAba] = useState<'gtsi' | 'biblioteca'>('gtsi')
  const [novo, setNovo] = useState(false)
  const ehAdmin = eu?.ehAdmin ?? false
  const { atual, anteriores, demais } = separarGtsi(documentos.data ?? [])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl">Documentos</h1>
        {ehAdmin && !novo && (
          <button type="button" onClick={() => setNovo(true)} className={botaoPrincipal}>Novo documento</button>
        )}
      </div>

      {novo && (
        <Cartao>
          <h2 className="text-lg">Novo documento</h2>
          <FormDocumento comoGtsi={aba === 'gtsi'} aoConcluir={() => setNovo(false)} />
        </Cartao>
      )}

      <div className="flex gap-1" role="tablist" aria-label="Seções">
        {(['gtsi', 'biblioteca'] as const).map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            aria-selected={aba === a}
            onClick={() => setAba(a)}
            className={`${botao} ${aba === a ? 'bg-marinho text-branco hover:bg-marinho' : ''}`}
          >
            {a === 'gtsi' ? 'GTSI' : 'Biblioteca'}
          </button>
        ))}
      </div>

      {documentos.isPending && <p aria-live="polite">Carregando…</p>}
      {documentos.isError && <p role="alert">Não foi possível carregar os documentos.</p>}

      {documentos.data && aba === 'gtsi' && (
        <div role="tabpanel" aria-label="GTSI" className="space-y-4">
          <p className="text-sm">O arquivo exibido é o oficial, enviado pela federação, com a data da versão.</p>
          {atual ? (
            <Cartao>
              <ItemDocumento documento={atual} destaque podeApagar={ehAdmin} />
            </Cartao>
          ) : (
            <p>A versão atual do GTSI ainda não foi publicada.</p>
          )}
          {anteriores.length > 0 && (
            <Cartao>
              <h2 className="text-lg">Versões anteriores</h2>
              <ul className="mt-2 divide-y divide-texto/10" aria-label="Versões anteriores do GTSI">
                {anteriores.map((d) => (
                  <li key={d.id} className="py-3">
                    <ItemDocumento documento={d} podeApagar={ehAdmin} />
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
        </div>
      )}

      {documentos.data && aba === 'biblioteca' && (
        <div role="tabpanel" aria-label="Biblioteca">
          <ListaPorCategoria documentos={demais} podeApagar={ehAdmin} />
        </div>
      )}
    </div>
  )
}

export function ListaPorCategoria({ documentos, podeApagar = false }: { documentos: Documento[]; podeApagar?: boolean }) {
  const grupos = porCategoria(documentos)
  if (grupos.length === 0) return <p>Nenhum documento publicado por enquanto.</p>
  return (
    <div className="space-y-4">
      {grupos.map((g) => (
        <Cartao key={g.categoria}>
          <h2 className="text-lg">{g.categoria}</h2>
          <ul className="mt-2 divide-y divide-texto/10" aria-label={g.categoria}>
            {g.itens.map((d) => (
              <li key={d.id} className="py-3">
                <ItemDocumento documento={d} podeApagar={podeApagar} />
              </li>
            ))}
          </ul>
        </Cartao>
      ))}
    </div>
  )
}

function extensaoDe(path: string) {
  return path.split('.').pop() as Extensao
}

export function ItemDocumento({
  documento: d,
  destaque = false,
  podeApagar = false,
}: {
  documento: Documento
  destaque?: boolean
  podeApagar?: boolean
}) {
  const cliente = useQueryClient()
  const links = useLinksAssinados('documentos', d.path ? [d.path] : [])
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const abrir = d.tipo === 'link' ? d.url : d.path ? links.data?.get(d.path) : undefined

  async function apagar() {
    setErro(null)
    setOcupado(true)
    const { error } = await supabase.from('documentos').delete().eq('id', d.id)
    if (!error && d.path) await supabase.storage.from('documentos').remove([d.path])
    setOcupado(false)
    if (error) return setErro(mensagemErro(error))
    await cliente.invalidateQueries({ queryKey: ['documentos'] })
  }

  async function baixar() {
    setErro(null)
    try {
      await baixarArquivo('documentos', d.path!, nomeArquivo(d.titulo))
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  const detalhes = [
    d.tipo === 'link' ? 'Link' : d.path ? ROTULO_EXTENSAO[extensaoDe(d.path)] : null,
    d.tamanho_bytes ? formatarTamanho(d.tamanho_bytes) : null,
    d.versao ? `versão ${d.versao}` : null,
    d.data_versao ? `de ${formatarDataISO(d.data_versao)}` : null,
  ].filter(Boolean)

  return (
    <div>
      <p className={destaque ? 'text-xl font-semibold text-marinho' : 'font-semibold'}>{d.titulo}</p>
      <p className="text-sm text-texto/80">
        {detalhes.join(' · ')}
        {!d.publico && <span className="ml-2 rounded bg-fundo px-1.5 py-0.5 text-xs font-semibold">Interno</span>}
      </p>
      {d.descricao && <p className="mt-1 text-sm">{d.descricao}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {abrir && (
          <a href={abrir} target="_blank" rel="noopener noreferrer" className={botao}>
            {d.tipo === 'link' ? 'Abrir link' : 'Abrir'}
          </a>
        )}
        {d.tipo === 'arquivo' && (
          <button type="button" onClick={baixar} className={botao}>Baixar</button>
        )}
        {podeApagar && (
          <button type="button" onClick={apagar} disabled={ocupado} className={botao}>Remover</button>
        )}
      </div>
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
    </div>
  )
}

function FormDocumento({ comoGtsi, aoConcluir }: { comoGtsi: boolean; aoConcluir: () => void }) {
  const cliente = useQueryClient()
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const form = useForm<DadosDocumento, unknown, DocumentoValidado>({
    resolver: zodResolver(esquemaDocumento),
    defaultValues: {
      tipo: 'arquivo',
      titulo: comoGtsi ? 'GTSI' : '',
      categoria: comoGtsi ? 'GTSI' : '',
      descricao: '',
      url: '',
      versao: '',
      dataVersao: '',
      gtsi: comoGtsi,
      publico: comoGtsi,
    },
  })
  const [tipo, gtsi] = useWatch({ control: form.control, name: ['tipo', 'gtsi'] })
  const erros = form.formState.errors

  async function salvar(d: DocumentoValidado) {
    setErro(null)
    const id = crypto.randomUUID()
    let path: string | null = null
    if (d.tipo === 'arquivo') {
      if (!arquivo) return setErro('Escolha o arquivo.')
      if (arquivo.size > LIMITE) return setErro('O arquivo passa de 20 MB.')
      const ext = await lerTipo(arquivo, d.gtsi ? ['pdf'] : ACEITOS)
      if (!ext) return setErro(d.gtsi ? 'O GTSI precisa ser um PDF.' : 'Envie PDF, PowerPoint, Word ou Excel.')
      path = `${id}.${ext}`
      const envio = await supabase.storage.from('documentos').upload(path, arquivo, { contentType: MIME[ext] })
      if (envio.error) return setErro('Não foi possível enviar o arquivo.')
    }
    const { error } = await supabase.from('documentos').insert({
      id,
      tipo: d.tipo,
      titulo: d.titulo,
      categoria: d.categoria,
      descricao: d.descricao || null,
      path,
      url: d.tipo === 'link' ? d.url : null,
      versao: d.versao || null,
      data_versao: d.dataVersao || null,
      gtsi: d.gtsi,
      publico: d.publico,
    })
    if (error) {
      if (path) await supabase.storage.from('documentos').remove([path])
      return setErro(mensagemErro(error))
    }
    await cliente.invalidateQueries({ queryKey: ['documentos'] })
    aoConcluir()
  }

  return (
    <form onSubmit={form.handleSubmit(salvar)} aria-label="Documento" className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
      <fieldset className="sm:col-span-2">
        <legend className="font-semibold">Tipo</legend>
        <div className="mt-1 flex gap-4">
          <label className="flex items-center gap-2">
            <input type="radio" value="arquivo" {...form.register('tipo')} /> Enviar arquivo
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" value="link" disabled={gtsi} {...form.register('tipo')} /> Link (vídeo, pasta)
          </label>
        </div>
      </fieldset>
      <label className="block">
        <span className="font-semibold">Título</span>
        <input className={campo} {...form.register('titulo')} />
        {erros.titulo && <span className="text-sm text-destaque-escuro">{erros.titulo.message}</span>}
      </label>
      <label className="block">
        <span className="font-semibold">Categoria</span>
        <input className={campo} list="categorias-documento" {...form.register('categoria')} />
        <datalist id="categorias-documento">
          {['GTSI', 'Modelos', 'Manuais', 'Estatuto e regimento', 'Vídeos'].map((c) => <option key={c} value={c} />)}
        </datalist>
        {erros.categoria && <span className="text-sm text-destaque-escuro">{erros.categoria.message}</span>}
      </label>
      {tipo === 'arquivo' ? (
        <div className="sm:col-span-2">
          <label className="block">
            <span className="font-semibold">Arquivo</span>
            <input
              type="file"
              className={campo}
              aria-describedby="ajuda-arquivo-documento"
              accept={gtsi ? '.pdf,application/pdf' : '.pdf,.pptx,.docx,.xlsx'}
              onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
            />
          </label>
          <p id="ajuda-arquivo-documento" className="text-sm text-texto/70">
            {gtsi ? 'PDF, até 20 MB.' : 'PDF, PowerPoint, Word ou Excel, até 20 MB.'}
          </p>
        </div>
      ) : (
        <label className="block sm:col-span-2">
          <span className="font-semibold">Link</span>
          <input className={campo} inputMode="url" placeholder="https://" {...form.register('url')} />
          {erros.url && <span className="text-sm text-destaque-escuro">{erros.url.message}</span>}
        </label>
      )}
      <label className="block sm:col-span-2">
        <span className="font-semibold">Descrição (opcional)</span>
        <textarea rows={2} className={campo} {...form.register('descricao')} />
      </label>
      <label className="block">
        <span className="font-semibold">Versão (opcional)</span>
        <input className={campo} {...form.register('versao')} />
      </label>
      <label className="block">
        <span className="font-semibold">Data da versão{gtsi ? '' : ' (opcional)'}</span>
        <input type="date" className={campo} {...form.register('dataVersao')} />
        {erros.dataVersao && <span className="text-sm text-destaque-escuro">{erros.dataVersao.message}</span>}
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          {...form.register('gtsi', { onChange: (e) => e.target.checked && form.setValue('tipo', 'arquivo') })}
        />
        É uma versão oficial do GTSI
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" {...form.register('publico')} /> Aparece em Downloads, no site (sem login)
      </label>
      {erro && <p role="alert" className="text-destaque-escuro sm:col-span-2">{erro}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={form.formState.isSubmitting} className={botaoPrincipal}>Publicar</button>
        <button type="button" onClick={aoConcluir} className={botao}>Cancelar</button>
      </div>
    </form>
  )
}
