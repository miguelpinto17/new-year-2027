import { useEffect, useRef, useState } from 'react'
import type { GameId } from '../engine/types'
import type { Pub, PubGame } from '../engine/views'
import { cartaz, jogos, passos } from '../lib/jogos'
import { tocar } from '../lib/sound'

/** O jogo que está a decorrer, como aparece no menu. */
export const jogoDe = (g: PubGame | null): GameId | null => !g || g.kind === 'premios' || g.kind === 'previsoes' ? null : g.kind === 'card' || g.kind === 'frases' ? g.id : g.kind

/** Cada jogo pinta a TV e os telemóveis com a sua cor. */
export function useCor(id: GameId | null) {
  useEffect(() => {
    const r = document.documentElement.style
    if (id) r.setProperty('--color-rosa', jogos[id].fundo); else r.removeProperty('--color-rosa')
    return () => { r.removeProperty('--color-rosa') }
  }, [id])
}

const DURA = 4200
/** O genérico de cada jogo: a faixa com o nome e as regras em três frases. Qualquer tecla o fecha. */
export function Abertura({ pub }: { pub: Pub }) {
  const id = jogoDe(pub.game), antes = useRef(id)
  const [mostra, setMostra] = useState<GameId | null>(null)
  const fase = pub.game && 'phase' in pub.game ? pub.game.phase : pub.game?.kind
  const inicio = useRef(fase)
  useEffect(() => {
    if (id && !antes.current) { inicio.current = fase; setMostra(id); tocar('entrada') }
    antes.current = id
  }, [id])
  // se alguém avançou no telemóvel, o jogo já não espera pelo genérico
  const interrompido = !!pub.cena || !!pub.duelo || !!pub.desafio || !id || fase !== inicio.current
  useEffect(() => { if (mostra && interrompido) setMostra(null) }, [mostra, interrompido])
  useEffect(() => {
    if (!mostra) return
    const t = setTimeout(() => setMostra(null), DURA)
    const sair = (e: Event) => { if (e instanceof KeyboardEvent && e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); setMostra(null) }
    addEventListener('keydown', sair, true)
    return () => { clearTimeout(t); removeEventListener('keydown', sair, true) }
  }, [mostra])
  if (!mostra || interrompido) return null
  const j = jogos[mostra]
  return (
    <div className="abertura" role="status" style={{ '--cor': j.cor } as React.CSSProperties} onClick={() => setMostra(null)}>
      <img src={cartaz(mostra, true)} alt="" className="abertura-foto" />
      <div className="abertura-faixa"><span style={{ fontSize: `min(${(j.nome.length > 17 ? 128 : 150) / Math.max(9, j.nome.length)}vw, 24vh)` }}>{j.nome}</span></div>
      <ol className="abertura-regras">{passos(mostra, pub.seco).map((t, i) => <li key={i} style={{ animationDelay: `${0.75 + i * 0.28}s` }}><b>{i + 1}</b>{t}</li>)}</ol>
    </div>
  )
}
