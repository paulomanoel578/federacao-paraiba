import { Cartao } from '../../components/Cartao'
import { sair } from './sessao'

const textos = {
  espera: {
    titulo: 'Aguardando liberação',
    corpo: 'Seu cadastro foi recebido. A diretoria da federação vai ligar você à sua UMP e ao seu papel. Volte mais tarde.',
  },
  recusado: {
    titulo: 'Acesso não liberado',
    corpo: 'Seu acesso não foi liberado. Se achar que é um engano, fale com a diretoria da sua UMP ou da federação.',
  },
} as const

export function TelaAviso({ tipo, email }: { tipo: keyof typeof textos; email?: string }) {
  const t = textos[tipo]
  return (
    <Cartao className="mx-auto max-w-md text-center">
      <h1 className="text-2xl">{t.titulo}</h1>
      <p className="mt-3">{t.corpo}</p>
      {email && <p className="mt-3 text-sm text-texto/80">Conta: {email}</p>}
      <div className="mt-6 flex justify-center gap-3">
        {tipo === 'espera' && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md border-2 border-marinho px-4 py-2 font-semibold text-marinho hover:bg-marinho hover:text-branco"
          >
            Verificar de novo
          </button>
        )}
        <button type="button" onClick={sair} className="rounded-md px-4 py-2 font-semibold text-marinho hover:bg-fundo">
          Sair
        </button>
      </div>
    </Cartao>
  )
}
