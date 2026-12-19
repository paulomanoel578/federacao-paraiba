import { useState } from 'react'

import { useInstalacao } from './instalacao'

/** "Instalar app" no Android; instruções no iPhone; nada quando já instalado ou sem suporte. */
export function BotaoInstalar({ claro = false }: { claro?: boolean }) {
  const { situacao, instalar } = useInstalacao()
  const [ajuda, setAjuda] = useState(false)
  const estilo = claro
    ? 'rounded-md border-2 border-branco px-4 py-2 font-semibold text-branco hover:bg-branco hover:text-noite'
    : 'rounded-md border border-texto/30 px-4 py-2 font-semibold hover:bg-fundo'

  if (situacao === 'pronto') {
    return (
      <button type="button" onClick={instalar} className={estilo}>
        Instalar app
      </button>
    )
  }
  if (situacao === 'ios') {
    return (
      <div>
        <button type="button" onClick={() => setAjuda((a) => !a)} aria-expanded={ajuda} className={estilo}>
          Instalar no iPhone
        </button>
        {ajuda && (
          <p className={`mt-2 max-w-xs text-sm ${claro ? 'text-branco/90' : ''}`}>
            No Safari, toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>.
          </p>
        )}
      </div>
    )
  }
  return null
}
