import { podeInterromper } from './desafio'
import type { Ctx } from './reducer'
import type { Action, CenaMissao, Missao, State } from './types'

export const MAX_MISSAO = 90
export const PRAZO_MS = 20 * 60_000
export const REPARAR_S = 15
/** Missões por cumprir que cada pessoa pode ter ao mesmo tempo. */
export const MAX_POR_ALVO = 2

export function novaMissao(s: State, a: Extract<Action, { type: 'missao.nova' }>, ctx: Ctx): State {
  const existe = (id: string) => s.players.some(p => p.id === id)
  const texto = a.texto.trim().replace(/\s+/g, ' ').slice(0, MAX_MISSAO)
  if (!s.desafiar || !existe(a.playerId) || !existe(a.alvo) || a.alvo === a.playerId || texto.length < 3) return s
  if (s.missoes.some(m => m.autor === a.playerId) || s.missoes.filter(m => m.alvo === a.alvo).length >= MAX_POR_ALVO) return s
  const m: Missao = { id: Math.floor(ctx.rand() * 1e9), autor: a.playerId, alvo: a.alvo, texto, ate: ctx.now + PRAZO_MS, fase: 'ativa' }
  return { ...s, missoes: [...s.missoes, m] }
}
/** Só o alvo diz que já fez ou que não faz; só quem mandou a pode retirar. */
export function mexerMissao(s: State, a: Extract<Action, { type: 'missao.feita' | 'missao.recusar' | 'missao.tirar' }>): State {
  const m = s.missoes.find(x => x.id === a.id && x.fase === 'ativa')
  if (!m) return s
  if (a.type === 'missao.tirar') return m.autor === a.playerId ? { ...s, missoes: s.missoes.filter(x => x !== m) } : s
  if (m.alvo !== a.playerId) return s
  return { ...s, missoes: s.missoes.map(x => (x === m ? { ...m, fase: a.type === 'missao.feita' ? 'feita' : 'recusada' } : x)) }
}

/** Leva à TV uma missão cumprida, recusada ou fora de prazo, na primeira pausa. */
export function chamarMissao(antes: State, s: State, a: Action, ctx: Ctx): State {
  if (!s.missoes.length || antes.cena || antes.desafio || antes.duelo || !['missao.feita', 'missao.recusar', 'next', 'go'].includes(a.type) || !podeInterromper(s, ctx)) return s
  const m = s.missoes.find(x => x.fase !== 'ativa') ?? s.missoes.find(x => x.ate <= ctx.now)
  if (!m) return s
  const cena: CenaMissao = {
    kind: 'missao', id: m.id, autor: m.autor, alvo: m.alvo, texto: m.texto, respostas: {}, por: null,
    fase: m.fase === 'feita' ? 'reparou' : 'fim', fim: m.fase === 'feita' ? null : m.fase === 'recusada' ? 'recusou' : 'expirou',
  }
  return {
    ...s, vote: null, cena, missoes: s.missoes.filter(x => x !== m),
    timer: cena.fase === 'reparou' ? { total: REPARAR_S * 1000, endsAt: ctx.now + REPARAR_S * 1000, left: REPARAR_S * 1000 } : null,
  }
}

export const repararam = (c: CenaMissao) => Object.keys(c.respostas).filter(id => c.respostas[id] === 1)
/** Se ninguém reparou, está ganha. Se alguém diz que reparou, tem de o provar em voz alta. */
const fechar = (s: State, c: CenaMissao): State => ({ ...s, timer: null, cena: repararam(c).length ? { ...c, fase: 'dizer' } : { ...c, fase: 'fim', fim: 'ganhou' } })
const julgar = (s: State, c: CenaMissao, apanhado: boolean, por: string | null): State => ({ ...s, timer: null, cena: { ...c, fase: 'fim', fim: apanhado ? 'apanhado' : 'ganhou', por } })

export function passoMissao(s: State, c: CenaMissao, a: Action, ctx: Ctx): State | null {
  switch (a.type) {
    case 'next': return c.fase === 'reparou' ? fechar(s, c) : c.fase === 'fim' ? { ...s, timer: null, cena: null } : s
    case 'reveal': return c.fase === 'reparou' ? fechar(s, c) : s
    case 'timeout': return c.fase === 'reparou' && s.timer?.endsAt && ctx.now >= s.timer.endsAt ? fechar(s, c) : s
    case 'missao.reparei':
      if (c.fase !== 'reparou' || a.playerId === c.alvo || a.playerId === c.autor || !s.players.some(p => p.id === a.playerId)) return s
      return { ...s, cena: { ...c, respostas: { ...c.respostas, [a.playerId]: a.v } } }
    case 'missao.julgar':
      if (c.fase !== 'dizer' || a.playerId !== c.autor || (a.quem !== null && !repararam(c).includes(a.quem))) return s
      return julgar(s, c, a.quem !== null, a.quem)
    case 'missao.decidir': return c.fase === 'dizer' ? julgar(s, c, a.v === 1, null) : s
    default: return null
  }
}
