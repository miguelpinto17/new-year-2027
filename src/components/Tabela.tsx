import type { Tabela } from '../engine/types'
import type { Priv, Pub } from '../engine/views'

export const emPontos = (n: number) => (n === 1 ? '1 ponto' : `${n} pontos`)

export function TabelaTv({ pub, t }: { pub: Pub; t: Tabela }) {
  const gente = t.linhas.flatMap(l => { const p = pub.players.find(x => x.id === l.id); return p ? [{ ...l, p }] : [] })
  const colunas = gente.length > 12 ? 3 : gente.length > 6 ? 2 : 1
  return (
    <div className="space-y-[2.6vh]">
      <h2 className="titulo text-[clamp(2rem,min(5vw,9vh),6rem)] leading-none text-amarelo">Classificação</h2>
      <ol className="vira grid gap-x-[1.6vw] gap-y-[1vh]" style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${Math.ceil(gente.length / colunas)}, auto)`, gridAutoFlow: 'column' }}>
        {gente.map(l => (
          <li key={l.id} className={`flex items-center gap-[0.45em] rounded-2xl px-[0.8em] py-[0.35em] text-[clamp(1rem,min(1.9vw,3.4vh),2.4rem)] ${l.lugar === 1 ? 'bg-amarelo text-ameixa' : 'bg-ameixa'}`}>
            <span className="w-[1.95em] shrink-0 font-letreiro">{l.lugar}.º</span>
            <span className="shrink-0">{l.p.avatar}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{l.p.name}</span>
            <span className="w-[1.8em] shrink-0 text-right font-letreiro tabular-nums">{l.pontos}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function TabelaTelemovel({ t, priv }: { t: Tabela; priv: Priv }) {
  const eu = t.linhas.find(l => l.id === priv.id)
  if (!eu) return <h2 className="text-2xl font-semibold">A classificação está na TV</h2>
  const iguais = t.linhas.filter(l => l.lugar === eu.lugar).length > 1
  return (
    <div role="status" className={`vira space-y-3 rounded-3xl p-6 ${eu.lugar === 1 ? 'bg-amarelo' : 'bg-roxo'} text-ameixa`}>
      <h2 className="font-letreiro text-4xl leading-tight">{eu.lugar}.º lugar{iguais && ', com empate'}</h2>
      <p className="text-xl font-semibold">{emPontos(eu.pontos)}</p>
    </div>
  )
}
