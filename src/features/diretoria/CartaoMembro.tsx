import { urlPublica } from '../../lib/armazenamento'

type Props = { nome: string; cargo: string; instagram: string | null; foto_path: string | null }

/** Cartão de diretoria: foto circular, nome em caixa alta, cargo e Instagram. */
export function CartaoMembro({ nome, cargo, instagram, foto_path }: Props) {
  const foto = urlPublica(foto_path)
  const iniciais = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return (
    <article className="flex flex-col items-center rounded-cartao bg-branco p-6 text-center shadow-cartao">
      {foto ? (
        <img src={foto} alt={`Foto de ${nome}`} width={112} height={112} className="h-28 w-28 rounded-full object-cover" loading="lazy" />
      ) : (
        <div aria-hidden="true" className="flex h-28 w-28 items-center justify-center rounded-full bg-marinho font-titulo text-3xl font-bold text-branco">
          {iniciais}
        </div>
      )}
      <h3 className="mt-4 text-base tracking-wide uppercase">{nome}</h3>
      <p className="mt-1 text-sm font-semibold text-destaque">{cargo}</p>
      {instagram && (
        <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer" className="mt-2 text-sm">
          @{instagram}
        </a>
      )}
    </article>
  )
}
