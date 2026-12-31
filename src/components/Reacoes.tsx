import { useEffect, useRef, useState } from 'react'
import { REACOES, type Reacao } from '../net/protocol'
import { useVoltar } from '../lib/app'
import { vibrar } from '../lib/util'

const DURA = 3600
/** Na TV: as reações sobem do lado direito, porque o texto dos jogos está à esquerda. */
export function ReacoesTv() {
  const [lista, setLista] = useState<(Reacao & { x: number })[]>([])
  useEffect(() => {
    const nova = (e: Event) => {
      const r = (e as CustomEvent<Reacao>).detail
      setLista(l => [...l.slice(-29), { ...r, x: 72 + Math.random() * 18 }])
      setTimeout(() => setLista(l => l.filter(x => x.id !== r.id)), DURA)
    }
    addEventListener('nye-reacao', nova)
    return () => removeEventListener('nye-reacao', nova)
  }, [])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {lista.map(r => (
        <div key={r.id} className="voa" style={{ left: `${r.x}%` }}>
          <span className="block text-[clamp(2.4rem,9vh,6rem)] leading-none">{r.emoji}</span>
          <span className="tv-mini rounded-lg bg-ameixa px-2 py-0.5 font-semibold whitespace-nowrap">{r.nome}</span>
        </div>
      ))}
    </div>
  )
}

/** No topo do telemóvel: abre as reações, que ficam abertas para se mandar várias e fecham com um toque fora. */
export function Reagir({ reagir }: { reagir: (e: number) => void }) {
  const [aberto, setAberto] = useState(false)
  const ultima = useRef(0), caixa = useRef<HTMLDivElement>(null)
  useVoltar(aberto, () => setAberto(false))
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false) }
    addEventListener('pointerdown', fora)
    return () => removeEventListener('pointerdown', fora)
  }, [aberto])
  return (
    <div ref={caixa}>
      <button className="app-emoji grid size-11 shrink-0 place-items-center rounded-xl bg-ameixa text-2xl leading-none" aria-label="Reagir na TV" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>😂</button>
      {aberto && (
        <div role="group" aria-label="Reações" className="app-base app-reacoes">
          {REACOES.map((e, i) => (
            <button key={e} aria-label={`Reagir com ${e}`} className="app-reacao"
              onClick={() => { if (Date.now() - ultima.current < 500) return; ultima.current = Date.now(); vibrar(15); reagir(i) }}>{e}</button>
          ))}
        </div>
      )}
    </div>
  )
}
