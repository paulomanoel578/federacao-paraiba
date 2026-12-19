import { useEffect, useState } from 'react'

type EventoInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

/** iPhone/iPad (Safari não tem o pedido de instalação: a pessoa usa Compartilhar > Adicionar à Tela de Início). */
export function ehIOS(ua: string, toque = 0) {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toque > 1)
}

export function jaInstalado() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** Situação da instalação: 'pronto' (Android/Chrome oferece o pedido), 'ios' (instruções), 'instalado' ou null. */
export function useInstalacao() {
  const [evento, setEvento] = useState<EventoInstalacao | null>(null)
  const [instalado, setInstalado] = useState(() => jaInstalado())

  useEffect(() => {
    const aoOferecer = (e: Event) => {
      e.preventDefault()
      setEvento(e as EventoInstalacao)
    }
    const aoInstalar = () => {
      setInstalado(true)
      setEvento(null)
    }
    window.addEventListener('beforeinstallprompt', aoOferecer)
    window.addEventListener('appinstalled', aoInstalar)
    return () => {
      window.removeEventListener('beforeinstallprompt', aoOferecer)
      window.removeEventListener('appinstalled', aoInstalar)
    }
  }, [])

  const situacao = instalado ? 'instalado' : evento ? 'pronto' : ehIOS(navigator.userAgent, navigator.maxTouchPoints) ? 'ios' : null

  async function instalar() {
    if (!evento) return
    await evento.prompt()
    await evento.userChoice
    setEvento(null)
  }

  return { situacao, instalar } as const
}
