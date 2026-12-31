import type { Pub, PubCard, PubGame } from '../engine/views'
import {
  desafioCartas, euNuncaCartas, goles, nivelNome, textoEuNunca,
} from '../engine/decks'
import { jogos, regra, rondas } from '../lib/jogos'
import { Cavalos } from './Corrida'
import { FrasesTv } from './Caixa'
import { ArenaTv } from './ArenaJogo'
import { GrupoTv } from './GrupoJogo'
import { ComGrupo } from './ComGrupo'
import { juntar } from './Votos'
import { bebem, degraus, FinalPodio } from './Final'
import { ConhecerTv } from './Conhecer'
import { QuizTv } from './Quiz'
import { TorneioTv } from './Torneio'
import { PremiosTv } from './Premios'
import { PrevisoesTv } from './Previsoes'
import { FactoTv, ImpostorVotos, IstoTv, JaVotaram, ProvavelTv } from './Votos'
import { ConfigPalavras, Niveis, Qr, Temporizador, type Act } from './Comuns'

type G<K> = Extract<PubGame, { kind: K }>
const Centro = ({ children }: { children: React.ReactNode }) => <div className="coluna flex flex-col items-start gap-[3.2vh]">{children}</div>

function Carta({ pub, g, act }: { pub: Pub; g: PubCard; act: Act }) {
  const { index: i, revealed } = g
  let corpo: React.ReactNode
  let titulo = jogos[g.deck].nome
  if (g.deck === 'euNunca') {
    if (!g.texto) titulo += `, ${nivelNome[euNuncaCartas[i].nivel].toLowerCase()}`
    corpo = <p className={`${(g.texto?.length ?? 0) > 60 ? 'frase-m' : 'frase'} [overflow-wrap:anywhere]`}>{textoEuNunca(g)}</p>
  } else if (g.deck === 'istoOuAquilo') corpo = <IstoTv pub={pub} g={g} />
  else if (g.deck === 'maisProvavel') corpo = <ProvavelTv pub={pub} g={g} />
  else corpo = <FactoTv pub={pub} g={g} />
  const texto = regra(g.deck, pub.seco)
  const comVotos = g.revealed && g.voted.length > 0
  const mostraRegra = g.deck === 'facto' ? revealed && !comVotos : !comVotos
  return (
    <div className="coluna space-y-[3.2vh]">
      <p className="tv-texto flex flex-wrap items-center gap-x-[0.8em] gap-y-2 font-semibold">{titulo}{g.texto && <span className="bloco bg-ciano px-[0.6em] py-[0.15em]">Escrita por alguém desta sala</span>}</p>
      <div key={`${g.deck}-${g.n}-${i}`} className="coluna vira space-y-[3.2vh]">{corpo}</div>
      {mostraRegra && <div className="flex flex-wrap items-center gap-x-[1.4vw] gap-y-[1.6vh]"><p className="regra tv-texto max-w-[60ch]">{texto}</p>{g.id === 'euNunca' && <div className="tv-mini"><Niveis pub={pub} act={act} /></div>}</div>}
      {pub.seco && (g.deck !== 'istoOuAquilo' || comVotos) && <p className="tv-texto text-amarelo">Desafio: {desafioCartas[(i * 7 + g.n) % desafioCartas.length]}</p>}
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
          {jogou(g.groups[i], campo) ? <span className="w-[2em] text-right text-[1.3em] font-bold tabular-nums">{v}</span> : <span className="shrink-0 text-suave">{g.phase === 'fimTurno' ? 'Ainda não jogou' : 'Não jogou'}</span>}
        </li>
      ))}
    </ol>
  )
}
/** As palavras podem acabar antes de todos terem a sua vez: quem não jogou não bebe. */
const jogou = (x: G<'palavras'>['groups'][number], campo: 'round' | 'total') => (campo === 'round' ? x.vezes !== 0 && x.vezes !== undefined : x.turn > 0)
function quemPerde(g: G<'palavras'>, campo: 'round' | 'total', seco: boolean, n: number) {
  const todos = g.groups.map(x => (jogou(x, campo) ? x[campo] : null)), vs = todos.filter(v => v !== null)
  if (vs.length < 2) return 'Só jogou um grupo. Desta vez, ninguém paga.'
  const min = Math.min(...vs)
  if (min === Math.max(...vs)) return vs.length < todos.length ? 'Empate entre quem jogou. Ninguém paga.' : seco ? 'Empate: um desafio para todos.' : 'Empate: todos bebem 1 gole.'
  const ult = todos.flatMap((v, i) => (v === min ? [i + 1] : []))
  return `${ult.length > 1 ? `Os grupos ${ult.slice(0, -1).join(', ')} e ${ult.at(-1)}` : `O Grupo ${ult[0]}`} ${
    seco ? (ult.length > 1 ? 'fazem um desafio' : 'faz um desafio') : `${ult.length > 1 ? 'bebem' : 'bebe'} ${goles(n)}`}.`
}

function Palavras({ pub, g, room, act }: { pub: Pub; g: G<'palavras'>; room: string; act: Act }) {
  const r = rondas[g.round]
  const pessoa = (id: string) => pub.players.find(p => p.id === id)
  const colegas = g.groups[g.at]?.ids.filter(id => id !== g.performer?.id).map(id => pessoa(id)?.name).filter(Boolean).join(', ')
  if (g.phase === 'escrever') {
    const faltam = pub.players.filter(p => !g.submitted.includes(p.id) && !pub.fora.includes(p.id))
    return (
      <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
        <Centro>
          <h2 className="frase-m">Lê o código e escreve {g.porPessoa === 1 ? '1 palavra' : `${g.porPessoa} palavras`}</h2>
          <p className="tv-texto max-w-[52ch]">Entra com o teu nome no telemóvel. Jogamos três rondas com as mesmas palavras: descrição, mímica e uma só palavra.</p>
          <div className="painel tv-mini px-6 py-5"><ConfigPalavras pub={pub} g={g} act={act} /></div>
          <p className="tv-texto"><strong className="text-amarelo">{g.submitted.length} de {faltam.length + g.submitted.length} prontos, {g.escritas === 1 ? '1 palavra' : `${g.escritas} palavras`}.</strong>{faltam.length > 0 && ` ${faltam.length === 1 ? 'Falta' : 'Faltam'}: ${faltam.map(p => p.name).join(', ')}`}</p>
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
          <li key={i} className="bloco px-[1.2vw] py-[1.8vh]" style={{ background: Object.values(jogos)[(i * 2 + 4) % 9].cor }}>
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
      <p className="tv-texto text-suave">Ronda {g.round + 1} de 3, {g.left === 1 ? 'falta 1 palavra' : `faltam ${g.left} palavras`}</p>
      <h2 className="titulo text-[clamp(2.6rem,7vw,7rem)] leading-tight text-amarelo">{r.nome}</h2>
      <p className="tv-texto max-w-[50ch]">{r.regra}</p>
      <div className="space-y-2">
        <p className="frase-m">Grupo {g.at + 1}: explica {g.performer?.avatar} {g.performer?.name}</p>
        {colegas && <p className="tv-texto">{colegas.includes(',') ? 'Adivinham' : 'Adivinha'}: {colegas}</p>}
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
  if (g.phase === 'fim') {
    const jogaram = g.groups.filter(x => jogou(x, 'total')), vs = jogaram.map(x => x.total), max = Math.max(...vs), min = Math.min(...vs), empate = vs.length < 2 || max === min
    const quais = (v: number) => g.groups.flatMap((x, i) => (jogou(x, 'total') && x.total === v ? [i + 1] : [])), nomes = (v: number) => juntar(jogaram.filter(x => x.total === v).flatMap(x => x.ids).flatMap(id => pessoa(id)?.name ?? []))
    const ganha = quais(max)
    return (
      <FinalPodio pub={pub} titulo={vs.length < 2 ? 'Só jogou um grupo' : empate ? 'Empate geral!' : `${ganha.length > 1 ? `Os grupos ${juntar(ganha.map(String))} ganham` : `O Grupo ${ganha[0]} ganha`} com ${max} ${max === 1 ? 'palavra' : 'palavras'}!`}
        lugares={empate ? [] : degraus(jogaram.flatMap(x => x.ids.map(id => ({ id, v: x.total }))))} contas={vs.length < 2 ? [{ faz: 'Ninguém paga', quem: '' }] : empate ? [vs.length < g.groups.length ? { faz: 'Ninguém paga', quem: '' } : bebem('Todos, porque houve empate', 1, true, pub.seco)] : [bebem(nomes(min), 3, true, pub.seco)]}><Placar g={g} campo="total" /></FinalPodio>
    )
  }
  return (
    <Centro>
      <h2 className="frase-m">Fim da ronda: {r.nome.toLowerCase()}</h2>
      <Placar g={g} campo="round" />
      <p className="regra tv-texto">{quemPerde(g, 'round', pub.seco, 2)}</p>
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
          <p className="tv-texto"><strong className="text-amarelo">{g.seen.length} de {g.order.length} já viram.</strong>{faltam.length > 0 && ` ${faltam.length === 1 ? 'Falta' : 'Faltam'}: ${faltam.map(nome).join(', ')}`}</p>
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
  if (g.phase === 'apontar') return <Centro><h2 className="frase">{g.count > 1 ? 'Quem são os impostores?' : 'Quem é o impostor?'}</h2><p className="tv-texto">{g.count > 1 ? 'Escolham dois suspeitos no telemóvel. São apanhados os dois mais votados.' : 'Votem no telemóvel. É apanhado o mais votado.'} Um empate salva os empatados.</p><JaVotaram pub={pub} g={g} /></Centro>
  if (Object.keys(g.votes).length) return (
    <Centro>
      <p className="frase-m max-w-none!">A palavra era <span className="text-amarelo">{g.reveal?.palavra}</span></p>
      <p className="tv-texto font-semibold">{g.count > 1 ? 'Impostores: ' : 'Impostor: '}{g.reveal?.impostors.map(id => { const n = Object.values(g.votes).filter(v => v.includes(id)).length; return `${nome(id)} (${n === 1 ? '1 voto' : `${n} votos`})` }).join(' e ')}</p>
      <ImpostorVotos pub={pub} g={g} />
    </Centro>
  )
  return (
    <Centro>
      <p className="tv-texto">A palavra era</p>
      <p className="titulo text-[clamp(2.6rem,7vw,7rem)] leading-tight text-amarelo">{g.reveal?.palavra}</p>
      <p className="frase-m">{g.count > 1 ? 'Impostores: ' : 'Impostor: '}{g.reveal?.impostors.map(nome).join(' e ')}</p>
      <p className="tv-texto max-w-[56ch]">{pub.seco ? 'Cada impostor apanhado faz um desafio. Se algum escapar, o desafio é para o resto do grupo.' : 'Cada impostor apanhado bebe 3 goles. Se algum escapar, o resto do grupo bebe 1.'}</p>
    </Centro>
  )
}

/** Os jogos com cena própria enchem o ecrã; nos outros, o grupo aparece por baixo. */
export function JogoTv(p: { pub: Pub; act: Act; room: string }) {
  const g = p.pub.game, k = g?.kind
  // o fim tem pódio, que é uma cena própria
  if (g && (k === 'quiz' || k === 'conhecer' || k === 'palavras') && 'phase' in g && g.phase === 'fim') return <Jogo {...p} />
  return g && (k === 'card' || k === 'quiz' || k === 'conhecer' || k === 'palavras' || k === 'impostor' || k === 'frases' || k === 'previsoes' || (g.kind === 'torneio' && g.phase !== 'fim') || (g.kind === 'premios' && !(g.n <= g.total && g.lista[g.n - 1]?.podio?.length))) ? <ComGrupo key={k} pub={p.pub}><Jogo {...p} /></ComGrupo> : <Jogo {...p} />
}

function Jogo({ pub, act, room }: { pub: Pub; act: Act; room: string }) {
  const g = pub.game
  if (!g) return null
  if (g.kind === 'card') return <Carta pub={pub} g={g} act={act} />
  if (g.kind === 'frases') return <FrasesTv pub={pub} g={g} room={room} />
  if (g.kind === 'bomba' || g.kind === 'cadeiras' || g.kind === 'laser' || g.kind === 'chao') return <ArenaTv key={g.kind} pub={pub} g={g} />
  if (g.kind === 'corda' || g.kind === 'ponte' || g.kind === 'luz') return <GrupoTv key={g.kind} pub={pub} g={g} />
  if (g.kind === 'conhecer') return <ConhecerTv pub={pub} g={g} room={room} />
  if (g.kind === 'quiz') return <QuizTv pub={pub} g={g} room={room} />
  if (g.kind === 'cavalos') return <Cavalos pub={pub} g={g} act={act} />
  if (g.kind === 'palavras') return <Palavras pub={pub} g={g} room={room} act={act} />
  if (g.kind === 'previsoes') return <PrevisoesTv pub={pub} g={g} room={room} />
  if (g.kind === 'torneio') return <TorneioTv pub={pub} g={g} act={act} />
  if (g.kind === 'premios') return <PremiosTv pub={pub} g={g} />
  return <Impostor pub={pub} g={g} room={room} />
}
