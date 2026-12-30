import { useEffect, useMemo, useState } from 'react'
import { aspetoDe } from '../engine/aspeto'
import { factoCartas, goles, istoCartas, textoProvavel } from '../engine/decks'
import type { Player } from '../engine/types'
import { apanhados } from '../engine/premios'
import type { Pub, PubCard, PubImpostor, Priv } from '../engine/views'
import { tocar } from '../lib/sound'
import { vibrar } from '../lib/util'
import { Cena3D } from './Cena3D'
import { Temporizador, type Act } from './Comuns'
import { usar3D } from './Vista3D'

export const juntar = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)
const castigo = (n: number, plural: boolean, seco: boolean) =>
  seco ? (plural ? 'fazem um desafio' : 'faz um desafio') : `${plural ? 'bebem' : 'bebe'} ${goles(n)}`

export function JaVotaram({ pub, g }: { pub: Pub; g: { voted: string[]; order?: string[] } }) {
  if (!g.voted.length) return null
  const faltam = pub.players.filter(p => pub.online.includes(p.id) && !pub.fora.includes(p.id) && !g.voted.includes(p.id) && (!g.order || g.order.includes(p.id)))
  return <p className="tv-texto"><strong className="text-amarelo">{g.voted.length === 1 ? '1 pessoa já votou.' : `${g.voted.length} pessoas já votaram.`}</strong>
    {faltam.length > 0 && ` ${faltam.length === 1 ? 'Falta' : 'Faltam'}: ${juntar(faltam.map(p => p.name))}`}</p>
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

type Linha = { p: Player; de: Player[] }
function contagem(pub: Pub, votou: (de: string, em: string) => boolean): Linha[] {
  return pub.players.map(p => ({ p, de: pub.players.filter(x => votou(x.id, p.id)) }))
    .filter(x => x.de.length).sort((a, b) => b.de.length - a.de.length)
}

function Contagem({ linhas, marca, quantas = 5 }: { linhas: Linha[]; marca?: string[]; quantas?: number }) {
  const max = linhas[0]?.de.length ?? 1
  return (
    <>
      <ol className="painel tv-texto w-full space-y-[0.8vh] px-[1.6vw] py-[1.8vh]">
        {linhas.slice(0, quantas).map(({ p, de }) => (
          <li key={p.id} className="flex items-center gap-[1.2vw]">
            <span className="w-[11.5em] shrink-0 truncate font-bold">{p.avatar} {p.name}</span>
            <span className="w-[20%] shrink-0"><span className={`block h-[1.1em] rounded-md ${(marca ? marca.includes(p.id) : de.length === max) ? 'bg-amarelo' : 'bg-roxo'}`} style={{ width: `${(100 * de.length) / max}%` }} /></span>
            <span className="w-[1.4em] shrink-0 text-right text-[1.3em] font-bold leading-none tabular-nums">{de.length}</span>
            <span className="min-w-0 flex-1 truncate text-[0.8em] text-suave">{juntar(de.map(x => x.name))}</span>
          </li>
        ))}
      </ol>
      {linhas.length > quantas && <p className="tv-mini text-suave">Também com votos: {juntar(linhas.slice(quantas).map(l => l.p.name))}</p>}
    </>
  )
}

/** Tempo entre votos, e o que demora tudo até se saber quem ganhou. Os telemóveis esperam o mesmo. */
const entreVotos = (n: number) => Math.min(650, Math.max(260, 5200 / n))
const suspense = (n: number) => 1200 + n * entreVotos(n) + 700
const COLUNAS = 6

function Podio({ pub, linhas, acabou }: { pub: Pub; linhas: Linha[]; acabou: () => void }) {
  const { sim, desistir } = usar3D()
  const [pronto, setPronto] = useState(false)
  const [n, setN] = useState(0)
  const [fim, setFim] = useState(false)
  const { gente, votos } = useMemo(() => {
    // as colunas ficam pela ordem do grupo, para não se adivinhar quem vai à frente
    const topo = linhas.slice(0, COLUNAS)
    const cols = pub.players.filter(p => topo.some(l => l.p.id === p.id))
    const votos = topo.flatMap(l => l.de.map(d => ({ avatar: d.avatar, de: d.id, em: cols.findIndex(p => p.id === l.p.id), r: Math.random() }))).sort((a, b) => a.r - b.r)
    // o último voto é sempre de quem ganha
    const lider = cols.findIndex(p => p.id === linhas[0].p.id), i = votos.findIndex(v => v.em === lider)
    votos.push(votos.splice(i, 1)[0])
    return { gente: cols.map(p => ({ id: p.id, nome: p.name, avatar: p.avatar, aspeto: aspetoDe(p) })), votos }
  }, [])
  const total = votos.length
  useEffect(() => {
    let k = 0, id: ReturnType<typeof setTimeout>
    const cai = () => {
      if (k < total) { setN(++k); setTimeout(() => tocar('ficha'), 400); id = setTimeout(cai, entreVotos(total)) }
      else id = setTimeout(() => { setFim(true); tocar('certo'); acabou() }, 700)
    }
    id = setTimeout(cai, 1200)
    return () => clearTimeout(id)
  }, [])
  const estado = useMemo(() => ({ gente, votos, n, fim }), [n, fim])
  const parcial = contagem(pub, (de, em) => votos.slice(0, n).some(v => v.de === de && gente[v.em].id === em))
  return <div className={`relative w-full ${sim ? (pub.seco ? 'h-[28vh]' : 'h-[32vh]') : 'min-h-[30vh]'}`}>
    {sim && <Cena3D perto={false} estado={estado} desistir={desistir} pronto={setPronto} className="absolute inset-0" criar={async o => new (await import('../mini3d/podio')).Podio3D(o, estado)} />}
    {!sim && <Contagem linhas={fim ? linhas : parcial} quantas={pub.seco ? 4 : 5} />}
    {sim && pronto && <p className="sr-only">{parcial.map(l => `${l.p.name}: ${l.de.length}`).join(', ')}</p>}
  </div>
}

export function ProvavelTv({ pub, g }: { pub: Pub; g: PubCard }) {
  const linhas = contagem(pub, (de, em) => g.votes[de] === em)
  const mostra = g.revealed && linhas.length > 0
  const [contado, setContado] = useState(false)
  useEffect(() => { if (!mostra) setContado(false) }, [mostra])
  const max = linhas[0]?.de.length ?? 0
  const topo = linhas.filter(l => l.de.length === max).map(l => l.p.name)
  return (
    <>
      <p className={`${mostra ? (textoProvavel(g).length > 60 ? 'titulo text-[clamp(1.3rem,min(2.7vw,4.8vh),3.4rem)] leading-tight' : 'frase-m max-w-none!') : (g.texto?.length ?? 0) > 60 ? 'frase-m' : 'frase'} [overflow-wrap:anywhere]`}>{textoProvavel(g)}</p>
      {mostra ? <>
        <Podio key={`${g.n}-${g.index}`} pub={pub} linhas={linhas} acabou={() => setContado(true)} />
        {!contado ? <p className="tv-texto font-semibold">Os votos estão a cair…</p> : pub.timer ? <Temporizador pub={pub} className="tv-texto w-full" />
          : g.roda ? <p className="regra tv-texto">{topo[0]} vai à roda dos castigos. Defende-te, se tiveres coragem.</p>
          : <p className="regra tv-texto">{juntar(topo)} {castigo(2, topo.length > 1, pub.seco)}. {topo.length > 1 ? 'Defendam-se.' : 'Defende-te, se tiveres coragem.'}</p>}
        {contado && !pub.timer && topo.length === 1 && <p className="tv-mini max-w-full truncate">Culpa de {juntar(linhas[0].de.map(x => x.name))}</p>}
      </> : <>
        {pub.timer && <Temporizador pub={pub} className="tv-texto w-full max-w-xl" />}
        {g.revealed && <p className="titulo text-[clamp(2.5rem,7vw,7rem)] leading-none text-amarelo">Apontem!</p>}
        {!g.revealed && <JaVotaram pub={pub} g={g} />}
      </>}
    </>
  )
}

export function FactoTv({ pub, g }: { pub: Pub; g: PubCard }) {
  const c = factoCartas[g.index]
  const votaram = pub.players.filter(p => g.votes[p.id] !== undefined)
  const errou = votaram.filter(p => (g.votes[p.id] === '1') !== c.v)
  return (
    <>
      <p className={g.revealed ? 'frase-m' : 'frase'}>{c.t}</p>
      {g.revealed ? <>
        <div className="space-y-2">
          <p className={`bloco w-fit px-[0.35em] py-[0.12em] font-letreiro text-[clamp(2.2rem,min(6vw,10vh),6rem)] leading-tight ${c.v ? 'bg-lima' : 'bg-laranja'}`}>{c.v ? 'Verdade' : 'Treta'}</p>
          <p className="tv-texto max-w-[60ch]">{c.e}</p>
        </div>
        {votaram.length > 0 && <p className="regra tv-texto">{
          !errou.length ? 'Ninguém caiu. Que grupo tão esperto.'
            : errou.length === votaram.length && errou.length > 1 ? `Caíram todos! Todos ${castigo(1, true, pub.seco)}.`
              : `${errou.length === 1 ? 'Caiu' : 'Caíram'} ${juntar(errou.map(p => p.name))}: ${castigo(1, errou.length > 1, pub.seco)}.`}</p>}
      </> : g.voted.length ? <JaVotaram pub={pub} g={g} /> : <p className="tv-texto">Verdade ou treta? Vota no telemóvel ou mostra o polegar para cima ou para baixo.</p>}
    </>
  )
}

/** Resultado do Impostor quando se votou nos telemóveis. */
export function ImpostorVotos({ pub, g }: { pub: Pub; g: PubImpostor }) {
  const maus = g.reveal?.impostors ?? []
  const presos = apanhados(g.votes, g.count)
  const nome = (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
  const caiu = maus.filter(id => presos.includes(id)).map(nome)
  const fugiu = maus.filter(id => !presos.includes(id)).map(nome)
  return (
    <>
      <Contagem linhas={contagem(pub, (de, em) => !!g.votes[de]?.includes(em))} marca={maus} />
      <p className="regra tv-texto">
        {caiu.length > 0 && `${juntar(caiu)} não ${caiu.length > 1 ? 'enganaram' : 'enganou'} ninguém e ${castigo(3, caiu.length > 1, pub.seco)}. `}
        {fugiu.length > 0 && `${juntar(fugiu)} ${fugiu.length > 1 ? 'escaparam' : 'escapou'}: o resto do grupo ${castigo(1, false, pub.seco)}.`}
      </p>
    </>
  )
}

export function VotarImpostor({ pub, g, priv, act }: { pub: Pub; g: PubImpostor; priv: Priv; act: Act }) {
  const meus = priv.impostor!.suspeitos
  const sou = priv.impostor!.souImpostor
  if (g.phase === 'revelado') {
    const maus = g.reveal?.impostors ?? []
    const certos = (g.votes[priv.id] ?? []).filter(id => maus.includes(id)).length
    const votaram = Object.keys(g.votes).length > 0
    const escapei = !apanhados(g.votes, g.count).includes(priv.id)
    return (
      <div className="space-y-5">
        <h2 role="status" className="font-letreiro text-3xl leading-tight text-amarelo">{
          !votaram ? 'Olha para a TV' : sou ? (escapei ? 'Escapaste! Que cara de pau.' : 'Apanharam-te em flagrante') : !g.votes[priv.id] ? 'Não votaste' : certos ? 'Tens faro de detetive' : 'Acusaste gente inocente'}</h2>
      </div>
    )
  }
  const faltam = g.count - meus.length
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold leading-snug">{g.count > 1 ? `Quem são os ${g.count} impostores?` : 'Quem é o impostor?'}</h2>
      <div className="grid grid-cols-2 gap-2">{pub.players.filter(p => p.id !== priv.id && g.order.includes(p.id)).map(p => (
        <button key={p.id} aria-label={`Votar em ${p.name}`} aria-pressed={meus.includes(p.id)} onClick={() => { vibrar(30); act({ type: 'imp.vote', playerId: priv.id, to: p.id }) }}
          className={`btn min-h-14 justify-start ${meus.includes(p.id) ? 'btn-amarelo' : ''}`}><span>{p.avatar}</span><span className="truncate">{p.name}</span></button>))}</div>
      <p className="text-suave" role="status">{faltam > 0 ? `Escolhe ${meus.length ? 'mais ' : ''}${faltam}. Ninguém vê o teu voto até todos votarem.` : 'Voto feito. Podes mudar até aparecer na TV.'}</p>
    </div>
  )
}

/** No telemóvel: votar e, depois, ver no que deu. */
export function Votar({ pub, g, priv, act }: { pub: Pub; g: PubCard; priv: Priv; act: Act }) {
  const votar = (to: string) => { vibrar(30); act({ type: 'card.vote', playerId: priv.id, to }) }
  const facto = g.deck === 'facto'
  const isto = g.deck === 'istoOuAquilo' || facto
  const opcoes = facto ? ['Treta', 'Verdade'] : istoCartas[g.index]
  const nome = (x: string) => pub.players.find(p => p.id === x)?.name ?? ''
  // no Mais Provável, o telemóvel não estraga o suspense da TV
  const espera = g.revealed && g.deck === 'maisProvavel' && g.voted.length > 0
  const [contado, setContado] = useState(false)
  useEffect(() => {
    if (!espera) return setContado(false)
    const id = setTimeout(() => setContado(true), suspense(g.voted.length))
    return () => clearTimeout(id)
  }, [espera, g.n])
  if (espera && !contado) return <h2 role="status" className="font-letreiro text-3xl leading-tight text-amarelo">Olha para a TV: os votos estão a cair</h2>
  if (g.revealed) {
    const contra = pub.players.filter((p: Player) => g.votes[p.id] === priv.id)
    const iguais = pub.players.filter(p => p.id !== priv.id && g.votes[p.id] === g.votes[priv.id])
    return (
      <div className="space-y-5">
        <div role="status" className="space-y-2">
          {facto
            ? <h2 className="font-letreiro text-3xl leading-tight text-amarelo">{priv.vote === null ? 'Não votaste' : (priv.vote === '1') === factoCartas[g.index].v ? 'Acertaste' : 'Caíste que nem um pato'}</h2>
            : isto
            ? <><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{priv.vote === null ? 'Não escolheste' : opcoes[+priv.vote]}</h2>
                {priv.vote !== null && <p className="text-lg">{iguais.length ? `Pensam como tu: ${juntar(iguais.map(p => p.name))}.` : 'Mais ninguém escolheu isto. Boa sorte a explicar.'}</p>}</>
            : <><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{contra.length ? `${contra.length === 1 ? '1 voto' : `${contra.length} votos`} em ti` : 'Desta escapaste'}</h2>
                {contra.length > 0 && <p className="text-lg">Culpa de {juntar(contra.map(p => p.name))}. Defende-te.</p>}</>}
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold leading-snug [overflow-wrap:anywhere]">{facto ? factoCartas[g.index].t : isto ? 'O que preferes?' : textoProvavel(g)}</h2>
      {isto
        ? <div className="grid gap-3">{opcoes.map((o, i) => (
            <button key={o} aria-label={`Escolher ${o}`} aria-pressed={priv.vote === String(i)} onClick={() => votar(String(i))}
              className={`min-h-36 rounded-3xl border-4 p-4 font-letreiro text-3xl leading-tight text-ameixa ${facto ? (i ? 'bg-lima' : 'bg-laranja') : i ? 'bg-ciano' : 'bg-amarelo'} ${priv.vote === String(i) ? 'border-claro' : 'border-transparent'} ${priv.vote !== null && priv.vote !== String(i) ? 'opacity-50' : ''}`}>{o}</button>))}</div>
        : <div className="grid grid-cols-2 gap-2">{pub.players.map(p => (
            <button key={p.id} aria-label={`Votar em ${p.name}`} aria-pressed={priv.vote === p.id} onClick={() => votar(p.id)}
              className={`btn min-h-14 justify-start ${priv.vote === p.id ? 'btn-amarelo' : ''}`}><span>{p.avatar}</span><span className="truncate">{p.id === priv.id ? 'Eu' : p.name}</span></button>))}</div>}
      <p className="text-suave" role="status">{priv.vote === null ? 'Ninguém vê o teu voto até todos votarem.' : `${isto ? 'Escolha feita' : `Votaste em ${priv.vote === priv.id ? 'ti' : nome(priv.vote)}`}. Podes mudar até aparecer na TV.`}</p>
    </div>
  )
}
