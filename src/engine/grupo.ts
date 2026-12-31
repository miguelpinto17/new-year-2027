import { eArena, mexerArena, novaArena, passoArena, sairArena, tempoArena, type JogoArena } from './arena'
import type { Action, CordaGame, GameId, LuzGame, PonteGame, State, Timer } from './types'
import type { Ctx } from './reducer'

/** Os jogos em que toda a sala joga ao mesmo tempo: a corda, a ponte, a luz e os de eliminação. */
type Grupo3 = CordaGame | PonteGame | LuzGame
export type JogoGrupo = Grupo3 | JogoArena
export type GrupoId = JogoGrupo['kind']
export const GRUPO: readonly GrupoId[] = ['corda', 'ponte', 'luz', 'bomba', 'cadeiras', 'laser', 'chao']
export const idGrupo = (id: GameId): id is GrupoId => (GRUPO as readonly string[]).includes(id)
export const eGrupo = (g: { kind: string } | null | undefined): g is JogoGrupo => !!g && (GRUPO as readonly string[]).includes(g.kind)
export const MINIMO = { corda: 2, ponte: 3, luz: 2 } as const
const NOMES = { corda: 'O Puxar a Corda', ponte: 'A Ponte de Vidro', luz: 'O Luz Verde, Luz Vermelha' } as const

/** De quanto em quanto tempo a TV soma o que os telemóveis foram dizendo. */
export const PASSO_MS = 700
export const CORDA_S = 32
export const LUZ_S = 100
export const ESCOLHER_S = 10
export const SALTO_S = 6
/** Instante do salto em que o vidro se parte. Nem a TV nem os telemóveis o dizem antes. */
export const PARTE_MS = 2600
/** Toques para chegar à meta. */
export const META_LUZ = 240
const MAX_RONDAS = 12

const timer = (s: number, now: number): Timer => ({ total: s * 1000, endsAt: now + s * 1000, left: s * 1000 })
function baralhar<T>(xs: T[], rand: () => number) {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** As batidas da corda, em milissegundos desde o início. Vão ficando mais rápidas. */
export const BATIDAS: number[] = (() => {
  const b: number[] = []
  for (let t = 900; t < CORDA_S * 1000 - 200; t += 800 - 300 * (t / (CORDA_S * 1000))) b.push(Math.round(t))
  return b
})()
/** A batida mais próxima deste instante e quanto se falhou. */
export function batida(t: number): { i: number; desvio: number } {
  let i = 0
  while (i + 1 < BATIDAS.length && Math.abs(BATIDAS[i + 1] - t) <= Math.abs(BATIDAS[i] - t)) i++
  return { i, desvio: t - BATIDAS[i] }
}
/** 2 se foi em cheio, 1 se foi perto, 0 se não conta. */
export const pontosBatida = (desvio: number) => (Math.abs(desvio) <= 100 ? 2 : Math.abs(desvio) <= 190 ? 1 : 0)

const presentes = (s: State, ctx: Ctx) => s.players.map(p => p.id).filter(id => ctx.ligados?.includes(id))
/** Quem chega depois do sorteio vai para o lado com menos gente. */
function porLados(lados: [string[], string[]], ids: string[]): [string[], string[]] {
  const l: [string[], string[]] = [lados[0].filter(id => ids.includes(id)), lados[1].filter(id => ids.includes(id))]
  for (const id of ids) if (!l[0].includes(id) && !l[1].includes(id)) l[l[0].length <= l[1].length ? 0 : 1].push(id)
  // se alguém saiu, equilibra
  while (Math.abs(l[0].length - l[1].length) > 1) { const de = l[0].length > l[1].length ? 0 : 1; l[1 - de].push(l[de].pop()!) }
  return l
}

export function novoGrupo(s: State, id: GrupoId, ctx: Ctx): State {
  if (id !== 'corda' && id !== 'ponte' && id !== 'luz') return novaArena(s, id, ctx)
  const ids = presentes(s, ctx)
  if (ids.length < MINIMO[id]) return { ...s, aviso: `${NOMES[id]} precisa de pelo menos ${MINIMO[id]} telemóveis ligados.` }
  const base = { phase: 'pronto' as const, ids }
  const game: Grupo3 = id === 'corda' ? { kind: 'corda', ...base, lados: porLados([[], []], baralhar(ids, ctx.rand)), pos: 0, forca: [0, 0], pontos: {}, visto: {}, vencedor: null }
    : id === 'ponte' ? { kind: 'ponte', ...base, n: 1, vivos: ids, caidos: [], escolhas: {}, parte: null, aguentou: false }
    : { kind: 'luz', ...base, pos: {}, visto: {}, luz: 'verde', n: 1, resta: 5, apanhados: {}, quedas: {}, chegada: [], bebem: [] }
  return { ...s, vote: null, screen: 'game', timer: null, game }
}

export function passoGrupo(s: State, g: JogoGrupo, ctx: Ctx): State {
  if (eArena(g)) return passoArena(s, g, ctx)
  if (g.phase === 'fim') return novoGrupo(s, g.kind, ctx)
  if (g.phase === 'pronto') {
    const ids = presentes(s, ctx)
    if (ids.length < MINIMO[g.kind]) return { ...s, aviso: `${NOMES[g.kind]} precisa de pelo menos ${MINIMO[g.kind]} telemóveis ligados.` }
    if (g.kind === 'ponte') return { ...s, timer: timer(ESCOLHER_S, ctx.now), game: { ...g, phase: 'escolha', ids, vivos: ids } }
    return { ...s, timer: timer(3, ctx.now), game: g.kind === 'corda' ? { ...g, phase: 'contagem', ids, lados: porLados(g.lados, ids) } : { ...g, phase: 'contagem', ids } }
  }
  return g.kind === 'ponte' && g.phase === 'escolha' ? saltar(s, g, ctx) : s
}

/** Acabou o tempo desta fase. */
export function tempoGrupo(s: State, g: JogoGrupo, ctx: Ctx): State {
  if (eArena(g)) return tempoArena(s, g, ctx)
  if (g.kind === 'ponte') return g.phase === 'escolha' ? saltar(s, g, ctx) : g.phase === 'salto' ? depoisDoSalto(s, g, ctx) : { ...s, timer: null }
  if (g.phase === 'contagem') return g.kind === 'corda' ? { ...s, timer: timer(CORDA_S, ctx.now), game: { ...g, phase: 'jogo' } } : { ...s, timer: timer(LUZ_S, ctx.now), game: { ...g, phase: 'jogo', resta: 5 } }
  if (g.phase !== 'jogo') return { ...s, timer: null }
  return g.kind === 'corda' ? fimCorda(s, g) : fimLuz(s, g, ctx)
}

// ---------- corda ----------
const EMPATE = 0.03
const fimCorda = (s: State, g: CordaGame): State => ({ ...s, timer: null, game: { ...g, phase: 'fim', forca: [0, 0], vencedor: Math.abs(g.pos) < EMPATE ? null : g.pos < 0 ? 0 : 1 } })
/** v é o total de pontos de cada um desde o início; perder uma mensagem pelo caminho não estraga nada. */
function novos(visto: Record<string, number>, v: Record<string, number>, ids: string[], max: number): [Record<string, number>, Record<string, number>] {
  const ganho: Record<string, number> = {}
  const depois = { ...visto }
  for (const id of ids) {
    const x = v[id]
    if (x === undefined) continue
    ganho[id] = Math.min(max, Math.max(0, x - (visto[id] ?? 0)))
    depois[id] = x
  }
  return [ganho, depois]
}
/** Conta a média de cada lado, para um lado com mais gente não ganhar só por isso. */
function puxar(s: State, g: CordaGame, v: Record<string, number>, ctx: Ctx): State {
  const [ganho, visto] = novos(g.visto, v, g.ids, 8)
  const pontos = { ...g.pontos }
  for (const [id, x] of Object.entries(ganho)) if (x) pontos[id] = (pontos[id] ?? 0) + x
  const forca = g.lados.map(l => {
    const aqui = l.filter(id => !ctx.ligados || ctx.ligados.includes(id))
    return aqui.length ? aqui.reduce((n, id) => n + (ganho[id] ?? 0), 0) / aqui.length : 0
  }) as [number, number]
  const pos = Math.max(-1, Math.min(1, g.pos + (forca[1] - forca[0]) * 0.07))
  const game = { ...g, visto, pontos, forca, pos }
  return Math.abs(pos) >= 1 ? fimCorda(s, game) : { ...s, game }
}
/** Quem melhor acertou no ritmo. */
export function melhorRitmo(pontos: Record<string, number>): string | null {
  const [a, b] = Object.entries(pontos).sort((x, y) => y[1] - x[1])
  return a && a[1] !== b?.[1] ? a[0] : null
}

// ---------- ponte ----------
/** Quem não escolheu a tempo vai para onde calhar. Quem já caiu empurra a sorte, mas não manda nela. */
function saltar(s: State, g: PonteGame, ctx: Ctx): State {
  const escolhas = { ...g.escolhas }
  for (const id of g.vivos) escolhas[id] ??= ctx.rand() < 0.5 ? 0 : 1
  const peso = [1, 1]
  for (const id of g.ids) if (!g.vivos.includes(id) && escolhas[id] !== undefined) peso[escolhas[id]]++
  const parte: 0 | 1 = ctx.rand() * (peso[0] + peso[1]) < peso[0] ? 0 : 1
  const cai = g.vivos.filter(id => escolhas[id] === parte)
  // se fossem todos ao fundo não havia vencedor: o vidro racha, mas aguenta
  const aguentou = cai.length === g.vivos.length
  return { ...s, timer: timer(SALTO_S, ctx.now), game: { ...g, phase: 'salto', escolhas, parte, aguentou } }
}
function depoisDoSalto(s: State, g: PonteGame, ctx: Ctx): State {
  const cai = g.aguentou ? [] : g.vivos.filter(id => g.escolhas[id] === g.parte)
  const vivos = g.vivos.filter(id => !cai.includes(id))
  const caidos = [...g.caidos, ...cai.map(id => ({ id, n: g.n }))]
  if (vivos.length <= 1 || g.n >= MAX_RONDAS) return { ...s, timer: null, game: { ...g, phase: 'fim', vivos, caidos, parte: null, escolhas: {} } }
  return { ...s, timer: timer(ESCOLHER_S, ctx.now), game: { ...g, phase: 'escolha', n: g.n + 1, vivos, caidos, parte: null, aguentou: false, escolhas: {} } }
}
/** Quem cai primeiro bebe mais. */
export const golesPonte = (n: number) => Math.max(1, 4 - n)

// ---------- luz ----------
/** Quantas pessoas bebem no fim. */
export const quantosBebem = (n: number) => Math.max(1, Math.floor(n / 4))
function fimLuz(s: State, g: LuzGame, ctx: Ctx): State {
  const aqui = g.ids.filter(id => !ctx.ligados || ctx.ligados.includes(id))
  const atras = (aqui.length ? aqui : g.ids).filter(id => !g.chegada.includes(id)).sort((a, b) => (g.pos[a] ?? 0) - (g.pos[b] ?? 0))
  const n = quantosBebem(g.ids.length)
  const corte = g.pos[atras[Math.min(n, atras.length) - 1]] ?? 0
  return { ...s, timer: null, game: { ...g, phase: 'fim', bebem: atras.filter((id, i) => i < n || (g.pos[id] ?? 0) === corte) } }
}
function correr(s: State, g: LuzGame, v: Record<string, number>, ctx: Ctx): State {
  const [ganho, visto] = novos(g.visto, v, g.ids, 9)
  const pos = { ...g.pos }
  for (const [id, x] of Object.entries(ganho)) pos[id] = (pos[id] ?? 0) + x
  // só interessa o primeiro: no mesmo instante, é quem passou mais da meta
  const chegada = g.ids.filter(id => (pos[id] ?? 0) >= META_LUZ).sort((a, b) => pos[b] - pos[a]).slice(0, 1)
  let { luz, n, resta } = g
  if (--resta <= 0) {
    luz = luz === 'verde' ? 'vermelha' : 'verde'
    n++
    resta = luz === 'verde' ? 3 + Math.floor(ctx.rand() * 5) : 3 + Math.floor(ctx.rand() * 3)
  }
  const game: LuzGame = { ...g, visto, pos, chegada, luz, n, resta }
  return chegada.length ? fimLuz(s, game, ctx) : { ...s, game }
}

/** Devolve null quando a ação não é com estes jogos. */
export function mexerGrupo(s: State, g: JogoGrupo, a: Action, ctx: Ctx): State | null {
  if (eArena(g)) return mexerArena(s, g, a, ctx)
  const parado = s.timer !== null && s.timer.endsAt === null
  switch (a.type) {
    case 'grupo.passo': return parado || g.phase !== 'jogo' ? s : g.kind === 'corda' ? puxar(s, g, a.v, ctx) : g.kind === 'luz' ? correr(s, g, a.v, ctx) : s
    case 'ponte.escolher':
      if (g.kind !== 'ponte' || g.phase !== 'escolha' || parado || !g.ids.includes(a.playerId) || (a.v !== 0 && a.v !== 1)) return s
      return { ...s, game: { ...g, escolhas: { ...g.escolhas, [a.playerId]: a.v } } }
    // o telemóvel diz em que luz tocou: se a mensagem demorar, a luz da TV já pode ter voltado a verde
    case 'luz.apanhado': {
      if (g.kind !== 'luz' || g.phase !== 'jogo' || parado || !g.ids.includes(a.playerId) || g.chegada.includes(a.playerId)) return s
      const vermelha = g.luz === 'vermelha' ? g.n : g.n - 1
      if (a.n !== vermelha || vermelha < 2 || g.apanhados[a.playerId] === a.n) return s
      return { ...s, game: { ...g, apanhados: { ...g.apanhados, [a.playerId]: a.n }, quedas: { ...g.quedas, [a.playerId]: (g.quedas[a.playerId] ?? 0) + 1 }, pos: { ...g.pos, [a.playerId]: 0 }, visto: { ...g.visto, [a.playerId]: a.v } } }
    }
    case 'reveal': return g.kind === 'ponte' && g.phase === 'escolha' && !parado ? saltar(s, g, ctx) : s
    default: return null
  }
}

export function sairGrupo(s: State, g: JogoGrupo, id: string): State {
  if (eArena(g)) return sairArena(s, g, id)
  const fica = (xs: string[]) => xs.filter(x => x !== id)
  const ids = fica(g.ids)
  if (ids.length < 2) return { ...s, screen: 'menu', game: null, timer: null }
  if (g.kind === 'corda') return { ...s, game: { ...g, ids, lados: [fica(g.lados[0]), fica(g.lados[1])] } }
  if (g.kind === 'luz') return { ...s, game: { ...g, ids, chegada: fica(g.chegada), bebem: fica(g.bebem) } }
  const vivos = fica(g.vivos), caidos = g.caidos.filter(x => x.id !== id)
  const acabou = g.phase !== 'pronto' && g.phase !== 'fim' && vivos.length <= 1
  return { ...s, ...(acabou ? { timer: null } : {}), game: { ...g, ids, vivos, caidos, ...(acabou ? { phase: 'fim' as const } : {}) } }
}

/** Quem já saiu, ou chegou a meio, só está a ver: pode reagir enquanto os outros jogam. Na ponte, quem caiu vota mas também reage. */
export const soAssiste = (g: { kind: string; phase?: string; ids?: string[]; vivos?: string[] } | null | undefined, id: string) =>
  eGrupo(g as { kind: string }) && g!.phase !== 'pronto' && g!.phase !== 'fim' && !((g!.vivos ?? g!.ids)?.includes(id) ?? true)
