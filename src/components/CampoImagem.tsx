import { useId, useState } from 'react'

import { comprimirImagem, TIPOS_IMAGEM, validarImagem } from '../lib/imagem'

type Props = {
  rotulo: string
  /** URL da imagem atual, para pré-visualização. */
  atual: string | null
  /** Lado maior após a compressão. */
  max: number
  desabilitado?: boolean
  dica?: string
  redonda?: boolean
  aoEscolher: (imagem: Blob | null) => void
}

/** Escolhe uma imagem, comprime no navegador e devolve o Blob WebP. */
export function CampoImagem({ rotulo, atual, max, desabilitado, dica, redonda, aoEscolher }: Props) {
  const id = useId()
  const [previa, setPrevia] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [processando, setProcessando] = useState(false)
  const mostrar = previa ?? atual

  async function escolher(arquivo: File | undefined) {
    setErro(null)
    if (!arquivo) return
    const invalido = validarImagem(arquivo)
    if (invalido) return setErro(invalido)
    setProcessando(true)
    try {
      const blob = await comprimirImagem(arquivo, max)
      if (previa) URL.revokeObjectURL(previa)
      setPrevia(URL.createObjectURL(blob))
      aoEscolher(blob)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao processar a imagem.')
    } finally {
      setProcessando(false)
    }
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">
        {rotulo}
      </label>
      <div className="mt-1 flex items-center gap-3">
        {mostrar && (
          <img
            src={mostrar}
            alt=""
            className={`h-16 w-16 border border-texto/15 object-cover ${redonda ? 'rounded-full' : 'rounded-md object-contain'}`}
          />
        )}
        <input
          id={id}
          type="file"
          accept={TIPOS_IMAGEM.join(',')}
          disabled={desabilitado || processando}
          onChange={(e) => escolher(e.target.files?.[0])}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-fundo file:px-3 file:py-2 file:font-semibold disabled:opacity-50"
        />
      </div>
      {processando && <p className="mt-1 text-sm">Comprimindo…</p>}
      {dica && <p className="mt-1 text-xs text-texto/70">{dica}</p>}
      {erro && <p className="mt-1 text-sm text-destaque-escuro">{erro}</p>}
    </div>
  )
}
