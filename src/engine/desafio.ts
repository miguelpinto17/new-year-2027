import type { Action, Desafio, State } from './types'
import type { Ctx } from './reducer'

export const MAX_DESAFIO = 90
export const MAX_PRECO = 40
const MAX_FILA = 6
/** Depois de lançar um, cada pessoa espera um pouco antes do seguinte. */
export const DESCANSO_MS = 2 * 60_000
const limpar = (t: string, n: number) => t.trim().replace(/\s+/g, ' ').slice(0, n)

/** Aparece logo, exceto se estragasse o que está a acontecer: aí fica à espera da próxima pausa. */
export function podeInterromper(s: State, ctx: Ctx): boolean {
  const g = s.game
  return !s.timer && !s.duelo && !s.desafio && !s.cena && !ctx.sossego && s.screen !== 'lobby' && g?.kind !== 'premios' && g?.kind !== 'previsoes'
    && !(g?.kind === 'cavalos' && g.phase === 'corrida') && !((g?.kind === 'palavras' || g?.kind === 'conhecer') && g.phase === 'escrever')
}
export function chamar(antes: State, s: State, a: Action, ctx: Ctx): State {
  // acabado um desafio, volta-se ao jogo: o seguinte espera pela próxima carta
  if (!s.fila.length || antes.desafio || antes.duelo || antes.cena || !['desafio.novo', 'next', 'go'].includes(a.type) || !podeInterromper(s, ctx)) return s
  const [desafio, ...fila] = s.fila
  return { ...s, desafio, fila, vote: null }
}

export function novoDesafio(s: State, a: Extract<Action, { type: 'desafio.novo' }>, ctx: Ctx): State {
  const existe = (id: string) => s.players.some(p => p.id === id)
  const quem = [...new Set(a.quem)]
  const texto = limpar(a.texto, MAX_DESAFIO)
  const preco = limpar(a.preco, MAX_PRECO)
  if (!s.desafiar || !existe(a.playerId) || !quem.every(existe) || quem.length < 1 || quem.length > 2 || !texto || !preco) return s
  // a si próprio, só contra outra pessoa
  if (quem.length === 1 && quem[0] === a.playerId) return s
  if (s.fila.length >= MAX_FILA || ctx.now < (s.descanso[a.playerId] ?? 0)) return s
  if (s.desafio?.autor === a.playerId || s.fila.some(d => d.autor === a.playerId)) return s
  const d: Desafio = { id: Math.floor(ctx.rand() * 1e9), autor: a.playerId, texto, quem, preco, fase: 'aberto', votos: {}, ganha: [], paga: [], recusou: false }
  return { ...s, fila: [...s.fila, d], descanso: { ...s.descanso, [a.playerId]: ctx.now + DESCANSO_MS } }
}

/** v é 0 ou 1: quem ganhou, ou, quando é só uma pessoa, conseguiu ou não. null é empate. */
function acabar(s: State, d: Desafio, v: 0 | 1 | null, recusou = false): State {
  const [x, y] = d.quem
  const [ganha, paga] = d.quem.length === 2
    ? v === null ? [[], [x, y]] : v === 0 ? [[x], [y]] : [[y], [x]]
    // quem desafia também arrisca: se a pessoa conseguir, ou se o grupo se dividir, paga quem desafiou
    : v === 1 ? [[d.autor], [x]] : [[x], [d.autor]]
  return { ...s, desafio: { ...d, fase: 'fim', ganha, paga, recusou } }
}
function contar(s: State, d: Desafio): State {
  const vs = Object.values(d.votos)
  const zero = vs.filter(v => v === 0).length
  return vs.length ? acabar(s, d, zero * 2 === vs.length ? null : zero * 2 > vs.length ? 0 : 1) : s
}

export function passoDesafio(s: State, d: Desafio, a: Action): State | null {
  switch (a.type) {
    case 'next': return d.fase === 'aberto' ? { ...s, desafio: { ...d, fase: 'voto' } } : d.fase === 'voto' ? contar(s, d) : { ...s, desafio: null }
    case 'reveal': return d.fase === 'voto' ? contar(s, d) : s
    case 'desafio.votar': return d.fase === 'aberto' && a.playerId === d.autor ? { ...s, desafio: { ...d, fase: 'voto' } } : s
    case 'desafio.voto':
      if (d.fase !== 'voto' || d.quem.includes(a.playerId) || !s.players.some(p => p.id === a.playerId)) return s
      return { ...s, desafio: { ...d, votos: { ...d.votos, [a.playerId]: a.v } } }
    case 'desafio.recusar': return d.fase === 'aberto' && d.quem.includes(a.playerId) ? acabar(s, d, d.quem.length === 1 || d.quem[0] === a.playerId ? 1 : 0, true) : s
    case 'desafio.decidir': return d.fase === 'fim' ? s : acabar(s, d, a.v)
    case 'desafio.sair': return { ...s, desafio: null }
    case 'skip': case 'pause': case 'timeout': case 'defend': case 'race.step': case 'duelo': return s
    default: return null
  }
}
