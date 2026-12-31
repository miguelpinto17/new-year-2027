import type { Ctx } from './reducer'
import type { Action, BombaGame, CadeirasGame, ChaoGame, LaserGame, State, Timer } from './types'

/** Os jogos de eliminação: joga a sala toda e vão saindo pessoas até sobrar uma. */
export type JogoArena = BombaGame | CadeirasGame | LaserGame | ChaoGame
export type ArenaId = JogoArena['kind']
export const ARENAS: readonly ArenaId[] = ['bomba', 'cadeiras', 'laser', 'chao']
export const eArena = (g: { kind: string } | null | undefined): g is JogoArena => !!g && (ARENAS as readonly string[]).includes(g.kind)
export const MINIMO_ARENA: Record<ArenaId, number> = { bomba: 3, cadeiras: 3, laser: 2, chao: 3 }
const NOMES: Record<ArenaId, string> = { bomba: 'A Bomba', cadeiras: 'A Dança das Cadeiras', laser: 'O Salta o Laser', chao: 'O Chão Falso' }

export const BUM_S = 4
export const SENTAR_S = 5
export const RONDA_S = 4.5
export const CAIR_S = 4.4
/** Instante em que o chão falso cai mesmo. Antes só se viram os símbolos. */
export const CAI_MS = 1700
export const LASER_S = 60
/** O salto acompanha o laser: quanto mais depressa ele anda, menos tempo se está no ar e mais certo tem de ser o toque. */
export function saltoLaser(p: number[], i: number) {
  const d = i > 0 && p[i] !== undefined ? p[i] - p[i - 1] : 1600
  return { de: -60, ate: Math.min(380, Math.max(165, d * 0.42)), volta: Math.min(600, d * 0.7) }
}
/** Tocou antes de a música parar: fica atrás de todos os que se sentaram. */
export const CEDO = 90_000
const NADA = 99_000
/** Os símbolos do Chão Falso. */
export const SIMBOLOS = [['🍾', 'a garrafa'], ['🍇', 'as uvas'], ['🎁', 'o presente'], ['🌙', 'a lua'], ['👑', 'a coroa'], ['🍀', 'o trevo'], ['💋', 'o beijo'], ['🎈', 'o balão'], ['⭐', 'a estrela'], ['🎩', 'a cartola'], ['🍋', 'o limão'], ['🦄', 'o unicórnio']] as const
/** O chão tem 4 por 4 ladrilhos. */
export const LADO_CHAO = 4
export const LADRILHOS = LADO_CHAO * LADO_CHAO
const MAX_CHAO = 9

const timer = (s: number, now: number): Timer => ({ total: s * 1000, endsAt: now + s * 1000, left: s * 1000 })
function baralhar<T>(xs: readonly T[], rand: () => number) {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const entre = (a: number, b: number, rand: () => number) => a + Math.floor(rand() * (b - a + 1))
const presentes = (s: State, ctx: Ctx) => s.players.map(p => p.id).filter(id => ctx.ligados?.includes(id))

/** Com muita gente andam várias bombas ao mesmo tempo, para ninguém estar parado e não se arrastar. */
export const quantasBombas = (vivos: number) => (vivos >= 10 ? 3 : vivos >= 6 ? 2 : 1)
/** Quantas pessoas ficam sem cadeira. */
export const quantosSaem = (vivos: number) => Math.max(1, Math.floor(vivos / 4))
/** Em que instantes o laser passa pelos pés: começa devagar e acelera sempre, até ninguém aguentar. Nunca é certinho. */
export function passagens(rand: () => number): number[] {
  const p: number[] = []
  for (let t = 2600; t < LASER_S * 1000 - 700;) {
    p.push(Math.round(t))
    t += Math.max(360, 1600 * 0.95 ** (p.length - 1)) * (0.89 + 0.22 * rand())
  }
  return p
}
export const tempoDecorar = (n: number) => Math.max(1.6, 3.7 - 0.4 * n)
export const tempoEscolher = (n: number) => Math.max(2.6, 4.6 - 0.35 * n)
/** Cada ronda tem mais símbolos diferentes, por isso há menos sítios seguros. A primeira é para apanhar o jeito. */
export function novoMapa(n: number, rand: () => number): number[] {
  const s = baralhar(SIMBOLOS.map((_, i) => i), rand).slice(0, n <= 1 ? 4 : Math.min(SIMBOLOS.length, 4 + 2 * n))
  return baralhar(Array.from({ length: LADRILHOS }, (_, i) => s[i % s.length]), rand)
}

export function novaArena(s: State, id: ArenaId, ctx: Ctx): State {
  const ids = presentes(s, ctx)
  if (ids.length < MINIMO_ARENA[id]) return { ...s, aviso: `${NOMES[id]} precisa de pelo menos ${MINIMO_ARENA[id]} telemóveis ligados.` }
  const base = { phase: 'pronto' as const, ids, vivos: ids, caidos: [], n: 1 }
  const game: JogoArena = id === 'bomba' ? { kind: 'bomba', ...base, bombas: [], resta: 0 }
    : id === 'cadeiras' ? { kind: 'cadeiras', ...base, tempos: {}, saem: [], resta: 0 }
    : id === 'laser' ? { kind: 'laser', ...base, passagens: passagens(ctx.rand), tocou: {}, ultima: 0 }
    : { kind: 'chao', ...base, mapa: [], alvo: null, escolhas: {}, aguentou: false }
  return { ...s, vote: null, screen: 'game', timer: null, game }
}

// ---------- rondas ----------
const armar = (s: State, g: BombaGame, ctx: Ctx): State => {
  const com = baralhar(g.vivos, ctx.rand).slice(0, quantasBombas(g.vivos.length))
  // o relógio que se vê não é o da bomba: esse só a TV sabe, em resta
  return { ...s, timer: timer(60, ctx.now), game: { ...g, phase: 'jogo', bombas: com.map(id => ({ com: id, de: null, v: 0 })), resta: entre(10, 18, ctx.rand) } }
}
const dancar = (s: State, g: CadeirasGame, ctx: Ctx): State => ({ ...s, timer: timer(60, ctx.now), game: { ...g, phase: 'jogo', tempos: {}, saem: [], resta: entre(5, 12, ctx.rand) } })
const mostrarChao = (s: State, g: ChaoGame, ctx: Ctx): State => ({ ...s, timer: timer(tempoDecorar(g.n), ctx.now), game: { ...g, phase: 'decorar', mapa: novoMapa(g.n, ctx.rand), alvo: null, escolhas: {}, aguentou: false } })

export function passoArena(s: State, g: JogoArena, ctx: Ctx): State {
  if (g.phase === 'fim') return novaArena(s, g.kind, ctx)
  if (g.phase !== 'pronto') return s
  const ids = presentes(s, ctx)
  if (ids.length < MINIMO_ARENA[g.kind]) return { ...s, aviso: `${NOMES[g.kind]} precisa de pelo menos ${MINIMO_ARENA[g.kind]} telemóveis ligados.` }
  const com = { ids, vivos: ids }
  switch (g.kind) {
    case 'bomba': return { ...s, timer: timer(3, ctx.now), game: { ...g, ...com, phase: 'contagem' } }
    case 'laser': return { ...s, timer: timer(3, ctx.now), game: { ...g, ...com, phase: 'contagem' } }
    case 'cadeiras': return dancar(s, { ...g, ...com }, ctx)
    case 'chao': return mostrarChao(s, { ...g, ...com }, ctx)
  }
}

/** Saem estas pessoas; se já só resta uma, acabou. */
function sair<G extends JogoArena>(g: G, quem: string[]): G {
  return { ...g, vivos: g.vivos.filter(id => !quem.includes(id)), caidos: [...g.caidos, ...quem.map(id => ({ id, n: g.n }))] }
}
const fim = (s: State, g: JogoArena): State => ({ ...s, timer: null, game: { ...g, phase: 'fim' } as JogoArena })

const rebentar = (s: State, g: BombaGame, ctx: Ctx): State => ({ ...s, timer: timer(BUM_S, ctx.now), game: { ...g, phase: 'bum', resta: 0 } })
function contarCadeiras(s: State, g: CadeirasGame, ctx: Ctx): State {
  // quem não tocou fica atrás de quem tocou cedo demais; a sorte só desempata
  const t = Object.fromEntries(g.vivos.map(id => [id, (g.tempos[id] ?? NADA) + ctx.rand()]))
  const saem = [...g.vivos].sort((a, b) => t[b] - t[a]).slice(0, quantosSaem(g.vivos.length))
  return { ...s, timer: timer(RONDA_S, ctx.now), game: { ...g, phase: 'ronda', saem } }
}
function cairChao(s: State, g: ChaoGame, ctx: Ctx): State {
  // se caíssem todos não havia vencedor: o chão treme, mas aguenta
  const aguentou = !g.vivos.some(id => g.mapa[g.escolhas[id]] === g.alvo)
  return { ...s, timer: timer(CAIR_S, ctx.now), game: { ...g, phase: 'cair', aguentou } }
}
export const caiChao = (g: Pick<ChaoGame, 'vivos' | 'mapa' | 'alvo' | 'escolhas' | 'aguentou'>) => (g.aguentou ? [] : g.vivos.filter(id => g.mapa[g.escolhas[id]] !== g.alvo))

export function tempoArena(s: State, g: JogoArena, ctx: Ctx): State {
  switch (g.kind) {
    case 'bomba':
      if (g.phase === 'contagem') return armar(s, g, ctx)
      if (g.phase === 'jogo') return rebentar(s, g, ctx)
      if (g.phase === 'bum') { const d = { ...sair(g, g.bombas.map(b => b.com)), bombas: [] }; return d.vivos.length <= 1 ? fim(s, d) : armar(s, { ...d, n: g.n + 1 }, ctx) }
      break
    case 'cadeiras':
      if (g.phase === 'jogo') return { ...s, timer: timer(SENTAR_S, ctx.now), game: { ...g, phase: 'sentar', resta: 0 } }
      if (g.phase === 'sentar') return contarCadeiras(s, g, ctx)
      if (g.phase === 'ronda') { const d = sair(g, g.saem); return d.vivos.length <= 1 ? fim(s, d) : dancar(s, { ...d, n: g.n + 1 }, ctx) }
      break
    case 'laser':
      if (g.phase === 'contagem') return { ...s, timer: timer(LASER_S, ctx.now), game: { ...g, phase: 'jogo' } }
      if (g.phase === 'jogo') return fimLaser(s, g)
      break
    case 'chao':
      if (g.phase === 'decorar') return { ...s, timer: timer(tempoEscolher(g.n), ctx.now), game: { ...g, phase: 'escolher', alvo: g.mapa[Math.floor(ctx.rand() * g.mapa.length)] } }
      if (g.phase === 'escolher') return cairChao(s, g, ctx)
      if (g.phase === 'cair') { const d = sair(g, caiChao(g)); return d.vivos.length <= 1 || g.n >= MAX_CHAO ? fim(s, d) : mostrarChao(s, { ...d, n: g.n + 1 }, ctx) }
  }
  return { ...s, timer: null }
}

// ---------- laser ----------
/** Se os últimos caíram na mesma passagem, ganham todos esses: a rede não decide quem caiu primeiro. */
function fimLaser(s: State, g: LaserGame): State {
  if (g.vivos.length) return fim(s, g)
  const max = Math.max(0, ...g.caidos.map(x => x.n))
  return fim(s, { ...g, vivos: g.caidos.filter(x => x.n === max).map(x => x.id), caidos: g.caidos.filter(x => x.n !== max) })
}
const decorrido = (s: State, now: number) => (s.timer?.endsAt ? s.timer.total - (s.timer.endsAt - now) : 0)
function vigiarLaser(s: State, g: LaserGame, v: Record<string, number>, ctx: Ctx): State {
  const t = decorrido(s, ctx.now), feitas = g.passagens.filter(p => p <= t - 5000).length
  // cada telemóvel vai dizendo a quantas passagens já respondeu; quem se cala (sem rede, ecrã apagado) não fica a ganhar por estar parado
  const calados = g.vivos.filter(id => (v[id] ?? 0) < feitas - 1)
  // se metade da sala se cala ao mesmo tempo, a culpa é da rede e não das pessoas
  const mudos = calados.length * 2 >= g.vivos.length && calados.length > 1 ? [] : calados
  let d = g
  for (const id of mudos) d = { ...d, vivos: d.vivos.filter(x => x !== id), caidos: [...d.caidos, { id, n: v[id] ?? 0 }], ultima: t }
  const n = Math.max(1, g.passagens.filter(p => p <= t).length)
  if (d.vivos.length <= 1 && t - d.ultima > 1300) return fimLaser(s, d)
  return d === g && n === g.n ? s : { ...s, game: { ...d, n } }
}
function tocarLaser(s: State, g: LaserGame, id: string, i: number, ctx: Ctx): State {
  const t = decorrido(s, ctx.now)
  if (!g.vivos.includes(id) || i <= (g.tocou[id] ?? -1) || g.passagens[i] === undefined || g.passagens[i] > t + 1500) return s
  return { ...s, game: { ...g, tocou: { ...g.tocou, [id]: i }, vivos: g.vivos.filter(x => x !== id), caidos: [...g.caidos, { id, n: i + 1 }], ultima: t } }
}

/** Devolve null quando a ação não é com estes jogos. */
export function mexerArena(s: State, g: JogoArena, a: Action, ctx: Ctx): State | null {
  const parado = s.timer !== null && s.timer.endsAt === null
  switch (a.type) {
    case 'grupo.passo':
      if (parado || g.phase !== 'jogo') return s
      if (g.kind === 'laser') return vigiarLaser(s, g, a.v, ctx)
      return g.resta > 1 ? { ...s, game: { ...g, resta: g.resta - 1 } } : tempoArena(s, g, ctx)
    case 'bomba.passar': {
      if (g.kind !== 'bomba' || g.phase !== 'jogo' || parado || !g.vivos.includes(a.para)) return s
      const i = g.bombas.findIndex(b => b.com === a.playerId)
      if (i < 0 || g.bombas[i].v !== a.v || g.bombas.some(b => b.com === a.para)) return s
      return { ...s, game: { ...g, bombas: g.bombas.map((b, j) => (j === i ? { com: a.para, de: a.playerId, v: b.v + 1 } : b)) } }
    }
    case 'cadeira.sentar': {
      if (g.kind !== 'cadeiras' || parado || !g.vivos.includes(a.playerId) || g.tempos[a.playerId] !== undefined) return s
      // o toque adiantado pode chegar à TV já depois de a música parar
      if (a.ms < 0 ? g.phase !== 'jogo' && g.phase !== 'sentar' : g.phase !== 'sentar') return s
      return { ...s, game: { ...g, tempos: { ...g.tempos, [a.playerId]: a.ms < 0 ? CEDO : Math.min(SENTAR_S * 1000, a.ms) } } }
    }
    case 'laser.toque': return g.kind === 'laser' && g.phase === 'jogo' && !parado ? tocarLaser(s, g, a.playerId, a.i, ctx) : s
    case 'chao.escolher':
      if (g.kind !== 'chao' || g.phase !== 'escolher' || parado || !g.vivos.includes(a.playerId) || a.v < 0 || a.v >= LADRILHOS) return s
      return { ...s, game: { ...g, escolhas: { ...g.escolhas, [a.playerId]: a.v } } }
    case 'reveal': return g.kind === 'cadeiras' && g.phase === 'sentar' && !parado ? contarCadeiras(s, g, ctx) : s
    default: return null
  }
}

export function sairArena(s: State, g: JogoArena, id: string): State {
  const fica = (xs: string[]) => xs.filter(x => x !== id), ids = fica(g.ids), vivos = fica(g.vivos)
  if (ids.length < 2) return { ...s, screen: 'menu', game: null, timer: null }
  const d = { ...g, ids, vivos, caidos: g.caidos.filter(x => x.id !== id) } as JogoArena
  if (d.kind === 'bomba') {
    // a bomba de quem sai passa a quem não tem nenhuma, para a ronda não ficar sem ela
    const livres = vivos.filter(x => !d.bombas.some(b => b.com === x))
    d.bombas = d.bombas.flatMap(b => { if (b.com !== id) return [b]; const com = livres.shift(); return com ? [{ com, de: null, v: b.v + 1 }] : [] })
  }
  if (d.kind === 'cadeiras') d.saem = fica(d.saem)
  return g.phase !== 'pronto' && g.phase !== 'fim' && vivos.length <= 1 ? fim(s, d) : { ...s, game: d }
}
