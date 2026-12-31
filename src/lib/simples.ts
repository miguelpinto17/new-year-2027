import { useSyncExternalStore } from 'react'
import { guardar, ler } from './util'

/** Modo simples: sem 3D nem desfoques, na TV e nos telemóveis. As regras e os pontos são os mesmos. */
const CHAVE = 'nye27-simples'
let ligado = typeof localStorage !== 'undefined' && ler<boolean>(CHAVE) === true
const ouvem = new Set<() => void>()
const marcar = () => { if (typeof document !== 'undefined') document.documentElement.classList.toggle('simples', ligado) }
marcar()
export const simples = () => ligado
export function porSimples(v: boolean) { if (v === ligado) return; ligado = v; guardar(CHAVE, v); marcar(); ouvem.forEach(f => f()) }
export const useSimples = () => useSyncExternalStore(f => { ouvem.add(f); return () => { ouvem.delete(f) } }, simples)
