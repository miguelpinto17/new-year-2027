import { useEffect, useRef, useState } from 'react'
import { REACOES, type Reacao } from '../net/protocol'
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

/** No telemóvel: um toque e aparece na TV. */
export function Reagir({ reagir }: { reagir: (e: number) => void }) {
  const ultima = useRef(0)
  return (
    <div role="group" aria-label="Reagir na TV" className="sticky bottom-0 grid grid-cols-6 gap-2 border-t-4 border-rosa bg-ameixa px-4 pt-3 pb-[max(0.8rem,env(safe-area-inset-bottom))]">
      {REACOES.map((e, i) => (
        <button key={e} aria-label={`Reagir com ${e}`} className="min-h-14 rounded-2xl bg-botao text-3xl transition-transform active:scale-90"
          onClick={() => { if (Date.now() - ultima.current < 500) return; ultima.current = Date.now(); vibrar(15); reagir(i) }}>{e}</button>
      ))}
    </div>
  )
}
