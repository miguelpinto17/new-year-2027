import { desafioCartas } from './decks'
import type { Ctx } from './reducer'
import type { Action, Roda, State } from './types'

/** Tempo que a roda leva a parar, com folga para se ver onde ficou. */
export const GIRA_S = 6
/** De quantas em quantas vezes o mais votado vai à roda, em vez de beber. */
const HIPOTESE = 1 / 3

interface Fatia { nome: string; texto: string }
const COM: Fatia[] = [
  { nome: 'Bebe 2', texto: 'Bebe 2 goles' },
  { nome: 'Tu mandas', texto: 'Escolhe quem bebe 3 goles' },
  { nome: 'Safaste-te', texto: 'Desta vez não pagas nada' },
  { nome: 'Desafio', texto: '' },
  { nome: 'Todos', texto: 'Bebem todos 1 gole' },
  { nome: 'A dois', texto: 'Escolhe uma pessoa: cada um bebe 2 goles' },
  { nome: 'Bebe 4', texto: 'Bebe 4 goles' },
  { nome: 'Nome proibido', texto: 'Até à próxima roda, quem disser o teu nome bebe 1 gole' },
]
const SEM: Fatia[] = [
  { nome: 'Dança', texto: 'Dança durante 10 segundos, sem música' },
  { nome: 'Tu mandas', texto: 'Escolhe quem faz 10 agachamentos' },
  { nome: 'Safaste-te', texto: 'Desta vez não pagas nada' },
  { nome: 'Desafio', texto: '' },
  { nome: 'Todos', texto: 'Dançam todos durante 10 segundos' },
  { nome: 'A dois', texto: 'Escolhe uma pessoa para dançar contigo durante 10 segundos' },
  { nome: 'Confissão', texto: 'Confessa uma coisa que ninguém desta sala sabe' },
  { nome: 'Nome proibido', texto: 'Até à próxima roda, quem disser o teu nome faz 5 agachamentos' },
]
export const fatias = (seco: boolean) => (seco ? SEM : COM)
export const textoFatia = (r: Roda, seco: boolean) => fatias(seco)[r.fatia].texto || desafioCartas[r.sorte % desafioCartas.length]

export function novaRoda(s: State, quem: string, { rand }: Ctx): State {
  if (!s.players.some(p => p.id === quem)) return s
  return { ...s, timer: null, vote: null, cena: { kind: 'roda', id: Math.floor(rand() * 1e9), quem, fase: 'espera', fatia: 0, sorte: Math.floor(rand() * 1e6) } }
}

/** No Mais Provável, às vezes o mais votado gira a roda. Fica decidido quando se veem os votos. */
export function marcarRoda(antes: State, s: State, ctx: Ctx): State {
  const g = s.game
  const h = antes.game
  if (!s.rodas || g?.kind !== 'card' || h?.kind !== 'card' || g.deck !== 'maisProvavel' || !g.revealed || h.revealed) return s
  const n: Record<string, number> = {}
  for (const em of Object.values(g.votes)) n[em] = (n[em] ?? 0) + 1
  const max = Math.max(0, ...Object.values(n))
  const topo = Object.keys(n).filter(id => n[id] === max)
  return max >= 2 && topo.length === 1 && ctx.rand() < HIPOTESE ? { ...s, game: { ...g, roda: topo[0] } } : s
}

export function passoRoda(s: State, r: Roda, a: Action, ctx: Ctx): State | null {
  const girar = (): State => ({
    ...s, timer: { total: GIRA_S * 1000, endsAt: ctx.now + GIRA_S * 1000, left: GIRA_S * 1000 },
    cena: { ...r, fase: 'gira', fatia: Math.floor(ctx.rand() * COM.length) },
  })
  switch (a.type) {
    case 'next': return r.fase === 'espera' ? girar() : r.fase === 'fim' ? { ...s, timer: null, cena: null } : s
    case 'roda.girar': return r.fase === 'espera' && a.playerId === r.quem ? girar() : s
    case 'timeout': return r.fase === 'gira' && s.timer?.endsAt && ctx.now >= s.timer.endsAt ? { ...s, timer: null, cena: { ...r, fase: 'fim' } } : s
    default: return null
  }
}
