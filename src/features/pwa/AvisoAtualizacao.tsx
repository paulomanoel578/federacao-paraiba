import { useRegisterSW } from 'virtual:pwa-register/react'

/** Aviso fixo quando há versão nova do app; a pessoa decide quando recarregar. */
export function AvisoAtualizacao() {
  const {
    needRefresh: [precisaAtualizar, setPrecisaAtualizar],
    updateServiceWorker,
  } = useRegisterSW()
  if (!precisaAtualizar) return null
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-[70] mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-cartao bg-noite p-4 text-branco shadow-cartao"
    >
      <p className="flex-1">Nova versão do app disponível.</p>
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro"
      >
        Atualizar
      </button>
      <button type="button" onClick={() => setPrecisaAtualizar(false)} className="text-sm text-branco/80 underline">
        Depois
      </button>
    </div>
  )
}
