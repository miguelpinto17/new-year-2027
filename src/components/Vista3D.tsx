import { useEffect, useRef, useState } from 'react'
import type { PubGame } from '../engine/views'
import type { Corrida3D, Estado } from '../corrida3d/cena'
import { naipes } from '../lib/jogos'
import { simples, useSimples } from '../lib/simples'
import { guardar, ler } from '../lib/util'

type Jogo = Extract<PubGame, { kind: 'cavalos' }>
const CHAVE = 'nye27-3d'
const carregar = () => import('../corrida3d/cena')

/** O 3D só vem quando faz falta; o resto do site continua leve. */
export const preparar3D = () => { if (pode3D()) void Promise.all([carregar(), import('../corrida3d/cavalo').then(m => m.modelos())]).catch(() => {}) }

export const desligado3D = () => ler<boolean>(CHAVE) === false

let suporta: boolean | null = null
export function pode3D() {
  if (simples() || desligado3D() || matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (suporta === null) {
    try { const x = document.createElement('canvas').getContext('webgl2'); suporta = !!x; x?.getExtension('WEBGL_lose_context')?.loseContext() } catch { suporta = false }
  }
  return suporta
}
export function usar3D() {
  const leve = useSimples()
  const [quer, set] = useState(pode3D)
  const perdido = useRef(false), antes = useRef(leve)
  useEffect(() => { if (antes.current !== leve) { antes.current = leve; set(pode3D()) } }, [leve])
  const sim = quer && !leve
  return {
    sim, /** o aparelho consegue, mesmo que agora esteja desligado */ consegue: !leve && (sim || suporta === true || desligado3D()),
    desistir: (p?: boolean) => { perdido.current = !!p; set(false) },
    /** quem só perdeu a imagem volta a tentar na corrida seguinte */
    tentar: () => { if (perdido.current) { perdido.current = false; set(pode3D()) } },
    mudar: (v: boolean) => { guardar(CHAVE, v); set(v && pode3D()) },
  }
}

const estadoDe = (g: Jogo): Estado => ({ fase: g.phase, pos: g.pos, feitos: g.feitos, passos: g.passos, ritmo: g.ritmo, recuou: g.back, vencedor: g.winner })

export function Vista3D({ g, meu, chegada, className, desistir, pronto }: { g: Jogo; meu: number | null; chegada: number; className: string; desistir: (perdido?: boolean) => void; pronto: (v: boolean) => void }) {
  const caixa = useRef<HTMLDivElement>(null)
  const cena = useRef<Corrida3D | null>(null)
  const agora = useRef(g)
  const avisos = useRef({ desistir, pronto })
  agora.current = g
  avisos.current = { desistir, pronto }
  const [visivel, setVisivel] = useState(false)
  useEffect(() => {
    let vivo = true
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full touch-none'
    canvas.setAttribute('aria-hidden', 'true')
    caixa.current!.append(canvas)
    const falhou = (perdido?: boolean) => { if (vivo) avisos.current.desistir(perdido === true) }
    // uma rede lenta não pode deixar a pessoa sem corrida: até estar pronto vê-se a versão simples
    carregar().then(m => {
      if (!vivo) return
      cena.current = new m.Corrida3D({ canvas, naipes, meu, chegada, lento: falhou, pronto: () => { if (!vivo) return; cena.current?.estado(estadoDe(agora.current)); setVisivel(true); avisos.current.pronto(true) } }, estadoDe(agora.current))
    }).catch(() => falhou(true))
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; canvas.remove(); setVisivel(false); avisos.current.pronto(false) }
  }, [meu, chegada])
  useEffect(() => { cena.current?.estado(estadoDe(g)) }, [g])
  return <div ref={caixa} className={`${className} transition-opacity duration-500 ${visivel ? 'opacity-100' : 'opacity-0'}`} />
}
