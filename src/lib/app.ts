import { useEffect, useRef, useState } from 'react'
import { eTelemovel, salaDoUrl } from './util'

interface Convite extends Event { prompt(): Promise<unknown> }
let convite: Convite | null = null
/** Chamado no arranque: o Android só oferece a instalação uma vez, e pode ser antes de alguém abrir o menu. */
export function prepararApp() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e as Convite; dispatchEvent(new Event('nye-convite')) })
  addEventListener('appinstalled', () => { convite = null; dispatchEvent(new Event('nye-convite')) })
  // sem isto, o Safari não mostra os botões a serem carregados
  document.addEventListener('touchstart', () => {}, { passive: true })
  // com o ecrã inteiro ligado, o Android põe o teclado por cima da página: a altura passa a ser a que sobra
  const alto = () => { const r = document.documentElement.style; if (document.fullscreenElement && visualViewport) r.setProperty('--alto', `${visualViewport.height}px`); else r.removeProperty('--alto') }
  visualViewport?.addEventListener('resize', alto); document.addEventListener('fullscreenchange', alto)
  // sem o manifesto, o ícone do iPhone abre esta mesma sala, em vez de pedir o código outra vez
  if (eIos() && salaDoUrl) document.querySelector('link[rel=manifest]')?.remove()
  // ao fechar o teclado, o iPhone às vezes deixa a página fora do sítio
  document.addEventListener('focusout', () => setTimeout(() => { if (document.querySelector('.app') && !document.activeElement?.matches('input, textarea')) scrollTo(0, 0) }, 60))
}

// o iPad apresenta-se como um Mac, mas com ecrã tátil
export const eIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const instalada = () => matchMedia('(display-mode: standalone)').matches || (!document.fullscreenElement && matchMedia('(display-mode: fullscreen)').matches) || (navigator as { standalone?: boolean }).standalone === true

const podeInteiro = () => document.fullscreenEnabled && !eIos() && !document.fullscreenElement
const inteiro = () => { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}) }

/** No telemóvel, o primeiro toque esconde o endereço e a barra de cima. Quem sair do ecrã inteiro não volta a ser puxado para lá. */
export function useInteiroSozinho() {
  useEffect(() => {
    if (!eTelemovel() || instalada()) return
    let saiu = false
    const toque = (e: Event) => { if (!saiu && podeInteiro() && !(e.target as Element).closest?.('input, textarea, label')) inteiro() }
    const muda = () => { if (!document.fullscreenElement && document.visibilityState === 'visible') saiu = true }
    document.addEventListener('click', toque); document.addEventListener('fullscreenchange', muda)
    return () => { document.removeEventListener('click', toque); document.removeEventListener('fullscreenchange', muda) }
  }, [])
}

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
    ecraInteiro: podeInteiro() ? inteiro : null,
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
