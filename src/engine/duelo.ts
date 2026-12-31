import penaltis from '../data/penaltis.json'
import { desafioCartas } from './decks'
import type { Action, Desafio, Duelo, Penaltis, Ronda, State, TipoDuelo, Timer } from './types'
import type { Ctx } from './reducer'
import { BRACO_MS, esgotou, fimDasRondas, jogadaValida, JOGOS, novaRonda, resolver, RONDAS, MAX_COPOS, novosPenaltis, penaltisAcabados, TORRE_MS, valorDe } from './mini'
import { eGrupo } from './grupo'
import { novaRoda } from './roda'

export const PENALTIS = penaltis as string[]
export const ALVO_MS = 7000
export const TOQUES_MS = 10000
export const APOSTAR_S = 15
/** Tempo para se ver quem apostou em quem, mesmo que os dois já estejam a postos. */
const VER_APOSTAS_S = 6
/** Tempo máximo de cada jogo, com folga para a resposta chegar à TV. */
const LIMITE: Record<TipoDuelo, number> = { toques: 13, reflexos: 14, relogio: 15, penaltis: 10, shot: 30, braco: BRACO_MS / 1000 + 3, torre: TORRE_MS / 1000, setas: 32, rolha: 20, pistola: 7, sumo: 7 }
/** Para a TV acabar de mostrar a última jogada antes de dizer quem ganhou. */
const MOSTRAR: Partial<Record<TipoDuelo, number>> = { shot: 3.4, setas: 2, torre: 2.6, rolha: 2.6, braco: 2.2, toques: 1.8, reflexos: 2.4, relogio: 3 }
export const REMATE_S = 3.6
export const RONDA_S = 3.4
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
  const outros = JOGOS.filter(t => t !== s.ultimoDuelo)
  return montar(s, [a.id, b.id], outros[Math.floor(ctx.rand() * outros.length)], ligados.length > 2, ctx)
}
/** Um desafio para um minijogo, quando chega a vez dele. */
export function dueloDeDesafio(s: State, d: Desafio, ctx: Ctx): State {
  const plateia = !!ctx.online?.some(id => !d.quem.includes(id))
  return montar(s, [d.quem[0], d.quem[1]], d.mini!, plateia, ctx, { autor: d.autor, preco: d.preco })
}
function montar(s: State, quem: string[], tipo: TipoDuelo, plateia: boolean, ctx: Ctx, extra: Pick<Duelo, 'autor' | 'preco'> = {}): State {
  const duelo: Duelo = {
    id: Math.floor(ctx.rand() * 1e9), fase: plateia ? 'apostas' : 'anuncio', tipo, quem, prontos: [], jogadas: {}, apostas: {}, valores: {}, vencedor: null,
    espera: 2000 + Math.round(ctx.rand() * 4000), penalti: Math.floor(ctx.rand() * 1e6), ...extra,
  }
  return { ...s, timer: plateia ? timer(APOSTAR_S, ctx.now) : null, vote: null, ultimoDuelo: tipo, duelo, proxDesafio: ctx.now + s.espera * MIN / 2 }
}

/** Quanto maior, melhor. Sem resposta ou falsa partida é o pior possível. */
export function merito(tipo: TipoDuelo, v: number | undefined): number {
  if (v === undefined || v < 0) return -Infinity
  return tipo === 'reflexos' || tipo === 'shot' ? -v : tipo === 'relogio' ? -Math.abs(v - ALVO_MS) : v
}
export const textoPenalti = (d: Duelo, seco: boolean) => { const l = seco ? desafioCartas : PENALTIS; return l[d.penalti % l.length] }

function acabar(s: State, d: Duelo): State {
  const valores = { ...d.valores }
  for (const [i, id] of d.quem.entries()) {
    const v = d.pen ? d.pen.golos[i] : valorDe(d.tipo, d.jogadas[id], d.penalti)
    if (v !== undefined) valores[id] = v
  }
  const g = d.ron && fimDasRondas(d.tipo, d.ron)
  if (g !== undefined) d.quem.forEach((id, i) => { valores[id] = g === null ? 1 : g === i ? 2 : 0 })
  d = { ...d, valores }
  const [x, y] = d.quem.map(id => merito(d.tipo, d.valores[id]))
  return { ...s, timer: null, duelo: { ...d, fase: 'fim', vencedor: x === y ? null : d.quem[x > y ? 0 : 1] } }
}
/** A última jogada ainda vai no ar: só depois se diz quem ganhou. */
function fechar(s: State, d: Duelo, now: number): State {
  const t = MOSTRAR[d.tipo]
  return t ? { ...s, timer: timer(t, now), duelo: { ...d, fechado: true } } : acabar(s, d)
}
/** Quem não escolheu a tempo vai para onde calhar. */
function rematar(s: State, d: Duelo, p: Penaltis, ctx: Ctx): State {
  const quem = (p.n % 2) as 0 | 1
  const lado = (i: number) => p.escolhas[d.quem[i]] ?? Math.floor(ctx.rand() * 3)
  const r = lado(quem), g = lado(1 - quem), golo = r !== g
  const golos: [number, number] = [p.golos[0] + (golo && quem === 0 ? 1 : 0), p.golos[1] + (golo && quem === 1 ? 1 : 0)]
  return { ...s, timer: timer(REMATE_S, ctx.now), duelo: { ...d, pen: { ...p, fase: 'remate', golos, lances: [...p.lances, { quem, r, d: g, golo }] } } }
}
function seguinteRemate(s: State, d: Duelo, p: Penaltis, now: number): State {
  const n: Penaltis = { ...p, n: p.n + 1, fase: 'escolha', escolhas: {} }
  return penaltisAcabados(n) ? acabar(s, { ...d, pen: n }) : { ...s, timer: timer(LIMITE.penaltis, now), duelo: { ...d, pen: n } }
}
function mostrarRonda(s: State, d: Duelo, r: Ronda, now: number): State {
  const [a, b] = d.quem.map(id => r.escolhas[id] ?? 0)
  return { ...s, timer: timer(RONDA_S, now), duelo: { ...d, ron: resolver(d.tipo, r, a, b) } }
}
function seguinteRonda(s: State, d: Duelo, r: Ronda, now: number): State {
  return fimDasRondas(d.tipo, r) !== undefined ? acabar(s, d) : { ...s, timer: timer(LIMITE[d.tipo], now), duelo: { ...d, ron: { ...r, n: r.n + 1, fase: 'escolha', escolhas: {} } } }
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
      if (d.autor) return sair(s, ctx)
      // quem perde vai à roda; num empate cumprem os dois o mesmo penálti
      const perde = d.vencedor && d.quem.find(id => id !== d.vencedor)
      return perde && s.rodas ? novaRoda(sair(s, ctx), perde, ctx) : sair(s, ctx)
    }
    case 'duelo.aposta': {
      if (d.fase !== 'apostas' || parado || d.quem.includes(a.playerId) || !d.quem.includes(a.em) || !s.players.some(p => p.id === a.playerId)) return s
      return { ...s, duelo: { ...d, apostas: { ...d.apostas, [a.playerId]: a.em } } }
    }
    case 'skip': return !d.autor && (d.fase === 'anuncio' || d.fase === 'apostas') ? novoDuelo(s, ctx, d.quem) : s
    case 'duelo': return d.fase === 'fim' ? novoDuelo(s, ctx) : s
    case 'duelo.sair': return sair(s, ctx)
    case 'duelo.pronto': {
      if ((d.fase !== 'anuncio' && d.fase !== 'apostas') || !d.quem.includes(a.playerId) || d.prontos.includes(a.playerId)) return s
      const n = { ...d, prontos: [...d.prontos, a.playerId] }
      return n.prontos.length === 2 && d.fase === 'anuncio' && !s.timer ? comecar(s, n, ctx.now) : { ...s, duelo: n }
    }
    case 'duelo.recusar': {
      if (!d.autor || a.playerId === d.autor || !d.quem.includes(a.playerId) || (d.fase !== 'apostas' && d.fase !== 'anuncio')) return s
      // sem jogo não há apostas a pagar
      return { ...s, timer: null, duelo: { ...d, fase: 'fim', recusou: true, apostas: {}, vencedor: d.quem.find(id => id !== a.playerId)! } }
    }
    case 'duelo.jogada': {
      const js = d.jogadas[a.playerId] ?? []
      if (d.fase !== 'jogo' || d.fechado || parado || !d.quem.includes(a.playerId) || !Number.isInteger(a.v)) return s
      if (d.pen) {
        if (d.pen.fase !== 'escolha' || a.v < 0 || a.v > 2 || d.pen.escolhas[a.playerId] !== undefined) return s
        const pen = { ...d.pen, escolhas: { ...d.pen.escolhas, [a.playerId]: a.v } }
        return Object.keys(pen.escolhas).length === 2 ? rematar(s, d, pen, ctx) : { ...s, duelo: { ...d, pen } }
      }
      if (d.ron) {
        const i = d.quem.indexOf(a.playerId)
        if (d.ron.fase !== 'escolha' || d.ron.escolhas[a.playerId] !== undefined || !jogadaValida(d.tipo, a.v, d.ron.balas[i])) return s
        const ron = { ...d.ron, escolhas: { ...d.ron.escolhas, [a.playerId]: a.v } }
        return Object.keys(ron.escolhas).length === 2 ? mostrarRonda(s, d, ron, ctx.now) : { ...s, duelo: { ...d, ron } }
      }
      if (!['shot', 'setas', 'torre'].includes(d.tipo) || js.length >= MAX_COPOS || esgotou(d.tipo, js) || Math.abs(a.v) > 900_000) return s
      const n = { ...d, jogadas: { ...d.jogadas, [a.playerId]: [...js, a.v] } }
      return d.quem.every(id => esgotou(d.tipo, n.jogadas[id])) ? fechar(s, n, ctx.now) : { ...s, duelo: n }
    }
    case 'duelo.valor': {
      if (d.pen || d.ron || ['shot', 'setas', 'torre'].includes(d.tipo)) return s
      if (d.fase !== 'jogo' || d.fechado || parado || !d.quem.includes(a.playerId) || d.valores[a.playerId] !== undefined) return s
      const v = Math.max(-1, Math.min(d.tipo === 'toques' || d.tipo === 'braco' ? 300 : 60000, Math.round(a.v)))
      const n = { ...d, valores: { ...d.valores, [a.playerId]: v } }
      return Object.keys(n.valores).length === 2 ? fechar(s, n, ctx.now) : { ...s, duelo: n }
    }
    case 'timeout':
      if (!s.timer || parado || ctx.now < s.timer.endsAt!) return s
      if (d.fase === 'apostas') return fecharApostas(s, d, ctx.now)
      if (d.fase === 'anuncio' && d.prontos.length === 2) return comecar(s, d, ctx.now)
      if (d.fase === 'jogo' && d.pen) return d.pen.fase === 'escolha' ? rematar(s, d, d.pen, ctx) : seguinteRemate(s, d, d.pen, ctx.now)
      if (d.fase === 'jogo' && d.ron) return d.ron.fase === 'escolha' ? mostrarRonda(s, d, d.ron, ctx.now) : seguinteRonda(s, d, d.ron, ctx.now)
      return d.fase === 'contagem' ? { ...s, timer: timer(LIMITE[d.tipo], ctx.now), duelo: { ...d, fase: 'jogo', ...(d.tipo === 'penaltis' ? { pen: novosPenaltis() } : RONDAS[d.tipo] ? { ron: novaRonda() } : {}) } } : d.fase === 'jogo' ? acabar(s, d) : { ...s, timer: null }
    case 'reveal': return d.fase === 'apostas' && !parado ? fecharApostas(s, d, ctx.now) : s
    case 'defend': case 'race.step': return s
    default: return null
  }
}

/** Só interrompe em pausas naturais: nunca a meio de um turno, de uma pergunta ou de uma votação. */
export function intervalo(antes: State, s: State): boolean {
  const g = s.game
  const h = antes.game
  if (s.timer || s.screen === 'lobby') return false
  if (!g) return h !== null && h.kind !== 'premios' && h.kind !== 'previsoes'
  if (g === h || h?.kind !== g.kind) return false
  if (g.kind === 'card') return h.kind === 'card' && g.n !== h.n
  return (eGrupo(g) && g.phase === 'pronto') || (g.kind === 'palavras' && g.phase === 'pronto') || (g.kind === 'impostor' && g.phase === 'ver')
}
export function surpresa(antes: State, s: State, a: Action, ctx: Ctx): State {
  if (!s.duelos || s.duelo || s.desafio || antes.desafio || s.cena || antes.cena || s.game?.kind === 'previsoes' || ctx.sossego || antes.duelo || (a.type !== 'next' && a.type !== 'go') || !intervalo(antes, s)) return s
  const ligados = s.players.filter(p => ctx.online?.includes(p.id)).length
  if (ligados < 2) return s
  if (!s.proxDuelo) return { ...s, proxDuelo: proximo(ctx) }
  if (ctx.now < Math.max(s.proxDuelo, s.proxDesafio)) return s
  return novoDuelo(s, ctx)
}
