import { useEffect, useState } from 'react'
import confetti from 'canvas-confetti'

const params = new URLSearchParams(location.search)
export const salaDoUrl = (params.get('room') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)

/** ?agora=2026-12-31T23:59:30 simula a hora, para ensaiar a meia-noite. */
const simulada = Date.parse(params.get('agora') ?? '')
const desvio = Number.isNaN(simulada) ? 0 : simulada - Date.now()
export const MEIA_NOITE = new Date(2027, 0, 1).getTime()
export const faltaParaMeiaNoite = () => MEIA_NOITE - (Date.now() + desvio)

export function useTick(ms = 250) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set(x => x + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

export function guardar(chave: string, valor: unknown) {
  try { localStorage.setItem(chave, JSON.stringify(valor)) } catch { /* sem armazenamento */ }
}
export function ler<T>(chave: string): T | null {
  try { return JSON.parse(localStorage.getItem(chave) ?? 'null') as T | null } catch { return null }
}

/** ?via=rele obriga o telemóvel a usar o segundo caminho, para testar. */
export const soRele = params.get('via') === 'rele'

const aleatorio = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
/** ?eu=2 finge ser outro telemóvel no mesmo browser, para testar. */
export function meuToken() {
  const chave = `nye27-token${params.get('eu') ?? ''}`
  let t = ler<string>(chave)
  if (!t) guardar(chave, (t = aleatorio()))
  return t
}

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export function festa(grande = false) {
  if (calmo()) return
  const colors = ['#F2C14E', '#A855F7', '#22D3EE', '#F5F3FF']
  const tiro = () => {
    confetti({ particleCount: grande ? 120 : 70, angle: 60, spread: 70, origin: { x: 0, y: 0.8 }, colors })
    confetti({ particleCount: grande ? 120 : 70, angle: 120, spread: 70, origin: { x: 1, y: 0.8 }, colors })
  }
  tiro()
  if (grande) for (let i = 1; i < 10; i++) setTimeout(tiro, i * 700)
}
export const vibrar = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* não suportado */ } }

/** Impede o ecrã de se apagar enquanto a página está à vista. */
export function useEcraLigado() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return
      try { lock = await navigator.wakeLock?.request('screen') } catch { /* recusado */ }
    }
    void pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { document.removeEventListener('visibilitychange', pedir); void lock?.release() }
  }, [])
}

export function useHash() {
  const [h, set] = useState(location.hash)
  useEffect(() => {
    const f = () => set(location.hash)
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return h.replace(/^#\/?/, '')
}

/** Um telemóvel ou tablet só entra em salas; quem as cria é o PC ligado à TV. */
export const eTelemovel = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || matchMedia('(hover: none) and (pointer: coarse)').matches
