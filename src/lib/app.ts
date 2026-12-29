import { useEffect, useRef, useState } from 'react'

interface Convite extends Event { prompt(): Promise<unknown> }
let convite: Convite | null = null
/** Chamado no arranque: o Android só oferece a instalação uma vez, e pode ser antes de alguém abrir o menu. */
export function prepararApp() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e as Convite; dispatchEvent(new Event('nye-convite')) })
  addEventListener('appinstalled', () => { convite = null; dispatchEvent(new Event('nye-convite')) })
  // sem isto, o Safari não mostra os botões a serem carregados
  document.addEventListener('touchstart', () => {}, { passive: true })
  // ao fechar o teclado, o iPhone às vezes deixa a página fora do sítio
  document.addEventListener('focusout', () => setTimeout(() => { if (document.querySelector('.app') && !document.activeElement?.matches('input, textarea')) scrollTo(0, 0) }, 60))
}

// o iPad apresenta-se como um Mac, mas com ecrã tátil
export const eIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function useInstalar() {
  const [, set] = useState(0)
  useEffect(() => {
    const f = () => set(x => x + 1)
    addEventListener('nye-convite', f); document.addEventListener('fullscreenchange', f)
    return () => { removeEventListener('nye-convite', f); document.removeEventListener('fullscreenchange', f) }
  }, [])
  return {
    instalar: convite && (() => { const c = convite; convite = null; void c?.prompt(); set(x => x + 1) }),
    // o iPhone não deixa uma página ocupar o ecrã inteiro; só pelo ícone
    ecraInteiro: document.fullscreenEnabled && !eIos() && !document.fullscreenElement ? () => { document.documentElement.requestFullscreen().catch(() => {}) } : null,
  }
}

/** O botão ou gesto de voltar atrás fecha a janela aberta, em vez de sair do jogo. */
export function useVoltar(aberto: boolean, fechar: () => void) {
  const f = useRef(fechar)
  f.current = fechar
  useEffect(() => {
    if (!aberto) return
    let voltou = false
    history.pushState({ nye: true }, '')
    const v = () => { voltou = true; f.current() }
    addEventListener('popstate', v)
    return () => { removeEventListener('popstate', v); if (!voltou && history.state?.nye) history.back() }
  }, [aberto])
}
