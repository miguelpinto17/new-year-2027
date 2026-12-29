import { useEffect, useState } from 'react'
import type { Pub, PubGame } from '../engine/views'
import { goles } from '../engine/decks'
import { PISTA } from '../engine/reducer'
import { naipes } from '../lib/jogos'
import { Cavalo } from './Cavalo'
import { Apostas, type Act } from './Comuns'

type Jogo = Extract<PubGame, { kind: 'cavalos' }>

/** Tempo que o vencedor leva a cruzar a meta depois da última carta. */
export const CHEGADA = 1100

export function Cavalos({ pub, g, act }: { pub: Pub; g: Jogo; act: Act }) {
  // O motor decide o vencedor na última carta; o ecrã só o diz quando ele cruza a meta.
  const [chegou, setChegou] = useState(g.phase === 'fim')
  useEffect(() => {
    if (g.phase !== 'fim') return setChegou(false)
    const id = setTimeout(() => setChegou(true), CHEGADA)
    return () => clearTimeout(id)
  }, [g.phase])

  if (g.phase === 'apostas') return (
    <div className="flex flex-col gap-[1.6vh]">
      <h2 className="frase-m">Em que cavalo apostas?</h2>
      <ul className="grid grid-cols-2 gap-[1vw] lg:grid-cols-4">
        {naipes.map((n, s) => (
          <li key={n.nome} className="bloco flex items-stretch overflow-hidden" style={{ background: n.cor }}>
            <span className="retrato shrink-0"><Cavalo naipe={s} className="block h-[13vh] w-auto" /></span>
            <span className="flex min-w-0 flex-1 flex-col items-center justify-center text-center leading-none">
              <span className="block font-letreiro text-[clamp(1.1rem,min(1.65vw,3.2vh),2.1rem)]">{n.cavalo}</span>
              <span className="mt-1 block text-[clamp(1.6rem,4vh,2.8rem)]" aria-label={n.nome}>{n.g}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="painel tv-mini w-full rounded-2xl px-5 py-2"><Apostas pub={pub} g={g} act={act} /></div>
      <p className="tv-texto">Se o teu cavalo ganhar, distribuis a aposta. Se perder, {pub.seco ? 'fazes um desafio' : 'bebes a aposta'}.</p>
    </div>
  )

  const fim = chegou && g.winner !== null
  const quem = (s: number) => pub.players.filter(p => g.bets[p.id]?.suit === s)
  const lista = (ps: typeof pub.players) => ps.map(p => `${p.name}${pub.seco ? '' : ` (${goles(g.bets[p.id].sips)})`}`).join(', ')
  const titulo = fim ? `${naipes[g.winner!].cavalo} ganha a corrida!`
    : g.phase === 'fim' ? 'Está quase na meta!'
    : g.back !== null ? `${naipes[g.back].cavalo} tropeça e recua!`
    : g.last !== null ? `${naipes[g.last].cavalo} acelera!` : 'E partiram!'
  return (
    <div className="flex flex-col gap-[1.6vh]">
      <h2 className="frase-m">{titulo}</h2>
      <div className={`pista ${fim ? 'pista-parada' : ''} -mx-[clamp(1rem,3.2vw,4.5rem)]`}>
        {naipes.map((n, s) => (
          <div key={n.nome} className="flex h-[11.4vh]">
            <div className="faixa-relva relative min-w-0 flex-1">
              <div className="meta" aria-hidden="true" />
              <div className="absolute bottom-[4%] h-[118%]"
                style={{ aspectRatio: '250 / 172', left: `calc((100% - 19.6vh) * ${g.pos[s] / PISTA})`, transition: `left ${CHEGADA}ms ${g.phase === 'fim' ? 'linear' : 'ease-in-out'}`, zIndex: s + 1 }}>
                {!fim && <span className="poeira" aria-hidden="true"><i /><i /><i /></span>}
                <Cavalo naipe={s} correr={!fim} className={`h-full w-full ${fim && s === g.winner ? 'cv-vitoria' : ''}`} />
              </div>
            </div>
            <div className="flex w-[21vw] shrink-0 items-center gap-[0.8vw] border-b-2 border-botao bg-ameixa px-[1vw]">
              <span className="text-[5vh] leading-none" style={{ color: n.cor }} aria-label={n.nome}>{n.g}</span>
              <span className="min-w-0">
                <span className="block font-letreiro text-[clamp(1rem,min(1.7vw,3.2vh),2.1rem)] leading-tight" style={{ color: n.cor }}>{n.cavalo}</span>
                <span className="line-clamp-2 text-[clamp(0.8rem,min(1vw,2vh),1.2rem)] leading-tight">{quem(s).map(p => p.name).join(', ')}</span>
              </span>
            </div>
          </div>
        ))}
      </div>
      {fim && pub.players.length > 0 && <div className="painel tv-texto space-y-1 px-[1.4vw] py-[1.2vh]">
        <p><strong className="text-amarelo">Distribuem:</strong> {lista(quem(g.winner!)) || 'ninguém apostou no vencedor'}</p>
        <p><strong className="text-rubi">{pub.seco ? 'Fazem um desafio:' : 'Bebem:'}</strong> {lista(pub.players.filter(p => g.bets[p.id] && g.bets[p.id].suit !== g.winner)) || 'ninguém'}</p>
      </div>}
    </div>
  )
}
