/** Espaço reservado enquanto os dados chegam: a página não pula quando eles aparecem. */
export function Esqueleto({ itens = 3, className = '', item = 'h-24' }: { itens?: number; className?: string; item?: string }) {
  return (
    <div aria-live="polite">
      <span className="sr-only">Carregando…</span>
      <div aria-hidden="true" className={className}>
        {Array.from({ length: itens }, (_, i) => (
          <div key={i} className={`animate-pulse rounded-cartao bg-texto/10 ${item}`} />
        ))}
      </div>
    </div>
  )
}
