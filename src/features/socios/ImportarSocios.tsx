import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'

import { supabase } from '../../lib/supabase'
import { baixarTexto, interpretarImportacao, MODELO_CSV, type ResultadoImportacao } from './csv'

/** Importa sócios de um CSV: tudo ou nada, só quando nenhuma linha tem erro. */
export function ImportarSocios({ umpId, aoConcluir }: { umpId: string; aoConcluir: () => void }) {
  const id = useId()
  const queryClient = useQueryClient()
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function ler(arquivo: File | undefined) {
    setErro(null)
    setResultado(null)
    if (!arquivo) return
    if (arquivo.size > 512 * 1024) return setErro('Arquivo grande demais (máximo 512 KB).')
    setResultado(interpretarImportacao(await arquivo.text()))
  }

  const linhas = resultado && 'linhas' in resultado ? resultado.linhas : []
  const comErro = linhas.filter((l) => l.erros.length)

  async function importar() {
    setEnviando(true)
    setErro(null)
    // Um único insert: o banco grava todos ou nenhum.
    const { error } = await supabase.from('socios').insert(linhas.map((l) => ({ ...l.dados!, ump_id: umpId })))
    setEnviando(false)
    if (error) {
      return setErro(
        error.code === '23505' ? 'Algum sócio do arquivo já está cadastrado (mesmo nome e nascimento). Nada foi importado.' : error.message,
      )
    }
    await queryClient.invalidateQueries({ queryKey: ['socios', umpId] })
    aoConcluir()
  }

  return (
    <div className="space-y-3">
      <h2 className="text-lg">Importar sócios por CSV</h2>
      <p className="text-sm">
        Use o modelo: datas em dd/mm/aaaa, categoria <em>ativo</em> ou <em>cooperador</em>. Telefone e e-mail são opcionais.
        Nada é gravado enquanto houver erro.
      </p>
      <button
        type="button"
        onClick={() => baixarTexto('modelo-socios.csv', '﻿' + MODELO_CSV)}
        className="rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo"
      >
        Baixar modelo
      </button>
      <div>
        <label htmlFor={id} className="block text-sm font-semibold">Arquivo CSV</label>
        <input
          id={id}
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => ler(e.target.files?.[0])}
          className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-fundo file:px-3 file:py-2 file:font-semibold"
        />
      </div>

      {resultado && 'erro' in resultado && <p role="alert" className="text-sm text-destaque-escuro">{resultado.erro}</p>}
      {linhas.length > 0 && (
        <div aria-live="polite">
          <p className="font-semibold">
            {linhas.length} {linhas.length === 1 ? 'sócio' : 'sócios'} no arquivo
            {comErro.length ? `, ${comErro.length} com erro` : ', todos válidos'}.
          </p>
          {comErro.length > 0 && (
            <ul className="mt-2 max-h-60 space-y-1 overflow-auto text-sm text-destaque-escuro">
              {comErro.map((l) => (
                <li key={l.numero}>
                  Linha {l.numero}: {l.erros.join('; ')}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {erro && <p role="alert" className="text-sm text-destaque-escuro">{erro}</p>}
      <button
        type="button"
        disabled={!linhas.length || comErro.length > 0 || enviando}
        onClick={importar}
        className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50"
      >
        {enviando ? 'Importando…' : `Importar ${linhas.length || ''} ${linhas.length === 1 ? 'sócio' : 'sócios'}`.replace('  ', ' ')}
      </button>
    </div>
  )
}
