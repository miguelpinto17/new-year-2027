import { useEffect, useState } from 'react'
import type { Pub, PubGame } from '../engine/views'
import type { Suit } from '../engine/types'
import { goles } from '../engine/decks'
import { PISTA } from '../engine/reducer'
import { naipes } from '../lib/jogos'
import { vibrar } from '../lib/util'
import r0 from '../assets/cavalo0.webp'
import r1 from '../assets/cavalo1.webp'
import r2 from '../assets/cavalo2.webp'
import r3 from '../assets/cavalo3.webp'
import { Cavalo } from './Cavalo'
import { Apostas, type Act } from './Comuns'
import { useContador } from './GrupoJogo'
import { Vista3D, preparar3D, usar3D } from './Vista3D'

const RETRATOS = [r0, r1, r2, r3]
type Jogo = Extract<PubGame, { kind: 'cavalos' }>

export function useChegada(fase: Jogo['phase']) {
  // O motor decide o vencedor na última carta; o ecrã só o diz quando ele cruza a meta.
  const [chegou, setChegou] = useState(fase === 'fim')
  useEffect(() => {
    if (fase !== 'fim') return setChegou(false)
    const id = setTimeout(() => setChegou(true), CHEGADA)
    return () => clearTimeout(id)
  }, [fase])
  return chegou
}

/** Tempo que o vencedor leva a cruzar a meta depois da última carta. */
export const CHEGADA = 2600

/** O que o locutor diz quando um cavalo avança. */
function relato(pos: number[], s: number) {
  const nome = naipes[s].cavalo
  const melhorDosOutros = Math.max(...pos.filter((_, i) => i !== s))
  const avanco = pos[s] - melhorDosOutros
  if (avanco > 0 && pos[s] >= PISTA - 3) return `${nome} já vê a meta!`
  if (avanco === 1) return `${nome} passa para a frente!`
  if (avanco > 1) return `${nome} está a fugir a todos!`
  if (avanco === 0) return `${nome} apanha o primeiro!`
  return avanco <= -4 ? `${nome} ainda não desistiu!` : `${nome} acelera!`
}

export function Cavalos(p: { pub: Pub; g: Jogo; act: Act }) {
  const { sim, desistir, tentar } = usar3D()
  const [pronto, setPronto] = useState(false)
  const apostas = p.g.phase === 'apostas'
  useEffect(() => { if (apostas) tentar() }, [apostas])
  return <>
    {sim && <Vista3D g={p.g} meu={null} chegada={CHEGADA} desistir={desistir} pronto={setPronto} className="fixed inset-0 -z-10" />}
    {sim && pronto && p.g.phase !== 'apostas' ? <Transmissao pub={p.pub} g={p.g} /> : <Quadro {...p} />}
  </>
}

const apostadores = (pub: Pub, g: Jogo, s: number) => pub.players.filter(p => g.bets[p.id]?.suit === s)
const comGoles = (pub: Pub, g: Jogo, ps: Pub['players']) => ps.map(p => `${p.name}${pub.seco ? '' : ` (${goles(g.bets[p.id].sips)})`}`).join(', ')
function tituloDa(g: Jogo, fim: boolean) {
  return fim ? `${naipes[g.winner!].cavalo} ganha a corrida!`
    : g.phase === 'fim' ? 'Está quase na meta!'
    : g.impulso && g.last === g.impulso.suit && g.feitos === g.impulso.n + 1 ? `Os toques empurram o ${naipes[g.last].cavalo}!`
    : g.back !== null ? `${naipes[g.back].cavalo} tropeça e recua!`
    : g.last !== null ? relato(g.pos, g.last) : 'E partiram!'
}
function Desfecho({ pub, g }: { pub: Pub; g: Jogo }) {
  if (!pub.players.length) return null
  return (
    <div className="painel tv-texto space-y-1 px-[1.4vw] py-[1.2vh]">
      <p><strong className="text-amarelo">Distribuem:</strong> {comGoles(pub, g, apostadores(pub, g, g.winner!)) || 'ninguém apostou no vencedor'}</p>
      <p><strong className="text-rubi">{pub.seco ? 'Fazem um desafio:' : 'Bebem:'}</strong> {comGoles(pub, g, pub.players.filter(p => g.bets[p.id] && g.bets[p.id].suit !== g.winner)) || 'ninguém'}</p>
    </div>
  )
}

/** Por cima da corrida em 3D: o relato em cima, a classificação em baixo. */
function Transmissao({ pub, g }: { pub: Pub; g: Jogo }) {
  const fim = useChegada(g.phase) && g.winner !== null
  return (
    <div className="flex flex-1 flex-col justify-between gap-[2vh]">
      <h2 className="self-start rounded-2xl bg-ameixa/85 px-[0.7em] py-[0.25em] font-letreiro text-[clamp(1.3rem,min(3vw,5.4vh),3.6rem)] leading-tight text-amarelo">{tituloDa(g, fim)}</h2>
      {fim ? <Desfecho pub={pub} g={g} /> : (
        <ul className="grid grid-cols-4 gap-[0.8vw]">
          {naipes.map((n, s) => {
            const lugar = 1 + g.pos.filter(p => p > g.pos[s]).length
            return (
              <li key={n.nome} className="min-w-0 rounded-2xl bg-ameixa/85 px-[0.9vw] py-[1vh]">
                <p className="flex items-baseline gap-[0.5vw] font-letreiro text-[clamp(1rem,min(1.7vw,3.2vh),2.1rem)] leading-tight" style={{ color: n.cor }}><span className="font-sans" aria-label={n.nome}>{n.g}</span><span className="truncate">{n.cavalo}</span><span className="ml-auto shrink-0">{lugar}.º</span></p>
                <div className="my-[0.6vh] h-[1vh] overflow-hidden rounded-full bg-botao"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(g.pos[s] / PISTA) * 100}%`, background: n.cor }} /></div>
                <p className="line-clamp-2 min-h-[2.5em] text-[clamp(0.85rem,min(1.05vw,2.1vh),1.3rem)] leading-tight">{apostadores(pub, g, s).map(p => p.name).join(', ')}</p>
              </li>)
          })}
        </ul>
      )}
    </div>
  )
}

/** Apostas e, quando não há 3D, a corrida desenhada. */
function Quadro({ pub, g, act }: { pub: Pub; g: Jogo; act: Act }) {
  const chegou = useChegada(g.phase)
  const apostaram = pub.players.filter(p => g.bets[p.id]).length

  if (g.phase === 'apostas') return (
    <div className="flex flex-col gap-[1.6vh]">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h2 className="frase-m">Em que cavalo apostas?</h2>
        {pub.players.length > 0 && <p className="tv-mini rounded-xl bg-ameixa px-4 py-2 font-semibold">{apostaram === pub.players.length ? 'Já todos apostaram' : `${apostaram} de ${pub.players.length} já apostaram`}</p>}
      </div>
      <ul className="grid grid-cols-2 gap-[1vw] lg:grid-cols-4">
        {naipes.map((n, s) => (
          <li key={n.nome} className="bloco flex items-stretch overflow-hidden" style={{ background: n.cor }}>
            <img src={RETRATOS[s]} alt="" className="block h-[14vh] w-1/2 shrink-0 object-cover" />
            <span className="flex min-w-0 flex-1 flex-col items-center justify-center text-center leading-none">
              <span className="block font-letreiro text-[clamp(1.1rem,min(1.65vw,3.2vh),2.1rem)]">{n.cavalo}</span>
              <span className="mt-1 block text-[clamp(1.6rem,4vh,2.8rem)]" aria-label={n.nome}>{n.g}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="painel tv-mini w-full rounded-2xl px-5 py-2"><Apostas pub={pub} g={g} act={act} /></div>
      <p className="tv-texto">{pub.online.length > 0 && 'Aposta no teu telemóvel. '}Se o teu cavalo ganhar, {pub.seco ? 'escolhes quem faz um desafio' : 'distribuis os goles que apostaste'}. Se perder, {pub.seco ? 'fazes tu um desafio' : 'és tu que os bebes'}. Durante a corrida, toca no telemóvel para o empurrares.</p>
    </div>
  )

  const fim = chegou && g.winner !== null
  const quem = (s: number) => apostadores(pub, g, s)
  return (
    <div className="flex flex-col gap-[1.6vh]">
      <h2 className="frase-m">{tituloDa(g, fim)}</h2>
      <div className={`pista ${fim ? 'pista-parada' : ''} -mx-[clamp(1rem,3.2vw,4.5rem)]`}>
        {naipes.map((n, s) => (
          <div key={n.nome} className="flex h-[11.4vh]">
            <div className="faixa-relva relative min-w-0 flex-1">
              <div className="meta" aria-hidden="true" />
              <div className="absolute bottom-[4%] h-[118%]"
                style={{ aspectRatio: '250 / 172', left: `calc((100% - 19.6vh) * ${g.pos[s] / PISTA})`, transition: `left ${g.phase === 'fim' ? CHEGADA : 1100}ms ${g.phase === 'fim' ? 'linear' : 'ease-in-out'}`, zIndex: s + 1 }}>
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
      {fim && <Desfecho pub={pub} g={g} />}
    </div>
  )
}

/** No telemóvel de cada um: escolher o cavalo e, depois, seguir a sua corrida. */
export function MinhaAposta({ pub, g, id, act, toques }: { pub: Pub; g: Jogo; id: string; act: Act; toques: (v: number) => void }) {
  const { total } = useContador(toques, g.phase === 'corrida')
  const chegou = useChegada(g.phase)
  const b = g.bets[id]
  const { sim, consegue, desistir, tentar, mudar } = usar3D()
  const [pronto, setPronto] = useState(false)
  const apostas = g.phase === 'apostas'
  useEffect(() => { if (apostas) { tentar(); preparar3D() } }, [apostas])
  if (apostas) return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Escolhe o teu cavalo</h2>
      <div className="grid grid-cols-2 gap-3">
        {naipes.map((n, s) => (
          <button key={n.nome} aria-pressed={b?.suit === s} aria-label={`Apostar em ${n.cavalo}, ${n.nome}`}
            onClick={() => act({ type: 'bet', playerId: id, bet: { suit: s as Suit, sips: b?.sips ?? 2 } })}
            className={`overflow-hidden rounded-2xl border-4 text-ameixa transition-opacity ${b?.suit === s ? 'border-claro' : 'border-transparent'} ${b && b.suit !== s ? 'opacity-50' : ''}`} style={{ background: n.cor }}>
            <img src={RETRATOS[s]} alt="" className="block aspect-[3/2] w-full object-cover" />
            <span className="block px-1 py-2 font-letreiro text-xl leading-none">{n.cavalo} <span className="font-sans">{n.g}</span></span>
          </button>
        ))}
      </div>
      {b && !pub.seco && (
        <fieldset className="space-y-2">
          <legend className="text-lg font-semibold">Quantos goles apostas?</legend>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={b.sips === n} className={`btn min-h-14 px-0 text-xl ${b.sips === n ? 'btn-amarelo' : ''}`}
              onClick={() => act({ type: 'bet', playerId: id, bet: { ...b, sips: n } })}>{n}</button>)}
          </div>
        </fieldset>
      )}
      <p className="text-suave">{b ? 'Aposta feita. Podes mudar até à partida.' : 'Se o teu cavalo ganhar, mandas tu. Se perder, pagas tu.'}</p>
    </div>
  )
  if (!b) return (
    <div className="space-y-2">
      <h2 className="text-2xl font-semibold">Não apostaste nesta corrida</h2>
      <p className="text-suave">Olha para a TV e grita à vontade. Na próxima escolhes um cavalo.</p>
    </div>
  )
  const n = naipes[b.suit]
  const lugar = 1 + g.pos.filter(p => p > g.pos[b.suit]).length
  const fim = chegou && g.winner !== null
  const ganhou = g.winner === b.suit
  return (
    <div className="space-y-4 text-center">
      {sim && <div className={pronto ? 'relative -mx-4 -mt-4 h-[clamp(12rem,44dvh,32rem)] overflow-hidden bg-botao' : 'pointer-events-none absolute h-60 w-full opacity-0'} role="img" aria-label={`A corrida vista de cima do ${n.cavalo}`}>
        <Vista3D g={g} meu={b.suit} chegada={CHEGADA} desistir={desistir} pronto={setPronto} className="absolute inset-0" />
        {!fim && <p className="absolute top-3 left-3 rounded-xl px-3 py-1 font-letreiro text-xl text-ameixa" style={{ background: n.cor }}>{n.cavalo} {n.g}</p>}
        {g.phase === 'corrida' && g.feitos < 9 && <p className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-xl bg-ameixa/80 px-3 py-1 font-semibold">Arrasta o dedo para olhares à volta</p>}
      </div>}
      {!(sim && pronto) && <div className="overflow-hidden rounded-3xl text-ameixa" style={{ background: n.cor }}>
        <span className="retrato block"><Cavalo naipe={b.suit} correr={!fim} className={`mx-auto block h-44 w-auto max-w-full ${fim && ganhou ? 'cv-vitoria' : ''}`} /></span>
        <span className="block py-3 font-letreiro text-3xl leading-none">{n.cavalo}</span>
      </div>}
      {fim
        ? <div role="status" className="space-y-1">
            <p className="font-letreiro text-4xl text-amarelo">{ganhou ? 'Ganhaste!' : 'Perdeste!'}</p>
            <p className="text-xl">{pub.seco ? (ganhou ? 'Escolhe quem faz um desafio.' : 'Fazes um desafio.') : ganhou ? `Distribui ${goles(b.sips)}.` : `Bebes ${goles(b.sips)}.`}</p>
          </div>
        : <div className="space-y-1">
            <p className="font-letreiro text-4xl text-amarelo">{g.phase === 'fim' ? 'Quase na meta!' : `Vai em ${lugar}.º lugar`}</p>
            {g.phase === 'corrida' ? <button aria-label={`Puxar pelo ${n.cavalo}`} className="janela min-h-24 w-full touch-none rounded-3xl border-4 border-ameixa px-3 font-letreiro text-2xl text-ameixa active:scale-[0.98]" style={{ background: n.cor }}
              onPointerDown={() => { total.current++; vibrar(8) }} onContextMenu={e => e.preventDefault()}>Toca sem parar para o empurrar!</button> : <p className="text-xl">Grita por ele!</p>}
          </div>}
      {consegue && !fim && <button className="min-h-11 px-3 text-suave underline" onClick={() => mudar(!sim)}>{sim ? 'Ver sem 3D' : 'Ver em 3D'}</button>}
    </div>
  )
}
