import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { factoCartas, quizCartas } from '../engine/decks'
import type { Pub } from '../engine/views'
import { jogos } from '../lib/jogos'
import type { GameId } from '../engine/types'
import type { EstadoEstudio } from '../mini3d/estudio'
import type { EstadoFila } from '../mini3d/fila'
import { jogoDe } from './Abertura'
import { Cena3D } from './Cena3D'
import { genteDe } from './GrupoJogo'
import { usar3D } from './Vista3D'

type Cena = Omit<EstadoFila, 'gente'>
/** O que o grupo está a fazer neste momento do jogo, ou nada, quando o ecrã é preciso para outra coisa. */
export function cenaDoGrupo(pub: Pub): Cena | null {
  const g = pub.game, c = pub.cena, d = pub.desafio
  if (c) return c.kind !== 'missao' ? null : c.fase === 'fim' ? { modo: 'aponta', marca: `m${c.id}-fim`, vez: c.alvo } : { modo: 'desconfia', marca: `m${c.id}-${c.fase}`, culpados: [c.alvo], prontos: c.responderam }
  if (d) return d.fase === 'fim' ? { modo: 'danca', marca: `d${d.id}-fim`, bem: d.ganha, mal: d.paga } : { modo: 'aponta', marca: `d${d.id}-${d.fase}`, vez: d.quem[0], prontos: d.votaram }
  if (!g) return null
  if (g.kind === 'frases' || (g.kind === 'previsoes' && g.phase === 'escrever')) return { modo: 'pensa', marca: g.kind }
  if (g.kind === 'premios') return g.n && g.n <= g.total ? { modo: 'danca', marca: `p${g.n}`, bem: g.lista[g.n - 1].quem, vez: g.lista[g.n - 1].quem[0] } : { modo: 'danca', marca: `p${g.n}` }
  if (g.kind === 'card') {
    const marca = `${g.deck}-${g.n}-${g.index}`, houve = Object.keys(g.votes).length > 0
    if (g.deck === 'euNunca') return { modo: pub.seco ? 'danca' : 'copos', marca }
    if (g.deck === 'istoOuAquilo') {
      const lados = ['0', '1'].map(v => Object.keys(g.votes).filter(id => g.votes[id] === v)), [a, b] = lados.map(l => l.length)
      // a minoria bebe; em empate, ou se forem todos para o mesmo lado, bebem todos
      if (g.revealed && houve) return { modo: 'danca', marca, lado: Object.fromEntries(Object.entries(g.votes).map(([id, v]) => [id, Number(v)])), mal: a === b || !a || !b ? lados.flat() : lados[a < b ? 0 : 1] }
      return { modo: 'pensa', marca, prontos: g.voted }
    }
    if (g.deck === 'maisProvavel') return g.revealed ? (houve ? null : { modo: 'aponta', marca }) : { modo: 'pensa', marca, prontos: g.voted }
    if (g.deck !== 'facto') return null
    const certo = factoCartas[g.index].v, ids = Object.keys(g.votes)
    return g.revealed && houve ? { modo: 'danca', marca, bem: ids.filter(id => (g.votes[id] === '1') === certo), mal: ids.filter(id => (g.votes[id] === '1') !== certo) } : { modo: 'pensa', marca, prontos: g.voted }
  }
  if (g.kind === 'quiz') {
    if (g.phase === 'pronto' || g.phase === 'fim') return null
    const marca = `${g.n}`, ids = Object.keys(g.answers), certa = quizCartas[g.index]?.c
    return g.phase === 'resposta' ? { modo: 'pensa', marca, bem: ids.filter(id => g.answers[id].o === certa), mal: ids.filter(id => g.answers[id].o !== certa) } : { modo: 'pensa', marca, prontos: g.answered }
  }
  if (g.kind === 'conhecer') {
    const alvo = g.ordem[g.at]
    if (g.phase === 'pessoa') return { modo: 'danca', marca: 'pessoa', vez: alvo }
    if (g.phase === 'ler' || g.phase === 'pergunta') return { modo: 'pensa', marca: `${alvo}-${g.q}`, prontos: g.answered }
    const ids = Object.keys(g.answers)
    return g.phase === 'resposta' ? { modo: 'pensa', marca: `${alvo}-${g.q}`, bem: ids.filter(id => g.answers[id].o === g.certa), mal: ids.filter(id => g.answers[id].o !== g.certa) } : null
  }
  if (g.kind === 'palavras') return (g.phase === 'pronto' || g.phase === 'turno') && g.performer ? { modo: 'danca', marca: g.performer.id, vez: g.performer.id } : null
  if (g.kind === 'impostor') {
    if (g.phase === 'pistas') return { modo: 'desconfia', marca: String(g.at), vez: g.order[g.at] }
    if (g.phase === 'discussao') return { modo: 'desconfia', marca: 'discussao' }
    if (g.phase === 'apontar') return { modo: 'desconfia', marca: 'apontar', prontos: g.voted }
    if (g.phase === 'revelado') return { modo: 'danca', marca: 'revelado', culpados: g.reveal?.impostors ?? [] }
  }
  return null
}

const ALTURA = 0.27
const LETRAS: Partial<Record<GameId, string[]>> = { euNunca: ['…', '!'], istoOuAquilo: ['?', '&'], maisProvavel: ['%', '!'], quiz: ['?'], conhecer: ['♥', '?'], facto: ['!', '?'], palavras: ['A', 'B', 'C'], impostor: ['?', 'X'], surpresa: ['!', '★'] }
type Tema = { fundo: string; luz: string; letras: string[] }
const TEMAS: Record<string, Tema> = {
  tabela: { fundo: '#5b1fb0', luz: '#ffe600', letras: ['1', '2', '3'] }, missao: { fundo: '#5a1240', luz: '#ff8a00', letras: ['?', '…'] }, desafio: { fundo: '#0a5a86', luz: '#00d9ff', letras: ['!', 'X'] },
  previsoes: { fundo: '#1c37b0', luz: '#ffe600', letras: ['2', '0', '7'] }, premios: { fundo: '#8a4208', luz: '#ffe600', letras: ['★', '1'] }, torneio: { fundo: '#844506', luz: '#ffe600', letras: ['1', 'V'] },
}
function temaDe(pub: Pub): [string, Tema] {
  const q = pub.cena ? pub.cena.kind : pub.desafio ? 'desafio' : pub.game?.kind ?? ''
  if (TEMAS[q]) return [q, TEMAS[q]]
  const id = jogoDe(pub.game) ?? 'surpresa'
  return [id, { fundo: jogos[id].fundo, luz: jogos[id].cor, letras: LETRAS[id] ?? ['?'] }]
}
/** O jogo em cima e, se couber, o grupo em 3D de pé na pista. Quem está de fora não aparece. */
export function ComGrupo({ pub, children }: { pub: Pub; children: React.ReactNode }) {
  const { sim, desistir } = usar3D()
  const cena = cenaDoGrupo(pub), texto = JSON.stringify(cena), [id, tema] = temaDe(pub)
  // nas palavras só entra quem é do grupo que está a jogar
  const ids = (!pub.cena && !pub.desafio && pub.game?.kind === 'impostor' ? pub.game.order : !pub.cena && !pub.desafio && pub.game?.kind === 'palavras' && pub.game.groups[pub.game.at] ? pub.game.groups[pub.game.at].ids : pub.players.filter(p => !pub.fora.includes(p.id)).map(p => p.id)).join()
  const estado = useMemo<EstadoFila | null>(() => (cena ? { ...cena, seco: pub.seco, gente: genteDe(pub, ids.split(',')) } : null), [texto, ids, pub.players, pub.seco])
  // o cenário fica montado enquanto o jogo dura: voltar a abri-lo a cada carta custava um soluço
  const ultimo = useRef(estado); if (estado) ultimo.current = estado
  const [base, setBase] = useState(0.13)
  const caixa = useRef<HTMLDivElement>(null)
  const [cabe, setCabe] = useState(false), quer = sim && !!estado && estado.gente.length > 1
  useLayoutEffect(() => {
    const medir = () => {
      // mede-se já com o texto na versão compacta; se nem assim couber, volta tudo ao tamanho grande
      const c = caixa.current, main = c?.closest('main'), pe = main?.parentElement?.querySelector('footer')
      if (!c || !main || !pe) return
      c.classList.toggle('com-grupo', quer)
      const sim = quer && innerHeight * (1 - ALTURA - 0.02) - (main.getBoundingClientRect().top + scrollY) - pe.offsetHeight >= c.offsetHeight
      c.classList.toggle('com-grupo', sim); setCabe(sim); setBase(Math.round((pe.offsetHeight / innerHeight) * 200) / 200)
    }
    medir()
    const ro = new ResizeObserver(medir); ro.observe(caixa.current!); addEventListener('resize', medir)
    return () => { ro.disconnect(); removeEventListener('resize', medir) }
  }, [quer, texto])
  const mostra = cabe && quer
  const estudio = useMemo<EstadoEstudio>(() => ({ ...(ultimo.current ?? { modo: 'danca', marca: '', gente: [] }), cenario: tema, base, mostra }), [estado, id, base, mostra])
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col justify-center"><div ref={caixa}>{children}</div></div>
      {mostra && <div className="-mb-[2vh] shrink-0" style={{ height: `${ALTURA * 100}vh` }} />}
      {sim && <div className="pointer-events-none fixed inset-0 -z-[5]" aria-hidden="true"><Cena3D key={id} perto={false} estado={estudio} desistir={desistir} className="absolute inset-0" criar={async o => new (await import('../mini3d/estudio')).Estudio(o, estudio)} /></div>}
    </div>
  )
}
