import { deckSize, caosCartas, euNuncaCartas } from './decks'
import type {
  Action, CardDeck, CardGame, DeckId, GameId, Grupo, ImpostorGame, Player, RaceGame, State, Suit, Team, Timer, WordsGame,
} from './types'

export interface Ctx { now: number; rand: () => number }

export const PISTA = 7
export const TURNO_S = 45
export const MAX_NOME = 16
export const MAX_PALAVRA = 30
export const MAX_POR_PESSOA = 10
export const TODOS: GameId[] = [
  'euNunca', 'cavalos', 'istoOuAquilo', 'maisProvavel', 'trivia', 'facto', 'caos', 'palavras', 'impostor', 'surpresa',
]
const SURPRESA: CardDeck[] = ['euNunca', 'maisProvavel', 'istoOuAquilo', 'caos', 'facto']
const AVATARES = ['🦊', '🐙', '🦩', '🐸', '🦁', '🐼', '🦄', '🐧', '🦉', '🐝', '🐳', '🦖', '🐨', '🦜', '🐢', '🦔', '🐯', '🐷', '🦋', '🐺']

export const initial = (): State => ({
  screen: 'lobby', players: [], score: [0, 0], seco: false, som: true, relogio: true, nivel: 'tudo',
  used: {}, regras: [], vote: null, timer: null, game: null, aviso: null,
})

export function shuffle<T>(xs: readonly T[], rand: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = <T,>(xs: readonly T[], rand: () => number) => xs[Math.floor(rand() * xs.length)]
const startTimer = (s: number, now: number): Timer => ({ total: s * 1000, endsAt: now + s * 1000, left: s * 1000 })
export const timeLeft = (t: Timer, now: number) => Math.max(0, t.endsAt === null ? t.left : t.endsAt - now)
export const members = (s: State, team: Team) => s.players.filter(p => p.team === team)
export const normalize = (n: string) => n.trim().replace(/\s+/g, ' ').slice(0, MAX_NOME)
export const sameName = (a: string, b: string) => normalize(a).toLocaleLowerCase('pt') === normalize(b).toLocaleLowerCase('pt')

/** Tira uma carta ainda não usada; quando o baralho acaba, recomeça. */
function draw(s: State, deck: DeckId, rand: () => number): [State, number] {
  let pool = Array.from({ length: deckSize[deck] }, (_, i) => i)
  if (deck === 'euNunca' && s.nivel !== 'tudo') pool = pool.filter(i => euNuncaCartas[i].nivel === s.nivel)
  let used = s.used[deck] ?? []
  let free = pool.filter(i => !used.includes(i))
  if (!free.length) {
    used = used.filter(i => !pool.includes(i))
    free = pool
  }
  const index = pick(free, rand)
  return [{ ...s, used: { ...s.used, [deck]: [...used, index] } }, index]
}

function drawCard(s: State, id: CardGame['id'], n: number, turn: number, { now, rand }: Ctx): State {
  const deck = id === 'surpresa' ? pick(SURPRESA, rand) : id
  const [next, index] = draw(s, deck, rand)
  const novaRegra = deck === 'caos' && caosCartas[index].tipo === 'regra'
  return {
    ...next, screen: 'game',
    game: { kind: 'card', id, deck, index, revealed: false, n, turn },
    regras: novaRegra ? [...s.regras.filter(r => r !== index), index].slice(-4) : s.regras,
    timer: deck === 'trivia' ? startTimer(15, now) : null,
  }
}

function newRace(rand: () => number): RaceGame {
  // 48 cartas sem ases: 6 ficam ao lado da pista, viradas para baixo
  const cards = shuffle(([0, 1, 2, 3] as Suit[]).flatMap(x => Array<Suit>(12).fill(x)), rand)
  return {
    kind: 'cavalos', phase: 'apostas', bets: {}, pos: [0, 0, 0, 0], side: cards.slice(0, PISTA - 1),
    deck: cards.slice(PISTA - 1), last: null, flipped: 0, back: null, winner: null,
  }
}

function raceStep(g: RaceGame): RaceGame {
  if (g.phase !== 'corrida' || !g.deck.length) return g
  const [card, ...deck] = g.deck
  const pos = [...g.pos]
  pos[card]++
  if (pos[card] >= PISTA) return { ...g, deck, pos, last: card, back: null, winner: card, phase: 'fim' }
  let { flipped } = g
  let back: Suit | null = null
  if (flipped < g.side.length && Math.min(...pos) > flipped) {
    back = g.side[flipped++]
    pos[back] = Math.max(0, pos[back] - 1)
  }
  return { ...g, deck, pos, last: card, flipped, back }
}

export const numImpostores = (n: number) => (n >= 9 ? 2 : 1)

function newImpostor(s: State, { rand }: Ctx): State {
  const [next, index] = draw(s, 'impostor', rand)
  const ids = s.players.map(p => p.id)
  return {
    ...next, screen: 'game', timer: null,
    game: {
      kind: 'impostor', phase: 'ver', index, seen: [], at: 0, order: shuffle(ids, rand),
      impostors: shuffle(ids, rand).slice(0, numImpostores(ids.length)),
    },
  }
}

const allWords = (g: WordsGame) => Object.values(g.words).flatMap(ws => ws.slice(0, g.porPessoa))
export const performer = (s: State, g: WordsGame): Player | undefined => {
  const gr = g.groups[g.at]
  return gr?.ids.length ? s.players.find(p => p.id === gr.ids[gr.turn % gr.ids.length]) : undefined
}

/** O tamanho escolhido é o máximo. Só se passa dele (grupos de 2, número ímpar) para ninguém ficar sozinho. */
export function tamanhos(n: number, tamanho: number): number[] {
  const k = Math.max(2, Math.min(Math.ceil(n / tamanho), Math.floor(n / 2)))
  return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0))
}
function sortearGrupos(s: State, g: WordsGame, rand: () => number): WordsGame {
  const ids = shuffle(s.players.map(p => p.id), rand)
  const groups: Grupo[] = tamanhos(ids.length, g.tamanho).map(n => ({ ids: ids.splice(0, n), turn: 0, round: 0, total: 0 }))
  return { ...g, phase: 'grupos', groups, at: 0 }
}
/** Passa a vez ao grupo seguinte que ainda tenha gente. */
function proximoGrupo(g: WordsGame): number {
  for (let i = 1; i <= g.groups.length; i++) {
    const at = (g.at + i) % g.groups.length
    if (g.groups[at].ids.length) return at
  }
  return g.at
}

function endTurn(s: State, g: WordsGame, { rand }: Ctx): State {
  const groups = g.groups.map((x, i) => (i === g.at ? { ...x, turn: x.turn + 1 } : x))
  const base = { ...g, groups, queue: shuffle(g.queue, rand) }
  if (g.queue.length) return { ...s, timer: null, game: { ...base, phase: 'fimTurno' } }
  return { ...s, timer: null, game: { ...base, phase: g.round === 2 ? 'fim' : 'fimRonda' } }
}

const novasPalavras = (porPessoa = 3, tamanho = 3): WordsGame => ({
  kind: 'palavras', phase: 'escrever', words: {}, round: 0, porPessoa, tamanho, groups: [], at: 0, queue: [], got: [],
})

function start(s: State, id: GameId, ctx: Ctx): State {
  const clean = { ...s, vote: null, timer: null }
  if (id === 'cavalos') return { ...clean, screen: 'game', game: newRace(ctx.rand) }
  if (id === 'impostor') {
    if (s.players.length < 4) return { ...s, aviso: 'O Impostor precisa de pelo menos 4 pessoas no grupo.' }
    return newImpostor(clean, ctx)
  }
  if (id === 'palavras') {
    const antes = s.game?.kind === 'palavras' ? s.game : null
    return { ...clean, screen: 'game', game: novasPalavras(antes?.porPessoa, antes?.tamanho) }
  }
  return drawCard(clean, id, 1, Math.floor(ctx.rand() * Math.max(1, s.players.length)), ctx)
}

function next(s: State, ctx: Ctx): State {
  const g = s.game
  if (!g) return s
  switch (g.kind) {
    case 'card': {
      if (g.deck === 'maisProvavel' && !g.revealed)
        return s.timer ? s : { ...s, timer: startTimer(3, ctx.now) }
      if ((g.deck === 'trivia' || g.deck === 'facto') && !g.revealed)
        return { ...s, timer: null, game: { ...g, revealed: true } }
      return drawCard(s, g.id, g.n + 1, g.turn + 1, ctx)
    }
    case 'cavalos':
      if (g.phase === 'apostas') return { ...s, game: { ...g, phase: 'corrida' } }
      return g.phase === 'fim' ? { ...s, game: { ...newRace(ctx.rand) } } : s
    case 'palavras':
      switch (g.phase) {
        case 'escrever': {
          if (s.players.length < 4) return { ...s, aviso: 'São precisas pelo menos 4 pessoas no grupo.' }
          const words = allWords(g)
          if (words.length < 6) return { ...s, aviso: 'Faltam palavras: são precisas pelo menos 6.' }
          return { ...s, game: { ...sortearGrupos(s, g, ctx.rand), queue: shuffle(words, ctx.rand) } }
        }
        case 'grupos': return { ...s, game: { ...g, phase: 'pronto' } }
        case 'pronto':
          return { ...s, timer: startTimer(TURNO_S, ctx.now), game: { ...g, phase: 'turno', got: [] } }
        case 'turno': return s
        case 'fimTurno':
          return { ...s, game: { ...g, phase: 'pronto', at: proximoGrupo(g), got: [] } }
        case 'fimRonda':
          return {
            ...s, game: {
              ...g, phase: 'pronto', round: g.round + 1, at: proximoGrupo(g), got: [],
              groups: g.groups.map(x => ({ ...x, round: 0 })), queue: shuffle(allWords(g), ctx.rand),
            },
          }
        case 'fim': return start(s, 'palavras', ctx)
      }
      break
    case 'impostor':
      switch (g.phase) {
        case 'ver': return { ...s, game: { ...g, phase: 'pistas', at: 0 } }
        case 'pistas':
          return g.at + 1 < g.order.length
            ? { ...s, game: { ...g, at: g.at + 1 } }
            : { ...s, timer: startTimer(90, ctx.now), game: { ...g, phase: 'discussao' } }
        case 'discussao': return { ...s, timer: null, game: { ...g, phase: 'apontar' } }
        case 'apontar': return { ...s, game: { ...g, phase: 'revelado' } }
        case 'revelado': return start(s, 'impostor', ctx)
      }
  }
  return s
}

function timeout(s: State, ctx: Ctx): State {
  const { game: g, timer } = s
  if (!g || !timer || timer.endsAt === null || ctx.now < timer.endsAt) return s
  if (g.kind === 'card') return { ...s, timer: null, game: { ...g, revealed: true } }
  if (g.kind === 'palavras' && g.phase === 'turno') return endTurn(s, g, ctx)
  if (g.kind === 'impostor' && g.phase === 'discussao') return next(s, ctx)
  return { ...s, timer: null }
}

export const paused = (s: { timer: Timer | null }) => s.timer !== null && s.timer.endsAt === null

function step(s: State, a: Action, ctx: Ctx): State {
  const g = s.game
  switch (a.type) {
    case 'player.add': {
      const name = normalize(a.name)
      if (!name) return s
      if (s.players.some(p => sameName(p.name, name))) return { ...s, aviso: `Já há alguém chamado ${name}.` }
      if (s.players.length >= 20) return { ...s, aviso: 'O grupo está cheio (20 pessoas).' }
      const usados = s.players.map(p => p.avatar)
      const avatar = pick(AVATARES.filter(x => !usados.includes(x)), ctx.rand)
      const team: Team = members(s, 0).length <= members(s, 1).length ? 0 : 1
      const id = `p${ctx.now.toString(36)}${Math.floor(ctx.rand() * 1e6).toString(36)}`
      const com = { ...s, players: [...s.players, { id, name, avatar, team }] }
      if (g?.kind !== 'palavras' || !g.groups.length) return com
      // quem chega a meio entra no grupo mais pequeno
      const menor = g.groups.reduce((m, x, i) => (x.ids.length < g.groups[m].ids.length ? i : m), 0)
      return { ...com, game: { ...g, groups: g.groups.map((x, i) => (i === menor ? { ...x, ids: [...x.ids, id] } : x)) } }
    }
    case 'player.remove': {
      const rest = { ...s, players: s.players.filter(p => p.id !== a.id) }
      if (g?.kind === 'impostor') {
        // sem a pessoa, a ronda pode ficar sem impostor: recomeça com outra palavra
        if (g.phase === 'revelado') return rest
        return rest.players.length >= 4 ? newImpostor(rest, ctx) : { ...rest, screen: 'menu', game: null, timer: null }
      }
      if (g?.kind === 'palavras' && g.groups.length) {
        const groups = g.groups.map(x => ({ ...x, ids: x.ids.filter(i => i !== a.id) }))
        const game = { ...g, groups }
        if (!groups.some(x => x.ids.length)) return { ...rest, screen: 'menu', game: null, timer: null }
        if (groups[g.at].ids.length) return { ...rest, game }
        if (g.phase === 'turno') return endTurn(rest, game, ctx)
        return g.phase === 'pronto' || g.phase === 'grupos' ? { ...rest, game: { ...game, at: proximoGrupo(game) } } : { ...rest, game }
      }
      if (g?.kind === 'cavalos') {
        const { [a.id]: _, ...bets } = g.bets
        return { ...rest, game: { ...g, bets } }
      }
      return rest
    }
    case 'player.team':
      return { ...s, players: s.players.map(p => (p.id === a.id ? { ...p, team: p.team === 0 ? 1 : 0 } : p)) }
    case 'teams.shuffle': {
      const order = shuffle(s.players.map(p => p.id), ctx.rand)
      return { ...s, players: s.players.map(p => ({ ...p, team: (order.indexOf(p.id) % 2) as Team })) }
    }
    case 'set': return { ...s, [a.key]: a.value }
    case 'nivel': return { ...s, nivel: a.value }
    case 'go': return { ...s, screen: a.screen, game: null, timer: null, vote: null }
    case 'vote': return { ...s, screen: 'menu', game: null, timer: null, vote: shuffle(TODOS.filter(x => x !== 'surpresa'), ctx.rand).slice(0, 3) }
    case 'start': return start(s, a.id, ctx)
    case 'next': return paused(s) ? s : next(s, ctx)
    case 'skip': {
      if (g?.kind === 'impostor') return start(s, 'impostor', ctx)
      if (g?.kind !== 'card') return s
      const regras = g.deck === 'caos' ? s.regras.filter(r => r !== g.index) : s.regras
      return drawCard({ ...s, regras }, g.id, g.n, g.turn, ctx)
    }
    case 'reveal':
      return g?.kind === 'card' && !g.revealed && (g.deck === 'trivia' || g.deck === 'facto') ? next({ ...s, timer: null }, ctx) : s
    case 'pause': {
      const t = s.timer
      if (!t) return s
      return { ...s, timer: t.endsAt === null ? { ...t, endsAt: ctx.now + t.left } : { ...t, endsAt: null, left: timeLeft(t, ctx.now) } }
    }
    case 'timeout': return timeout(s, ctx)
    case 'score': {
      const score: [number, number] = [...s.score]
      score[a.team] = Math.max(0, score[a.team] + a.delta)
      return { ...s, score }
    }
    case 'regra.remove': return { ...s, regras: s.regras.filter(r => r !== a.index) }
    case 'bet': {
      if (g?.kind !== 'cavalos' || g.phase !== 'apostas' || !s.players.some(p => p.id === a.playerId)) return s
      const bets = { ...g.bets }
      if (a.bet) bets[a.playerId] = { suit: a.bet.suit, sips: Math.min(5, Math.max(1, a.bet.sips)) }
      else delete bets[a.playerId]
      return { ...s, game: { ...g, bets } }
    }
    case 'race.step': return g?.kind === 'cavalos' ? { ...s, game: raceStep(g) } : s
    case 'words.submit': {
      if (g?.kind !== 'palavras' || g.phase !== 'escrever' || !s.players.some(p => p.id === a.playerId)) return s
      const words = a.words.map(w => w.trim().slice(0, MAX_PALAVRA)).filter(Boolean).slice(0, g.porPessoa)
      return words.length ? { ...s, game: { ...g, words: { ...g.words, [a.playerId]: words } } } : s
    }
    case 'words.config': {
      if (g?.kind !== 'palavras' || g.phase !== 'escrever') return s
      const entre = (x: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(x)))
      return { ...s, game: { ...g, porPessoa: entre(a.porPessoa, 1, MAX_POR_PESSOA), tamanho: entre(a.tamanho, 2, 4) } }
    }
    case 'groups.shuffle':
      return g?.kind === 'palavras' && g.phase === 'grupos' ? { ...s, game: sortearGrupos(s, g, ctx.rand) } : s
    case 'word.got': {
      if (g?.kind !== 'palavras' || g.phase !== 'turno' || paused(s) || !g.queue.length) return s
      const [w, ...queue] = g.queue
      const groups = g.groups.map((x, i) => (i === g.at ? { ...x, round: x.round + 1, total: x.total + 1 } : x))
      const game = { ...g, queue, got: [...g.got, w], groups }
      const scored = { ...s, game }
      return queue.length ? scored : endTurn(scored, game, ctx)
    }
    case 'word.pass': {
      if (g?.kind !== 'palavras' || g.phase !== 'turno' || paused(s) || g.queue.length < 2) return s
      return { ...s, game: { ...g, queue: [...g.queue.slice(1), g.queue[0]] } }
    }
    case 'imp.seen': {
      if (g?.kind !== 'impostor' || g.seen.includes(a.playerId) || !g.order.includes(a.playerId)) return s
      return { ...s, game: { ...g, seen: [...g.seen, a.playerId] } satisfies ImpostorGame }
    }
  }
}

/** Descarta jogos guardados por uma versão anterior do site. */
export function recuperar(s: State): State {
  const velho = s.game?.kind === 'palavras' && !Array.isArray(s.game.groups)
  return { ...initial(), ...s, ...(velho ? { game: null, timer: null, screen: 'menu' as const } : {}) }
}

export function reduce(s: State, a: Action, ctx: Ctx): State {
  const out = step(s.aviso ? { ...s, aviso: null } : s, a, ctx)
  // um timeout prematuro não deve apagar o aviso nem provocar novo envio
  return a.type === 'timeout' && out.game === s.game && out.timer === s.timer ? s : out
}
