import penaltis from '../data/penaltis.json'
import { desafioCartas } from './decks'
import type { Action, Duelo, State, TipoDuelo, Timer } from './types'
import type { Ctx } from './reducer'
import { novaRoda } from './roda'

export const PENALTIS = penaltis as string[]
export const ALVO_MS = 7000
export const TOQUES_MS = 10000
export const APOSTAR_S = 15
/** Tempo para se ver quem apostou em quem, mesmo que os dois já estejam a postos. */
const VER_APOSTAS_S = 6
const TIPOS: TipoDuelo[] = ['toques', 'reflexos', 'relogio']
/** Tempo máximo de cada jogo, com folga para a resposta chegar à TV. */
const LIMITE: Record<TipoDuelo, number> = { toques: 13, reflexos: 14, relogio: 15 }
const MIN = 60_000
const timer = (s: number, now: number): Timer => ({ total: s * 1000, endsAt: now + s * 1000, left: s * 1000 })
/** Entre 5 e 9 minutos, para ninguém adivinhar quando vem o próximo. */
const proximo = ({ now, rand }: Ctx) => now + 5 * MIN + rand() * 4 * MIN

export function novoDuelo(s: State, ctx: Ctx, fora: string[] = []): State {
  const ligados = s.players.filter(p => ctx.online?.includes(p.id))
  if (ligados.length < 2) return { ...s, aviso: 'Para um duelo são precisas pelo menos 2 pessoas com telemóvel ligado.' }
  // joga primeiro quem jogou menos; dentro disso, ao acaso
  const peso = (id: string) => (s.duelados[id] ?? 0) + (fora.includes(id) ? 100 : 0)
  const [a, b] = ligados.map(p => ({ id: p.id, n: peso(p.id), r: ctx.rand() })).sort((x, y) => x.n - y.n || x.r - y.r)
  const outros = TIPOS.filter(t => t !== s.ultimoDuelo)
  const tipo = outros[Math.floor(ctx.rand() * outros.length)]
  const plateia = ligados.length > 2
  const duelo: Duelo = {
    id: Math.floor(ctx.rand() * 1e9), fase: plateia ? 'apostas' : 'anuncio', tipo, quem: [a.id, b.id], prontos: [], apostas: {}, valores: {}, vencedor: null,
    espera: 2000 + Math.round(ctx.rand() * 4000), penalti: Math.floor(ctx.rand() * 1e6),
  }
  return { ...s, timer: plateia ? timer(APOSTAR_S, ctx.now) : null, vote: null, ultimoDuelo: tipo, duelo }
}

/** Quanto maior, melhor. Sem resposta ou falsa partida é o pior possível. */
export function merito(tipo: TipoDuelo, v: number | undefined): number {
  if (v === undefined || v < 0) return -Infinity
  return tipo === 'toques' ? v : tipo === 'reflexos' ? -v : -Math.abs(v - ALVO_MS)
}
export const textoPenalti = (d: Duelo, seco: boolean) => { const l = seco ? desafioCartas : PENALTIS; return l[d.penalti % l.length] }

function acabar(s: State, d: Duelo): State {
  const [x, y] = d.quem.map(id => merito(d.tipo, d.valores[id]))
  return { ...s, timer: null, duelo: { ...d, fase: 'fim', vencedor: x === y ? null : d.quem[x > y ? 0 : 1] } }
}
function comecar(s: State, d: Duelo, now: number): State {
  const duelados = { ...s.duelados }
  for (const id of d.quem) duelados[id] = (duelados[id] ?? 0) + 1
  return { ...s, duelados, timer: timer(3, now), duelo: { ...d, fase: 'contagem' } }
}
const fecharApostas = (s: State, d: Duelo, now: number): State => ({ ...s, timer: timer(VER_APOSTAS_S, now), duelo: { ...d, fase: 'anuncio' } })
const sair = (s: State, ctx: Ctx): State => ({ ...s, timer: null, duelo: null, proxDuelo: proximo(ctx) })

/** Enquanto há duelo, é ele que manda nos botões. Devolve null quando a ação não é com ele. */
export function passoDuelo(s: State, d: Duelo, a: Action, ctx: Ctx): State | null {
  const parado = s.timer !== null && s.timer.endsAt === null
  switch (a.type) {
    case 'next': {
      if (d.fase === 'apostas') return fecharApostas(s, d, ctx.now)
      if (d.fase === 'anuncio') return comecar(s, d, ctx.now)
      if (d.fase !== 'fim') return s
      // quem perde vai à roda; num empate cumprem os dois o mesmo penálti
      const perde = d.vencedor && d.quem.find(id => id !== d.vencedor)
      return perde && s.rodas ? novaRoda(sair(s, ctx), perde, ctx) : sair(s, ctx)
    }
    case 'duelo.aposta': {
      if (d.fase !== 'apostas' || parado || d.quem.includes(a.playerId) || !d.quem.includes(a.em) || !s.players.some(p => p.id === a.playerId)) return s
      return { ...s, duelo: { ...d, apostas: { ...d.apostas, [a.playerId]: a.em } } }
    }
    case 'skip': return d.fase === 'anuncio' || d.fase === 'apostas' ? novoDuelo(s, ctx, d.quem) : s
    case 'duelo': return d.fase === 'fim' ? novoDuelo(s, ctx) : s
    case 'duelo.sair': return sair(s, ctx)
    case 'duelo.pronto': {
      if ((d.fase !== 'anuncio' && d.fase !== 'apostas') || !d.quem.includes(a.playerId) || d.prontos.includes(a.playerId)) return s
      const n = { ...d, prontos: [...d.prontos, a.playerId] }
      return n.prontos.length === 2 && d.fase === 'anuncio' && !s.timer ? comecar(s, n, ctx.now) : { ...s, duelo: n }
    }
    case 'duelo.valor': {
      if (d.fase !== 'jogo' || parado || !d.quem.includes(a.playerId) || d.valores[a.playerId] !== undefined) return s
      const v = Math.max(-1, Math.min(d.tipo === 'toques' ? 300 : 60000, Math.round(a.v)))
      const n = { ...d, valores: { ...d.valores, [a.playerId]: v } }
      return Object.keys(n.valores).length === 2 ? acabar(s, n) : { ...s, duelo: n }
    }
    case 'timeout':
      if (!s.timer || parado || ctx.now < s.timer.endsAt!) return s
      if (d.fase === 'apostas') return fecharApostas(s, d, ctx.now)
      if (d.fase === 'anuncio' && d.prontos.length === 2) return comecar(s, d, ctx.now)
      return d.fase === 'contagem' ? { ...s, timer: timer(LIMITE[d.tipo], ctx.now), duelo: { ...d, fase: 'jogo' } } : d.fase === 'jogo' ? acabar(s, d) : { ...s, timer: null }
    case 'reveal': return d.fase === 'apostas' && !parado ? fecharApostas(s, d, ctx.now) : s
    case 'defend': case 'race.step': return s
    default: return null
  }
}

/** Só interrompe em pausas naturais: nunca a meio de um turno, de uma pergunta ou de uma votação. */
function intervalo(antes: State, s: State): boolean {
  const g = s.game
  const h = antes.game
  if (s.timer || s.screen === 'lobby') return false
  if (!g) return h !== null && h.kind !== 'premios' && h.kind !== 'previsoes'
  if (g === h || h?.kind !== g.kind) return false
  if (g.kind === 'card') return h.kind === 'card' && g.n !== h.n
  return (g.kind === 'cavalos' && g.phase === 'apostas') || (g.kind === 'palavras' && g.phase === 'pronto') || (g.kind === 'impostor' && g.phase === 'ver')
}
export function surpresa(antes: State, s: State, a: Action, ctx: Ctx): State {
  if (!s.duelos || s.duelo || s.desafio || antes.desafio || s.cena || antes.cena || s.game?.kind === 'previsoes' || ctx.sossego || antes.duelo || (a.type !== 'next' && a.type !== 'go') || !intervalo(antes, s)) return s
  const ligados = s.players.filter(p => ctx.online?.includes(p.id)).length
  if (ligados < 2) return s
  if (!s.proxDuelo) return { ...s, proxDuelo: proximo(ctx) }
  return ctx.now < s.proxDuelo ? s : novoDuelo(s, ctx)
}
