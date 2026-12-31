import { useRef } from 'react'
import type { Pub } from '../engine/views'

/** Faixas a varrer o ecrã sempre que a TV muda de cena. O primeiro ecrã aparece logo. */
export function Passagem({ pub }: { pub: Pub }) {
  const chave = pub.cena ? `cena-${pub.cena.kind}` : pub.desafio ? 'desafio' : pub.duelo ? 'duelo' : pub.vote ? 'voto' : pub.screen
  const primeira = useRef(chave), mudou = useRef(false)
  if (chave !== primeira.current) mudou.current = true
  if (!mudou.current) return null
  return <div key={chave} className="passagem" aria-hidden="true"><i /><i /><i /></div>
}

/** O jogo parado: vê-se do outro lado da sala que está em pausa. */
export function Pausa({ pub }: { pub: Pub }) {
  if (!pub.timer || pub.timer.endsAt !== null) return null
  return <div className="pausa" role="status"><div className="pausa-faixa"><span className="pausa-sinal" aria-hidden="true"><i /><i /></span>Em pausa</div></div>
}
