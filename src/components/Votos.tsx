import { goles, istoCartas, provavelCartas } from '../engine/decks'
import type { Player } from '../engine/types'
import type { Pub, PubCard, Priv } from '../engine/views'
import { vibrar } from '../lib/util'
import { Temporizador, type Act } from './Comuns'
import { Parado } from './Parado'

export const juntar = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)
const castigo = (n: number, plural: boolean, seco: boolean) =>
  seco ? (plural ? 'fazem um desafio' : 'faz um desafio') : `${plural ? 'bebem' : 'bebe'} ${goles(n)}`

export function JaVotaram({ pub, g }: { pub: Pub; g: PubCard }) {
  if (!g.voted.length) return null
  const faltam = pub.players.filter(p => pub.online.includes(p.id) && !g.voted.includes(p.id))
  return <p className="tv-texto"><strong className="text-amarelo">{g.voted.length === 1 ? '1 pessoa já votou.' : `${g.voted.length} pessoas já votaram.`}</strong>
    {faltam.length > 0 && ` Faltam: ${juntar(faltam.map(p => p.name))}`}</p>
}

export function IstoTv({ pub, g }: { pub: Pub; g: PubCard }) {
  const lados = ['0', '1'].map(v => pub.players.filter(p => g.votes[p.id] === v))
  const mostra = g.revealed && lados[0].length + lados[1].length > 0
  const [a, b] = lados.map(x => x.length)
  const perde = a === b || !a || !b ? null : lados[a < b ? 0 : 1]
  return (
    <>
      <div className="grid w-full grid-cols-1 items-stretch gap-[2vw] sm:grid-cols-2">
        {istoCartas[g.index].map((texto, i) => (
          <div key={texto} className={`bloco flex min-h-[34vh] flex-col justify-center gap-[1.2vh] px-[1.4vw] py-[2vh] text-center ${i ? 'bg-ciano' : 'bg-amarelo'}`}>
            <p className="frase-m mx-auto" style={{ textShadow: 'none' }}>{texto}</p>
            {mostra && <>
              <p className="font-letreiro text-[clamp(1.8rem,5.5vh,4rem)] leading-none">{lados[i].length}</p>
              <ul className="flex flex-wrap justify-center gap-[0.35em] text-[clamp(0.85rem,min(1.4vw,2.6vh),1.6rem)]">
                {lados[i].map(p => <li key={p.id} className="rounded-xl bg-ameixa px-[0.6em] py-[0.1em] font-semibold text-claro">{p.avatar} {p.name}</li>)}
              </ul>
            </>}
          </div>
        ))}
      </div>
      {mostra && <p className="regra tv-texto max-w-[60ch]">{
        !perde ? (a !== b ? `Todos do mesmo lado? Que grupo aborrecido. Todos ${castigo(1, true, pub.seco)}.`
          : `Empate. Todos ${castigo(1, true, pub.seco)}.`)
          : `A minoria (${perde.length === 1 ? perde[0].name : `${perde.length} pessoas`}) ${castigo(1, false, pub.seco)}. Agora expliquem-se.`}</p>}
      <JaVotaramSe mostra={!g.revealed} pub={pub} g={g} />
    </>
  )
}
const JaVotaramSe = ({ mostra, ...p }: { mostra: boolean; pub: Pub; g: PubCard }) => (mostra ? <JaVotaram {...p} /> : null)

function contagem(pub: Pub, g: PubCard) {
  return pub.players.map(p => ({ p, de: pub.players.filter(x => g.votes[x.id] === p.id) }))
    .filter(x => x.de.length).sort((a, b) => b.de.length - a.de.length)
}

export function ProvavelTv({ pub, g }: { pub: Pub; g: PubCard }) {
  const linhas = contagem(pub, g)
  const mostra = g.revealed && linhas.length > 0
  const max = linhas[0]?.de.length ?? 0
  const topo = linhas.filter(l => l.de.length === max).map(l => l.p.name)
  return (
    <>
      <p className={mostra ? 'frase-m max-w-none!' : 'frase'}>Quem é mais provável {provavelCartas[g.index]}?</p>
      {mostra ? <>
        <ol className="painel tv-texto w-full space-y-[0.8vh] px-[1.6vw] py-[1.8vh]">
          {linhas.slice(0, 5).map(({ p, de }) => (
            <li key={p.id} className="flex items-center gap-[1.2vw]">
              <span className="w-[11.5em] shrink-0 truncate font-bold">{p.avatar} {p.name}</span>
              <span className="w-[20%] shrink-0"><span className={`block h-[1.1em] rounded-md ${de.length === max ? 'bg-amarelo' : 'bg-roxo'}`} style={{ width: `${(100 * de.length) / max}%` }} /></span>
              <span className="w-[1.4em] shrink-0 text-right text-[1.3em] font-bold leading-none tabular-nums">{de.length}</span>
              <span className="min-w-0 flex-1 truncate text-[0.8em] text-suave">{juntar(de.map(x => x.name))}</span>
            </li>
          ))}
        </ol>
        {linhas.length > 5 && <p className="tv-mini text-suave">Também com votos: {juntar(linhas.slice(5).map(l => l.p.name))}</p>}
        {pub.timer ? <Temporizador pub={pub} className="tv-texto w-full" />
          : <p className="regra tv-texto">{juntar(topo)} {castigo(2, topo.length > 1, pub.seco)}. {topo.length > 1 ? 'Defendam-se.' : 'Defende-te, se tiveres coragem.'}</p>}
      </> : <>
        {pub.timer && <Temporizador pub={pub} className="tv-texto w-full max-w-xl" />}
        {g.revealed && <p className="titulo text-[clamp(2.5rem,7vw,7rem)] leading-none text-amarelo">Apontem!</p>}
        {!g.revealed && <JaVotaram pub={pub} g={g} />}
      </>}
    </>
  )
}

/** No telemóvel: votar e, depois, ver no que deu. */
export function Votar({ pub, g, priv, act }: { pub: Pub; g: PubCard; priv: Priv; act: Act }) {
  const votar = (to: string) => { vibrar(30); act({ type: 'card.vote', playerId: priv.id, to }) }
  const isto = g.deck === 'istoOuAquilo'
  const opcoes = istoCartas[g.index]
  const nome = (x: string) => pub.players.find(p => p.id === x)?.name ?? ''
  if (g.revealed) {
    const contra = pub.players.filter((p: Player) => g.votes[p.id] === priv.id)
    const iguais = pub.players.filter(p => p.id !== priv.id && g.votes[p.id] === g.votes[priv.id])
    return (
      <div className="space-y-5">
        <div role="status" className="space-y-2">
          {isto
            ? <><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{priv.vote === null ? 'Não escolheste' : opcoes[+priv.vote]}</h2>
                {priv.vote !== null && <p className="text-lg">{iguais.length ? `Pensam como tu: ${juntar(iguais.map(p => p.name))}.` : 'Mais ninguém escolheu isto. Boa sorte a explicar.'}</p>}</>
            : <><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{contra.length ? `${contra.length === 1 ? '1 voto' : `${contra.length} votos`} em ti` : 'Desta escapaste'}</h2>
                {contra.length > 0 && <p className="text-lg">Culpa de {juntar(contra.map(p => p.name))}. Defende-te.</p>}</>}
        </div>
        <Parado pub={pub} id={priv.id} />
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold leading-snug">{isto ? 'O que preferes?' : `Quem é mais provável ${provavelCartas[g.index]}?`}</h2>
      {isto
        ? <div className="grid gap-3">{opcoes.map((o, i) => (
            <button key={o} aria-label={`Escolher ${o}`} aria-pressed={priv.vote === String(i)} onClick={() => votar(String(i))}
              className={`min-h-36 rounded-3xl border-4 p-4 font-letreiro text-3xl leading-tight text-ameixa ${i ? 'bg-ciano' : 'bg-amarelo'} ${priv.vote === String(i) ? 'border-claro' : 'border-transparent'} ${priv.vote !== null && priv.vote !== String(i) ? 'opacity-50' : ''}`}>{o}</button>))}</div>
        : <div className="grid grid-cols-2 gap-2">{pub.players.map(p => (
            <button key={p.id} aria-label={`Votar em ${p.name}`} aria-pressed={priv.vote === p.id} onClick={() => votar(p.id)}
              className={`btn min-h-14 justify-start ${priv.vote === p.id ? 'btn-amarelo' : ''}`}><span>{p.avatar}</span><span className="truncate">{p.id === priv.id ? 'Eu' : p.name}</span></button>))}</div>}
      <p className="text-suave" role="status">{priv.vote === null ? 'Ninguém vê o teu voto até todos votarem.' : `${isto ? 'Escolha feita' : `Votaste em ${priv.vote === priv.id ? 'ti' : nome(priv.vote)}`}. Podes mudar até aparecer na TV.`}</p>
    </div>
  )
}
