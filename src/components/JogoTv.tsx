import type { Pub, PubGame } from '../engine/views'
import type { CardGame } from '../engine/types'
import {
  caosCartas, caosNome, desafioCartas, euNuncaCartas, factoCartas, goles, istoCartas, nivelNome, penalizar, provavelCartas, triviaCartas,
} from '../engine/decks'
import { jogos, regra, rondas } from '../lib/jogos'
import { Cavalos } from './Corrida'
import { ConfigPalavras, Niveis, Qr, Temporizador, type Act } from './Comuns'

type G<K> = Extract<PubGame, { kind: K }>
const Centro = ({ children }: { children: React.ReactNode }) => <div className="flex flex-col items-start gap-[3.2vh]">{children}</div>

function Carta({ pub, g, act }: { pub: Pub; g: CardGame; act: Act }) {
  const { index: i, revealed } = g
  let corpo: React.ReactNode
  let titulo = jogos[g.deck].nome
  if (g.deck === 'euNunca') {
    const c = euNuncaCartas[i]
    titulo += `, ${nivelNome[c.nivel].toLowerCase()}`
    corpo = <p className="frase">Eu nunca {c.texto}</p>
  } else if (g.deck === 'istoOuAquilo') {
    const [a, b] = istoCartas[i]
    corpo = (
      <div className="grid w-full grid-cols-1 items-stretch gap-[2vw] sm:grid-cols-2">
        <p className="frase-m grid min-h-[34vh] place-items-center bloco bg-amarelo p-[2.5vw] text-center">{a}</p>
        <p className="frase-m grid min-h-[34vh] place-items-center bloco bg-ciano p-[2.5vw] text-center">{b}</p>
      </div>
    )
  } else if (g.deck === 'maisProvavel') {
    corpo = <>
      <p className="frase">Quem é mais provável {provavelCartas[i]}?</p>
      {pub.timer && <Temporizador pub={pub} className="tv-texto w-full max-w-xl" />}
      {revealed && <p className="titulo text-[clamp(2.5rem,7vw,7rem)] leading-none text-amarelo">Apontem!</p>}
    </>
  } else if (g.deck === 'trivia') {
    const c = triviaCartas[i]
    corpo = <>
      <p className="frase-m">{c.p}</p>
      <ol className="grid w-full gap-[1.4vh] sm:grid-cols-2 sm:gap-x-[1.6vw]">
        {c.o.map((o, n) => {
          const certa = revealed && n === c.c
          return (
            <li key={o} className={`bloco tv-texto flex items-center gap-4 px-[1.4vw] py-[1.8vh] font-bold ${revealed && !certa ? 'opacity-30' : ''}`} style={{ background: ['#ffe600', '#00d9ff', '#ff9a1f', '#b6f500'][n] }}>
              <span className="font-letreiro text-[1.7em] leading-none">{n + 1}</span>
              <span className="flex-1">{o}</span>{certa && <span className="rounded-xl bg-ameixa px-[0.7em] py-[0.2em] text-claro">Certa</span>}
            </li>
          )
        })}
      </ol>
      {pub.timer ? <Temporizador pub={pub} className="tv-texto w-full" /> : null}
    </>
  } else if (g.deck === 'facto') {
    const c = factoCartas[i]
    corpo = <>
      <p className={revealed ? 'frase-m' : 'frase'}>{c.t}</p>
      {revealed && <div className="space-y-2">
        <p className={`bloco w-fit px-[0.35em] py-[0.12em] font-letreiro text-[clamp(2.5rem,6.5vw,6rem)] leading-tight ${c.v ? 'bg-lima' : 'bg-laranja'}`}>{c.v ? 'Verdade' : 'Treta'}</p>
        <p className="tv-texto max-w-[60ch]">{c.e}</p>
      </div>}
    </>
  } else {
    const c = caosCartas[i]
    const quem = pub.players.length ? pub.players[g.turn % pub.players.length] : null
    titulo = caosNome[c.tipo]
    corpo = <>
      {quem && <p className="tv-texto">{quem.avatar} {quem.name} tira a carta</p>}
      <p className="frase">{(pub.seco && c.seco) || penalizar(c.texto, pub.seco)}</p>
    </>
  }
  const texto = regra(g.deck, pub.seco)
  const mostraRegra = texto && (g.deck !== 'trivia' && g.deck !== 'facto' || revealed)
  return (
    <div className="space-y-[3.2vh]">
      <p className="tv-texto font-semibold">{titulo}</p>
      <div key={`${g.deck}-${g.n}-${i}`} className="vira space-y-[3.2vh]">{corpo}</div>
      {mostraRegra && <p className="regra tv-texto max-w-[60ch]">{texto}</p>}
      {pub.seco && g.deck !== 'istoOuAquilo' && <p className="tv-texto text-amarelo">Desafio: {desafioCartas[(i * 7 + g.n) % desafioCartas.length]}</p>}
      {g.id === 'euNunca' && <div className="tv-mini"><Niveis pub={pub} act={act} /></div>}
    </div>
  )
}

/** Barras por grupo, do primeiro ao último. */
function Placar({ g, campo }: { g: G<'palavras'>; campo: 'round' | 'total' }) {
  const max = Math.max(1, ...g.groups.map(x => x[campo]))
  const ordem = g.groups.map((x, i) => ({ i, v: x[campo] })).sort((a, b) => b.v - a.v || a.i - b.i)
  return (
    <ol className="painel tv-texto w-full max-w-6xl space-y-[1vh] px-[1.6vw] py-[2vh]">
      {ordem.map(({ i, v }) => (
        <li key={i} className="flex items-center gap-5">
          <span className="w-[5em] shrink-0 font-semibold">Grupo {i + 1}</span>
          <span className="h-[1.1em] flex-1"><span className={`block h-full rounded-md ${v === max ? 'bg-amarelo' : 'bg-roxo'}`} style={{ width: `${(100 * v) / max}%` }} /></span>
          <span className="w-[2em] text-right text-[1.3em] font-bold tabular-nums">{v}</span>
        </li>
      ))}
    </ol>
  )
}
function quemPerde(g: G<'palavras'>, campo: 'round' | 'total', seco: boolean, n: number) {
  const vs = g.groups.map(x => x[campo])
  const min = Math.min(...vs)
  if (min === Math.max(...vs)) return seco ? 'Empate: um desafio para todos.' : 'Empate: todos bebem 1 gole.'
  const ult = vs.flatMap((v, i) => (v === min ? [i + 1] : []))
  return `${ult.length > 1 ? `Os grupos ${ult.slice(0, -1).join(', ')} e ${ult.at(-1)}` : `O Grupo ${ult[0]}`} ${
    seco ? (ult.length > 1 ? 'fazem um desafio' : 'faz um desafio') : `${ult.length > 1 ? 'bebem' : 'bebe'} ${goles(n)}`}.`
}

function Palavras({ pub, g, room, act }: { pub: Pub; g: G<'palavras'>; room: string; act: Act }) {
  const r = rondas[g.round]
  const pessoa = (id: string) => pub.players.find(p => p.id === id)
  const colegas = g.groups[g.at]?.ids.filter(id => id !== g.performer?.id).map(id => pessoa(id)?.name).filter(Boolean).join(', ')
  if (g.phase === 'escrever') {
    const faltam = pub.players.filter(p => !g.submitted.includes(p.id))
    return (
      <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
        <Centro>
          <h2 className="frase-m">Lê o código e escreve {g.porPessoa === 1 ? '1 palavra' : `${g.porPessoa} palavras`}</h2>
          <p className="tv-texto max-w-[52ch]">Entra com o teu nome no telemóvel. Jogamos três rondas com as mesmas palavras: descrever, mímica e uma só palavra.</p>
          <div className="painel tv-mini px-6 py-5"><ConfigPalavras pub={pub} g={g} act={act} /></div>
          <p className="tv-texto"><strong className="text-amarelo">{g.submitted.length} de {pub.players.length} prontos, {g.escritas} palavras.</strong>{faltam.length > 0 && ` Faltam: ${faltam.map(p => p.name).join(', ')}`}</p>
        </Centro>
        <Qr room={room} papel="jogador" className="w-[min(50vh,80vw)]" />
      </div>
    )
  }
  if (g.phase === 'grupos') return (
    <Centro>
      <h2 className="frase-m">Os grupos</h2>
      <p className="tv-texto text-suave">Os nomes estão pela ordem em que cada um explica. Começa o Grupo 1.</p>
      <ol className="vira grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,13em),1fr))] gap-[1.2vw] tv-texto" key={g.groups.map(x => x.ids.join()).join()}>
        {g.groups.map((x, i) => (
          <li key={i} className="bloco px-[1.2vw] py-[1.8vh]" style={{ background: Object.values(jogos)[(i * 3 + 4) % 10].cor }}>
            <h3 className="font-letreiro text-[1.5em] leading-tight">Grupo {i + 1}</h3>
            <ol className="mt-1 list-inside list-decimal font-semibold marker:font-normal">{x.ids.map(id => <li key={id}>{pessoa(id)?.avatar} {pessoa(id)?.name}</li>)}</ol>
          </li>
        ))}
      </ol>
    </Centro>
  )
  if (g.phase === 'turno') return (
    <Centro>
      <p className="tv-texto font-semibold text-amarelo">Grupo {g.at + 1}, {r.nome.toLowerCase()}</p>
      <h2 className="frase">{g.performer?.avatar} {g.performer?.name}</h2>
      {colegas && <p className="tv-texto">Só adivinha quem é do grupo: {colegas}</p>}
      <Temporizador pub={pub} className="w-full text-[clamp(1.6rem,3.4vw,3.6rem)]" />
      <p className="tv-texto"><strong className="text-[1.6em] text-amarelo">{g.got}</strong> {g.got === 1 ? 'acertada' : 'acertadas'} neste turno, {g.left} por adivinhar</p>
    </Centro>
  )
  if (g.phase === 'pronto') return (
    <Centro>
      <p className="tv-texto text-suave">Ronda {g.round + 1} de 3, faltam {g.left} palavras</p>
      <h2 className="titulo text-[clamp(2.6rem,7vw,7rem)] leading-tight text-amarelo">{r.nome}</h2>
      <p className="tv-texto max-w-[50ch]">{r.regra}</p>
      <div className="space-y-2">
        <p className="frase-m">Grupo {g.at + 1}: explica {g.performer?.avatar} {g.performer?.name}</p>
        {colegas && <p className="tv-texto">Adivinha: {colegas}</p>}
      </div>
      <p className="tv-texto text-suave">{g.performer && !pub.online.includes(g.performer.id) ? 'Sem telemóvel ligado: usa "Sem telemóvel" ou o comando.' : 'Começa no teu telemóvel.'}</p>
    </Centro>
  )
  if (g.phase === 'fimTurno') return (
    <Centro>
      <h2 className="frase-m">Fim do turno do Grupo {g.at + 1}</h2>
      <p className="tv-texto max-w-[60ch]">{g.gotWords.length ? `Acertadas: ${g.gotWords.join(', ')}` : 'Nenhuma acertada desta vez.'}</p>
      <Placar g={g} campo="round" />
    </Centro>
  )
  const campo = g.phase === 'fim' ? 'total' : 'round'
  return (
    <Centro>
      <h2 className="frase-m">{g.phase === 'fim' ? 'Resultado das três rondas' : `Fim da ronda: ${r.nome.toLowerCase()}`}</h2>
      <Placar g={g} campo={campo} />
      <p className="regra tv-texto">{quemPerde(g, campo, pub.seco, g.phase === 'fim' ? 3 : 2)}</p>
    </Centro>
  )
}

function Impostor({ pub, g, room }: { pub: Pub; g: G<'impostor'>; room: string }) {
  const nome = (id: string) => { const p = pub.players.find(x => x.id === id); return p ? `${p.avatar} ${p.name}` : '' }
  const quantos = g.count === 1 ? 'Há 1 impostor' : `Há ${g.count} impostores`
  if (g.phase === 'ver') {
    const faltam = g.order.filter(id => !g.seen.includes(id))
    return (
      <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
        <Centro>
          <h2 className="frase">{quantos} nesta sala</h2>
          <p className="tv-texto max-w-[52ch]">Lê o código, entra com o teu nome e vê a palavra em segredo. Os impostores só sabem o tema: {g.tema.toLowerCase()}.</p>
          <p className="tv-texto"><strong className="text-amarelo">{g.seen.length} de {g.order.length} já viram.</strong>{faltam.length > 0 && ` Faltam: ${faltam.map(nome).join(', ')}`}</p>
        </Centro>
        <Qr room={room} papel="jogador" className="w-[min(50vh,80vw)]" />
      </div>
    )
  }
  if (g.phase === 'pistas') return (
    <Centro>
      <p className="tv-texto text-suave">Tema: {g.tema}</p>
      <h2 className="frase">{nome(g.order[g.at])}</h2>
      <p className="tv-texto">Diz uma pista de uma só palavra.</p>
      <ol className="painel tv-mini flex flex-wrap gap-x-5 gap-y-1 px-6 py-4">{g.order.map((id, i) => <li key={id} className={i === g.at ? 'font-semibold text-amarelo' : i < g.at ? 'text-suave line-through' : ''}>{nome(id)}</li>)}</ol>
    </Centro>
  )
  if (g.phase === 'discussao') return (
    <Centro>
      <h2 className="frase">Quem está a disfarçar?</h2>
      <p className="tv-texto">{quantos}. Discutam as pistas.</p>
      <Temporizador pub={pub} className="w-full text-[clamp(1.4rem,2.8vw,3rem)]" />
    </Centro>
  )
  if (g.phase === 'apontar') return <Centro><h2 className="frase">3, 2, 1, apontem para quem é impostor!</h2><p className="tv-texto">{g.count > 1 ? 'São apanhados os dois mais apontados.' : 'É apanhado o mais apontado.'}</p></Centro>
  return (
    <Centro>
      <p className="tv-texto">A palavra era</p>
      <p className="titulo text-[clamp(2.6rem,7vw,7rem)] leading-tight text-amarelo">{g.reveal?.palavra}</p>
      <p className="frase-m">{g.count > 1 ? 'Impostores: ' : 'Impostor: '}{g.reveal?.impostors.map(nome).join(' e ')}</p>
      <p className="tv-texto max-w-[56ch]">{pub.seco ? 'Impostor apanhado faz um desafio. Se algum escapou, o desafio é para o resto do grupo.' : 'Cada impostor apanhado bebe 3 goles. Se algum escapou, o resto do grupo bebe 1.'}</p>
    </Centro>
  )
}

export function JogoTv({ pub, act, room }: { pub: Pub; act: Act; room: string }) {
  const g = pub.game
  if (!g) return null
  if (g.kind === 'card') return <Carta pub={pub} g={g} act={act} />
  if (g.kind === 'cavalos') return <Cavalos pub={pub} g={g} act={act} />
  if (g.kind === 'palavras') return <Palavras pub={pub} g={g} room={room} act={act} />
  return <Impostor pub={pub} g={g} room={room} />
}
