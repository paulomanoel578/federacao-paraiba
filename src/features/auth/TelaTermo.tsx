import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

import { Cartao } from '../../components/Cartao'
import { supabase } from '../../lib/supabase'
import { VERSAO_TERMO } from './acesso'
import { sair } from './sessao'
import termo from './termo/termo-v1.md?raw'

/** Renderiza o texto do termo (subconjunto simples: "## " título, "- " item). */
function renderizar(texto: string): ReactNode[] {
  return texto
    .trim()
    .split(/\n\s*\n/)
    .map((bloco, i) => {
      const linhas = bloco.split('\n')
      if (linhas[0].startsWith('## ')) {
        const [titulo, ...resto] = linhas
        return (
          <section key={i} className="mt-5">
            <h2 className="text-lg">{titulo.slice(3)}</h2>
            {resto.length > 0 && renderizar(resto.join('\n'))}
          </section>
        )
      }
      if (linhas.every((l) => l.startsWith('- '))) {
        return (
          <ul key={i} className="mt-2 list-disc space-y-1 pl-5">
            {linhas.map((l) => (
              <li key={l}>{l.slice(2)}</li>
            ))}
          </ul>
        )
      }
      return (
        <p key={i} className="mt-2">
          {bloco}
        </p>
      )
    })
}

export function TelaTermo() {
  const [marcado, setMarcado] = useState(false)
  const queryClient = useQueryClient()
  const aceitar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('aceitar_termo', { p_versao: VERSAO_TERMO })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['perfil'] }),
  })

  return (
    <Cartao className="mx-auto max-w-2xl">
      <h1 className="text-2xl">Termo de privacidade</h1>
      <div className="mt-2 max-h-[55dvh] overflow-y-auto pr-2 text-[15px] leading-relaxed" tabIndex={0} aria-label="Texto do termo">
        {renderizar(termo)}
      </div>
      <label className="mt-6 flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5" checked={marcado} onChange={(e) => setMarcado(e.target.checked)} />
        <span>Li e concordo com o termo de privacidade (versão {VERSAO_TERMO}).</span>
      </label>
      {aceitar.isError && (
        <p role="alert" className="mt-3 rounded-md bg-destaque-suave px-3 py-2 text-sm">
          Não foi possível registrar o aceite. Tente novamente.
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!marcado || aceitar.isPending}
          onClick={() => aceitar.mutate()}
          className="rounded-md bg-destaque px-5 py-2.5 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50"
        >
          Aceitar e continuar
        </button>
        <button type="button" onClick={sair} className="rounded-md px-5 py-2.5 font-semibold text-marinho hover:bg-fundo">
          Sair
        </button>
      </div>
    </Cartao>
  )
}
