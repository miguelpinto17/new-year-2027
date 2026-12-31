import type { Ctx } from './reducer'
import type { Action, PrevisoesGame, State, Timer } from './types'

const MIN = 60_000
export const MAX_PREVISAO = 90
export const MAX_POR_AUTOR = 2
const ESCREVER_S = 120
const ADIVINHAR_S = 20
/** Às 23h20 aparece o aviso, no fim de um jogo. Às 23h35 já aparece também entre duas cartas. */
export const ABRE_MS = 40 * MIN
const ENTRE_CARTAS_MS = 25 * MIN
const FECHA_MS = 8 * MIN
const timer = (s: number, now: number): Timer => ({ total: s * 1000, endsAt: now + s * 1000, left: s * 1000 })
const jogo = (phase: PrevisoesGame['phase'], volta: PrevisoesGame['volta'] = null): PrevisoesGame => ({ kind: 'previsoes', phase, atual: null, n: 0, votos: {}, volta })

export function avisarPrevisoes(antes: State, s: State, a: Action, ctx: Ctx): State {
  const { falta } = ctx
  const h = antes.game
  if (falta === undefined || falta > ABRE_MS || falta < FECHA_MS || s.previsoesFeitas || ctx.now < s.previsoesDepois || (ctx.online?.length ?? 0) < 3) return s
  if (!h || antes.cena || antes.duelo || antes.desafio || s.cena || h.kind === 'previsoes' || h.kind === 'premios' || s.game?.kind === 'previsoes') return s
  const g = s.game
  const saiu = a.type === 'go' && !g && s.screen === 'menu'
  // a meio de um torneio, o que vem a seguir é o placar ou o pódio
  const acabou = a.type === 'next' && 'phase' in h && h.phase === 'fim' && !antes.torneio?.aDecorrer
  const entreCartas = a.type === 'next' && falta <= ENTRE_CARTAS_MS && g?.kind === 'card' && h.kind === 'card' && g.n !== h.n
  if (!saiu && !acabou && !entreCartas) return s
  return { ...s, screen: 'game', vote: null, timer: null, game: jogo('aviso', entreCartas && g?.kind === 'card' ? g : null) }
}

/** Antes da meia-noite escreve-se; depois, abrem-se uma a uma. */
export function abrirPrevisoes(s: State, ctx: Ctx): State {
  if ((ctx.falta ?? 1) > 0) return { ...s, screen: 'game', vote: null, timer: timer(ESCREVER_S, ctx.now), game: jogo('escrever') }
  if (!s.previsoes.length) return { ...s, aviso: 'Não há previsões por abrir.' }
  return seguinte({ ...s, screen: 'game', vote: null, game: jogo('ler') }, ctx)
}
function seguinte(s: State, ctx: Ctx): State {
  const g = s.game?.kind === 'previsoes' ? s.game : jogo('ler')
  const lista = s.previsoes.filter(p => p.id !== g.atual)
  if (!lista.length) return { ...s, previsoes: [], timer: null, game: { ...g, phase: 'fim', atual: null, votos: {} } }
  const p = lista[Math.floor(ctx.rand() * lista.length)]
  return { ...s, previsoes: lista, timer: timer(ADIVINHAR_S, ctx.now), game: { ...g, phase: 'ler', atual: p.id, n: g.n + 1, votos: {} } }
}
const sair = (s: State, g: PrevisoesGame): State => ({ ...s, timer: null, game: g.volta, screen: g.volta ? 'game' : 'menu' })

export function passoPrevisoes(s: State, g: PrevisoesGame, ctx: Ctx): State {
  switch (g.phase) {
    case 'aviso': return { ...s, timer: timer(ESCREVER_S, ctx.now), game: { ...g, phase: 'escrever' } }
    case 'escrever': return { ...s, timer: null, previsoesFeitas: s.previsoes.length > 0, previsoesDepois: ctx.now + 10 * MIN, game: { ...g, phase: 'guardadas' } }
    case 'guardadas': case 'fim': return sair(s, g)
    case 'ler': return { ...s, timer: null, game: { ...g, phase: 'quem' } }
    case 'quem': return seguinte(s, ctx)
  }
}
/** Voltar ao menu a meio: o aviso não reaparece logo e a previsão que já se viu não volta a sair. */
export function largarPrevisoes(s: State, ctx: Ctx): State {
  const g = s.game
  if (g?.kind !== 'previsoes') return s
  const antes = (ctx.falta ?? 0) > 0
  return {
    ...s, previsoes: g.phase === 'quem' ? s.previsoes.filter(p => p.id !== g.atual) : s.previsoes,
    previsoesFeitas: s.previsoesFeitas || (antes && s.previsoes.length > 0), previsoesDepois: antes ? ctx.now + 10 * MIN : s.previsoesDepois,
  }
}
export const maisTarde = (s: State, g: PrevisoesGame, ctx: Ctx): State => (g.phase === 'aviso' ? { ...sair(s, g), previsoesDepois: ctx.now + 10 * MIN } : s)

export function novaPrevisao(s: State, a: Extract<Action, { type: 'previsao.nova' }>): State {
  const existe = (id: string) => s.players.some(p => p.id === id)
  const texto = a.texto.replace(/\s+/g, ' ').trim().replace(/[\s.…]+$/, '').slice(0, MAX_PREVISAO)
  if (s.game?.kind !== 'previsoes' || s.game.phase !== 'escrever' || !existe(a.playerId) || !existe(a.sobre) || a.sobre === a.playerId || texto.length < 3) return s
  if (s.previsoes.filter(p => p.autor === a.playerId).length >= MAX_POR_AUTOR) return s
  const id = Math.max(0, ...s.previsoes.map(p => p.id)) + 1
  // o teclado do telemóvel começa com maiúscula, mas a frase já vai a meio
  const t = /^\p{Lu}(?!\p{Lu})/u.test(texto) ? texto[0].toLocaleLowerCase('pt') + texto.slice(1) : texto
  return { ...s, previsoes: [...s.previsoes, { id, autor: a.playerId, sobre: a.sobre, texto: t }] }
}
export function votarPrevisao(s: State, a: Extract<Action, { type: 'previsao.votar' }>): State {
  const g = s.game
  const existe = (id: string) => s.players.some(p => p.id === id)
  if (g?.kind !== 'previsoes' || g.phase !== 'ler' || !existe(a.playerId) || !existe(a.em) || a.em === a.playerId) return s
  return { ...s, game: { ...g, votos: { ...g.votos, [a.playerId]: a.em } } }
}
/** Sai uma pessoa: vão com ela as previsões que escreveu e as que falam dela. */
export function sairPrevisoes(s: State, id: string, ctx: Ctx): State {
  const previsoes = s.previsoes.filter(p => p.autor !== id && p.sobre !== id)
  const g = s.game
  const out = { ...s, previsoes }
  if (g?.kind !== 'previsoes') return out
  const votos = Object.fromEntries(Object.entries(g.votos).filter(([de, em]) => de !== id && em !== id))
  const limpo = { ...out, game: { ...g, votos } }
  return g.atual !== null && !previsoes.some(p => p.id === g.atual) ? seguinte(limpo, ctx) : limpo
}
