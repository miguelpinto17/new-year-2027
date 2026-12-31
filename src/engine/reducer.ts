import { lerAspeto } from './aspeto'
import { AVATARES } from './avatares'
import { anotar, premiosDaNoite } from './premios'
import { mostrarTabela, passoTabela, pontuar } from './pontos'
import { novoDuelo, passoDuelo, surpresa } from './duelo'
import { daCaixa, ESCREVER_S, novaFrase } from './caixa'
import { adivinhar, conhecerCartas, darFicha, novoConhecer, passoConhecer, responderFicha, sairConhecer, trocarPergunta } from './conhecer'
import { acusar, alvosDe, chamarMissao, devolver, mexerMissao, novaMissao, passoMissao, sortearAgente } from './missao'
import { abrirPrevisoes, avisarPrevisoes, largarPrevisoes, maisTarde, novaPrevisao, passoPrevisoes, sairPrevisoes, votarPrevisao } from './previsoes'
import { marcarRoda, novaRoda, passoRoda } from './roda'
import { chamar, ESPERA, mudarEspera, novoDesafio, passoDesafio } from './desafio'
import { abrirTorneio, marcarTorneio, passoTorneio } from './torneio'
import { eGrupo, idGrupo, mexerGrupo, novoGrupo, passoGrupo, sairGrupo, tempoGrupo } from './grupo'
import { deckSize, euNuncaCartas, quizCartas } from './decks'
import type {
  Action, CardDeck, CardGame, DeckId, GameId, Grupo, ImpostorGame, Player, QuizGame, RaceGame, State, Suit, Timer, WordsGame,
} from './types'

/** online: quem tem telemóvel ligado; sem isso não há duelos. */
export interface Ctx { now: number; rand: () => number; online?: string[]; /** os mesmos, mas também perto da meia-noite */ ligados?: string[]; /** telemóveis ligados; sem nenhum, não há quem escreva frases */ telemoveis?: number; /** perto da meia-noite nada interrompe */ sossego?: boolean; /** milissegundos até à meia-noite */ falta?: number }

export const PISTA = 14
/** Cartas de cada naipe no baralho. Chegam sempre para haver um vencedor. */
const POR_NAIPE = 24
const CORRIDA_MS = 49000
export const TURNO_S = 60
export const LER_S = 4
export const RESPONDER_S = 20
/** Dificuldade de cada pergunta do quiz, por ordem. */
export const ESCADA = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2] as const
export const MAX_NOME = 16
export const MAX_PALAVRA = 30
export const MAX_POR_PESSOA = 10
export const TODOS: GameId[] = [
  'euNunca', 'cavalos', 'corda', 'ponte', 'luz', 'bomba', 'cadeiras', 'laser', 'chao', 'istoOuAquilo', 'maisProvavel', 'quiz', 'conhecer', 'facto', 'palavras', 'impostor', 'surpresa', 'torneio',
]
const SURPRESA: CardDeck[] = ['euNunca', 'maisProvavel', 'istoOuAquilo', 'facto']

export const initial = (): State => ({
  screen: 'lobby', players: [], seco: false, som: true, efeitos: 1, relogio: true, simples: false, nivel: 'tudo',
  used: {}, vote: null, timer: null, game: null, contas: {}, pontos: {}, contados: {}, lugares: {}, cena: null, rodas: true, missoes: [], acusacoes: [], acusou: {}, agentes: {}, proxAgente: 0, previsoes: [], previsoesFeitas: false, previsoesDepois: 0, duelo: null, desafio: null, fila: [], desafiar: true, espera: ESPERA, caixa: [], descanso: {}, proxDesafio: 0, lancados: {}, duelos: true, proxDuelo: 0, duelados: {}, ultimoDuelo: null, fora: [], musica: 2, torneio: null, aviso: null,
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
export const normalize = (n: string) => n.trim().replace(/\s+/g, ' ').slice(0, MAX_NOME)
export const sameName = (a: string, b: string) => normalize(a).toLocaleLowerCase('pt') === normalize(b).toLocaleLowerCase('pt')

/** Tira uma carta ainda não usada; quando o baralho acaba, recomeça. */
function draw(s: State, deck: DeckId, rand: () => number, serve?: (i: number) => boolean): [State, number] {
  let pool = Array.from({ length: deckSize[deck] }, (_, i) => i)
  if (deck === 'euNunca' && s.nivel !== 'tudo') pool = pool.filter(i => euNuncaCartas[i].nivel === s.nivel)
  if (serve) pool = pool.filter(serve)
  let used = s.used[deck] ?? []
  let free = pool.filter(i => !used.includes(i))
  if (!free.length) {
    used = used.filter(i => !pool.includes(i))
    free = pool
  }
  const index = pick(free, rand)
  return [{ ...s, used: { ...s.used, [deck]: [...used, index] } }, index]
}

function drawCard(s: State, id: CardGame['id'], n: number, ctx: Ctx): State {
  const { rand } = ctx
  const deck = id === 'surpresa' ? pick(SURPRESA, rand) : id
  const caixa = daCaixa(s, deck, ctx)
  if (caixa) return {
    ...caixa[0], screen: 'game', timer: null,
    // o número só serve para distinguir as cartas; não diz nada sobre quem a escreveu
    game: { kind: 'card', id, deck, index: 1000 + Math.floor(rand() * 1e6), texto: caixa[1].texto, revealed: false, n, votes: {} },
  }
  const [next, index] = draw(s, deck, rand)
  return {
    ...next, screen: 'game',
    game: { kind: 'card', id, deck, index, revealed: false, n, votes: {} },
    timer: null,
  }
}

function newRace(rand: () => number): RaceGame {
  // PISTA - 1 cartas ficam ao lado da pista, viradas para baixo: fazem recuar um cavalo
  const cards = shuffle(([0, 1, 2, 3] as Suit[]).flatMap(x => Array<Suit>(POR_NAIPE).fill(x)), rand)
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

/** Tempo entre cartas para a corrida durar sempre uns 50 segundos, saia o baralho que sair. */
export const ritmo = (g: RaceGame) => andamento(g).ritmo
export function andamento(g: RaceGame): { feitos: number; passos: number; ritmo: number } {
  const feitos = POR_NAIPE * 4 - (PISTA - 1) - g.deck.length
  let passos = feitos
  for (let x: RaceGame = { ...g, phase: g.phase === 'fim' ? 'fim' : 'corrida' }; x.phase === 'corrida' && x.deck.length; x = raceStep(x)) passos++
  return { feitos, passos, ritmo: Math.round(Math.min(1700, Math.max(700, CORRIDA_MS / passos))) }
}

function newQuiz(s: State, { rand }: Ctx): State {
  const ordem: number[] = []
  for (const d of ESCADA) {
    const [nova, i] = draw(s, 'quiz', rand, x => quizCartas[x].d === d && !ordem.includes(x))
    s = nova
    ordem.push(i)
  }
  return { ...s, screen: 'game', timer: null, game: { kind: 'quiz', phase: 'pronto', ordem, n: 0, answers: {}, pontos: {}, ganhos: {} } }
}

export const valorDe = (d: number) => 100 * (d + 1)
/** Certa: de metade ao valor inteiro, conforme a rapidez. Errada: perde metade. */
export function pontosDe(d: number, certa: boolean, left: number): number {
  const v = valorDe(d)
  return certa ? Math.round((v * (0.5 + 0.5 * Math.min(1, left / (RESPONDER_S * 1000)))) / 10) * 10 : -v / 2
}
function fecharPergunta(s: State, g: QuizGame): State {
  const { d, c } = quizCartas[g.ordem[g.n]]
  const ganhos = Object.fromEntries(Object.entries(g.answers).map(([id, r]) => [id, pontosDe(d, r.o === c, r.left)]))
  const pontos = { ...g.pontos }
  for (const [id, x] of Object.entries(ganhos)) pontos[id] = (pontos[id] ?? 0) + x
  return { ...s, timer: null, game: { ...g, phase: 'resposta', ganhos, pontos } }
}

/** Quem não saiu por um bocado; se forem poucos para jogar, conta com toda a gente. */
function aquiOuTodos(s: State, minimo: number): string[] {
  const todos = s.players.map(p => p.id), aqui = todos.filter(id => !s.fora.includes(id))
  return aqui.length >= minimo ? aqui : todos
}

export const numImpostores = (n: number) => (n >= 9 ? 2 : 1)

function newImpostor(s: State, { rand }: Ctx): State {
  const [next, index] = draw(s, 'impostor', rand)
  const ids = aquiOuTodos(s, 4)
  return {
    ...next, screen: 'game', timer: null,
    game: {
      kind: 'impostor', phase: 'ver', index, seen: [], at: 0, votes: {}, order: shuffle(ids, rand),
      impostors: shuffle(ids, rand).slice(0, numImpostores(ids.length)),
    },
  }
}

const allWords = (g: WordsGame) => Object.values(g.words).flatMap(ws => ws.slice(0, g.porPessoa))
/** Quantas pessoas do grupo saíram por um bocado antes da primeira que está cá. */
const saltos = (s: State, g: Grupo) => Math.max(0, g.ids.findIndex((_, i) => !s.fora.includes(g.ids[(g.turn + i) % g.ids.length])))
export const performer = (s: State, g: WordsGame): Player | undefined => {
  const gr = g.groups[g.at]
  return gr?.ids.length ? s.players.find(p => p.id === gr.ids[(gr.turn + saltos(s, gr)) % gr.ids.length]) : undefined
}

/** O tamanho escolhido é o máximo. Só se passa dele (grupos de 2, número ímpar) para ninguém ficar sozinho. */
export function tamanhos(n: number, tamanho: number): number[] {
  const k = Math.max(2, Math.min(Math.ceil(n / tamanho), Math.floor(n / 2)))
  return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0))
}
function sortearGrupos(s: State, g: WordsGame, rand: () => number): WordsGame {
  const ids = shuffle(aquiOuTodos(s, 4), rand)
  const groups: Grupo[] = tamanhos(ids.length, g.tamanho).map(n => ({ ids: ids.splice(0, n), turn: 0, round: 0, total: 0 }))
  return { ...g, phase: 'grupos', groups, at: 0 }
}
const presentes = (s: State, x: Grupo) => x.ids.filter(id => !s.fora.includes(id)).length
/** Passa a vez ao grupo seguinte com quem explique e quem adivinhe. Se nenhum tiver, basta que tenha gente. de = 0 conta também com o atual. */
function proximoGrupo(s: State, g: WordsGame, de = 1): number {
  for (const serve of [(x: Grupo) => presentes(s, x) > 1, (x: Grupo) => presentes(s, x) > 0, (x: Grupo) => x.ids.length > 0])
    for (let i = de; i < g.groups.length + de; i++) {
      const at = (g.at + i) % g.groups.length
      if (serve(g.groups[at])) return at
    }
  return g.at
}

function endTurn(s: State, g: WordsGame, { rand }: Ctx): State {
  const groups = g.groups.map((x, i) => (i === g.at ? { ...x, turn: x.turn + 1 } : x))
  // a palavra que ficou por acertar abre a vez do grupo seguinte; as outras voltam a baralhar-se
  const base = { ...g, groups, queue: [...g.queue.slice(0, 1), ...shuffle(g.queue.slice(1), rand)] }
  if (g.queue.length) return { ...s, timer: null, game: { ...base, phase: 'fimTurno' } }
  return { ...s, timer: null, game: { ...base, phase: g.round === 2 ? 'fim' : 'fimRonda' } }
}

const novasPalavras = (porPessoa = 3, tamanho = 3): WordsGame => ({
  kind: 'palavras', phase: 'escrever', words: {}, round: 0, porPessoa, tamanho, groups: [], at: 0, queue: [], got: [],
})

function start(s: State, id: GameId, ctx: Ctx): State {
  const clean = { ...s, vote: null, timer: null }
  if (id === 'cavalos') return { ...clean, screen: 'game', game: newRace(ctx.rand) }
  if (idGrupo(id)) return novoGrupo(s, id, ctx)
  if (id === 'impostor') {
    if (s.players.length < 4) return { ...s, aviso: 'O Impostor precisa de pelo menos 4 pessoas no grupo.' }
    return newImpostor(clean, ctx)
  }
  if (id === 'torneio') return abrirTorneio(s, ctx)
  if (id === 'quiz') return newQuiz(clean, ctx)
  if (id === 'conhecer') return s.players.length < 3 ? { ...s, aviso: 'O Quem Me Conhece precisa de pelo menos 3 pessoas no grupo.' } : novoConhecer(clean, ctx)
  if (id === 'palavras') {
    const antes = s.game?.kind === 'palavras' ? s.game : null
    return { ...clean, screen: 'game', game: novasPalavras(antes?.porPessoa, antes?.tamanho) }
  }
  if (ctx.telemoveis && (id === 'euNunca' || id === 'maisProvavel' || id === 'surpresa'))
    return { ...clean, screen: 'game', timer: startTimer(ESCREVER_S, ctx.now), game: { kind: 'frases', id } }
  return drawCard(clean, id, 1, ctx)
}

function next(s: State, ctx: Ctx): State {
  const g = s.game
  if (!g) return s
  if (eGrupo(g)) return passoGrupo(s, g, ctx)
  switch (g.kind) {
    case 'frases': return drawCard(s, g.id, 1, ctx)
    case 'conhecer': return passoConhecer(s, g, ctx)
    case 'card': {
      const votou = Object.keys(g.votes).length > 0
      if (!g.revealed && (g.deck === 'facto' || votou)) return { ...s, timer: null, game: { ...g, revealed: true } }
      // sem votos nos telemóveis, aponta-se à moda antiga
      if (g.deck === 'maisProvavel' && !g.revealed) return s.timer ? s : { ...s, timer: startTimer(3, ctx.now) }
      const depois = drawCard(s, g.id, g.n + 1, ctx)
      return g.roda ? novaRoda(depois, g.roda, ctx) : depois
    }
    case 'previsoes': return passoPrevisoes(s, g, ctx)
    case 'quiz':
      switch (g.phase) {
        case 'pronto': return { ...s, timer: startTimer(LER_S, ctx.now), game: { ...g, phase: 'ler' } }
        case 'ler': return { ...s, timer: startTimer(RESPONDER_S, ctx.now), game: { ...g, phase: 'pergunta' } }
        case 'pergunta': return fecharPergunta(s, g)
        case 'resposta':
          return g.n + 1 < g.ordem.length
            ? { ...s, timer: startTimer(LER_S, ctx.now), game: { ...g, phase: 'ler', n: g.n + 1, answers: {}, ganhos: {} } }
            : { ...s, game: { ...g, phase: 'fim' } }
        case 'fim': return start(s, 'quiz', ctx)
      }
      break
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
        case 'grupos': return { ...s, game: { ...g, phase: 'pronto', at: proximoGrupo(s, g, 0) } }
        case 'pronto':
          return { ...s, timer: startTimer(TURNO_S, ctx.now), game: { ...g, phase: 'turno', got: [], groups: g.groups.map((x, i) => (i === g.at ? { ...x, turn: x.turn + saltos(s, x), vezes: (x.vezes ?? 0) + 1 } : x)) } }
        case 'turno': return s
        case 'fimTurno':
          return { ...s, game: { ...g, phase: 'pronto', at: proximoGrupo(s, g), got: [] } }
        case 'fimRonda':
          return {
            ...s, game: {
              ...g, phase: 'pronto', round: g.round + 1, at: proximoGrupo(s, g), got: [],
              groups: g.groups.map(x => ({ ...x, round: 0, vezes: 0 })), queue: shuffle(allWords(g), ctx.rand),
            },
          }
        case 'fim': return start(s, 'palavras', ctx)
      }
      break
    case 'impostor':
      switch (g.phase) {
        case 'ver': return { ...s, game: { ...g, phase: 'pistas', at: 0 } }
        case 'pistas': {
          // salta quem saiu por um bocado
          const at = g.order.findIndex((id, i) => i > g.at && !s.fora.includes(id))
          return at > 0
            ? { ...s, game: { ...g, at } }
            : { ...s, timer: startTimer(90, ctx.now), game: { ...g, phase: 'discussao' } }
        }
        case 'discussao': return { ...s, timer: null, game: { ...g, phase: 'apontar' } }
        case 'apontar': return { ...s, game: { ...g, phase: 'revelado' } }
        case 'revelado': return start(s, 'impostor', ctx)
      }
      break
    case 'premios':
      return g.n <= g.lista.length ? { ...s, game: { ...g, n: g.n + 1 } } : { ...s, screen: 'menu', game: null }
  }
  return s
}

function timeout(s: State, ctx: Ctx): State {
  const { game: g, timer } = s
  if (!g || !timer || timer.endsAt === null || ctx.now < timer.endsAt) return s
  if (g.kind === 'card') return { ...s, timer: null, game: { ...g, revealed: true } }
  if (eGrupo(g)) return tempoGrupo(s, g, ctx)
  if (g.kind === 'quiz' || g.kind === 'frases' || g.kind === 'conhecer' || g.kind === 'previsoes') return next(s, ctx)
  if (g.kind === 'palavras' && g.phase === 'turno') return endTurn(s, g, ctx)
  if (g.kind === 'impostor' && g.phase === 'discussao') return next(s, ctx)
  return { ...s, timer: null }
}

export const paused = (s: { timer: Timer | null }) => s.timer !== null && s.timer.endsAt === null

const semPessoa = (t: State['torneio'], id: string) => t && { ...t, vitorias: Object.fromEntries(Object.entries(t.vitorias).filter(([x]) => x !== id)) }
/** No Jogo das Palavras, quem volta depois do sorteio entra no grupo mais pequeno. */
function entrarNumGrupo(g: WordsGame, id: string): WordsGame {
  const menor = g.groups.reduce((m, x, i) => (x.ids.length < g.groups[m].ids.length ? i : m), 0)
  return { ...g, groups: g.groups.map((x, i) => (i === menor ? { ...x, ids: [...x.ids, id] } : x)) }
}
/** Se o grupo que ia jogar não tem quem adivinhe e há outro que tem, passa a vez. */
const acertarVez = (s: State): State => (s.game?.kind === 'palavras' && s.game.phase === 'pronto' ? { ...s, game: { ...s.game, at: proximoGrupo(s, s.game, 0) } } : s)
/** “Já venho” e “Já voltei”. */
function sairOuVoltar(s: State, { playerId: id, fora }: { playerId: string; fora: boolean }): State {
  if (!s.players.some(p => p.id === id) || s.fora.includes(id) === fora) return s
  const g = s.game?.kind === 'palavras' && s.game.groups.length ? s.game : null
  // a meio do próprio turno não se sai
  if (fora) return g?.phase === 'turno' && performer(s, g)?.id === id ? s : acertarVez({ ...s, fora: [...s.fora, id] })
  const n = { ...s, fora: s.fora.filter(x => x !== id) }
  return acertarVez(g && !g.groups.some(x => x.ids.includes(id)) ? { ...n, game: entrarNumGrupo(g, id) } : n)
}

function step(s: State, a: Action, ctx: Ctx): State {
  if (a.type === 'zerar') return { ...initial(), seco: s.seco, som: s.som, musica: s.musica, efeitos: s.efeitos, relogio: s.relogio, simples: s.simples, nivel: s.nivel, duelos: s.duelos, desafiar: s.desafiar, espera: s.espera, rodas: s.rodas }
  if (a.type === 'frase.nova') return novaFrase(s, a)
  if (a.type === 'frase.tirar') return s.caixa.some(f => f.id === a.id && f.autor === a.playerId) ? { ...s, caixa: s.caixa.filter(f => f.id !== a.id || f.autor !== a.playerId) } : s
  if (a.type === 'desafio.novo') return novoDesafio(s, a, ctx)
  if (a.type === 'missao.nova') return novaMissao(s, a, ctx)
  if (a.type === 'missao.acusar') return acusar(s, a, ctx)
  if (a.type === 'missao.feita' || a.type === 'missao.recusar' || a.type === 'missao.tirar') return mexerMissao(s, a)
  if (a.type === 'player.fora') return sairOuVoltar(s, a)
  if (a.type === 'musica') return { ...s, musica: a.v }
  if (a.type === 'espera') return mudarEspera(s, a.min, ctx)
  if (a.type === 'efeitos') return { ...s, efeitos: a.v }
  if (a.type === 'player.remove') s = sairPrevisoes({ ...s, fora: s.fora.filter(x => x !== a.id), torneio: semPessoa(s.torneio, a.id), missoes: s.missoes.filter(m => m.autor !== a.id && !alvosDe(m).includes(a.id)), acusacoes: s.acusacoes.filter(x => x.por !== a.id && x.alvo !== a.id) }, a.id, ctx)
  if (a.type === 'player.remove') s = { ...s, caixa: s.caixa.filter(f => f.autor !== a.id), fila: s.fila.filter(d => d.autor !== a.id && !d.quem.includes(a.id)) }
  if (s.desafio) {
    const d = passoDesafio(s, s.desafio, a)
    if (d) return d
    if (['go', 'start', 'vote', 'premios'].includes(a.type) || (a.type === 'player.remove' && [s.desafio.autor, ...s.desafio.quem].includes(a.id))) s = { ...s, desafio: null }
  }
  if (s.duelo) {
    const d = passoDuelo(s, s.duelo, a, ctx)
    if (d) return d
    if (['go', 'start', 'vote', 'premios'].includes(a.type) || (a.type === 'player.remove' && s.duelo.quem.includes(a.id))) s = { ...s, duelo: null, timer: null }
  }
  if (s.cena) {
    const x = s.cena
    if (a.type === 'cena.sair') return { ...(x.kind === 'missao' ? devolver(s, x) : s), timer: null, cena: null }
    const d = x.kind === 'tabela' ? passoTabela(s, a) : x.kind === 'roda' ? passoRoda(s, x, a, ctx) : passoMissao(s, x, a, ctx)
    if (d) return d
    if (['go', 'start', 'vote', 'premios', 'previsoes'].includes(a.type) || (a.type === 'player.remove' && x.kind !== 'tabela' && (x.kind === 'roda' ? [x.quem] : [x.autor, ...alvosDe(x), x.por]).includes(a.id))) {
      // uma acusação interrompida não apaga a missão que estava em curso, a não ser que quem saiu fizesse parte dela
      const o = x.kind === 'missao' ? x.original : undefined
      const fica = o && !(a.type === 'player.remove' && [o.autor, ...alvosDe(o)].includes(a.id))
      s = { ...(x.kind === 'missao' && fica ? devolver(s, x) : s), cena: null, timer: null }
    }
    else if (['skip', 'defend', 'reveal', 'duelo', 'roda', 'tabela', 'race.step'].includes(a.type)) return s
  }
  const tor = passoTorneio(s, a, ctx, (x, id) => start(x, id, ctx))
  if (tor) return tor
  // tudo o que se abre pelo menu já não conta para o torneio
  if (s.torneio?.aDecorrer && ['go', 'start', 'vote', 'premios', 'previsoes'].includes(a.type)) s = { ...s, torneio: { ...s.torneio, aDecorrer: false } }
  const g = s.game
  if (eGrupo(g)) {
    const d = mexerGrupo(s, g, a, ctx)
    if (d) return d
  }
  switch (a.type) {
    case 'torneio.config': case 'torneio.sair': case 'grupo.passo': case 'ponte.escolher': case 'luz.apanhado': case 'bomba.passar': case 'cadeira.sentar': case 'laser.toque': case 'chao.escolher': case 'desafio.chamar': return s
    case 'player.avatar':
      if (!AVATARES.includes(a.avatar) || s.players.some(p => p.avatar === a.avatar)) return s
      return { ...s, players: s.players.map(p => (p.id === a.playerId ? { ...p, avatar: a.avatar } : p)) }
    case 'player.aspeto': {
      const aspeto = lerAspeto(a.aspeto)
      return aspeto ? { ...s, players: s.players.map(p => (p.id === a.playerId ? { ...p, aspeto } : p)) } : s
    }
    case 'player.add': {
      const name = normalize(a.name)
      if (!name) return s
      if (s.players.some(p => sameName(p.name, name))) return { ...s, aviso: `Já há alguém chamado ${name}.` }
      if (s.players.length >= 20) return { ...s, aviso: 'O grupo está cheio (20 pessoas).' }
      const usados = s.players.map(p => p.avatar)
      const avatar = pick(AVATARES.filter(x => !usados.includes(x)), ctx.rand)
      const id = `p${ctx.now.toString(36)}${Math.floor(ctx.rand() * 1e6).toString(36)}`
      const com = { ...s, players: [...s.players, { id, name, avatar }] }
      if (g?.kind === 'conhecer' && g.phase === 'escrever') return darFicha(com, g, id, ctx.rand)
      if (g?.kind !== 'palavras' || !g.groups.length) return com
      return { ...com, game: entrarNumGrupo(g, id) }
    }
    case 'player.remove': {
      const rest = { ...s, players: s.players.filter(p => p.id !== a.id) }
      if (g?.kind === 'impostor') {
        // sem a pessoa, a ronda pode ficar sem impostor: recomeça com outra palavra
        if (g.phase === 'revelado' || !g.order.includes(a.id)) return rest
        return rest.players.length >= 4 ? newImpostor(rest, ctx) : { ...rest, screen: 'menu', game: null, timer: null }
      }
      if (g?.kind === 'palavras' && !g.groups.length) {
        // ainda se escreve: as palavras de quem sai não entram no jogo
        const { [a.id]: _, ...words } = g.words
        return { ...rest, game: { ...g, words } }
      }
      if (g?.kind === 'palavras') {
        const groups = g.groups.map(x => ({ ...x, ids: x.ids.filter(i => i !== a.id) }))
        const game = { ...g, groups }
        if (!groups.some(x => x.ids.length)) return { ...rest, screen: 'menu', game: null, timer: null }
        if (groups[g.at].ids.length) return acertarVez({ ...rest, game })
        if (g.phase === 'turno') return endTurn(rest, game, ctx)
        return g.phase === 'pronto' || g.phase === 'grupos' ? { ...rest, game: { ...game, at: proximoGrupo(rest, game) } } : { ...rest, game }
      }
      if (eGrupo(g)) return sairGrupo(rest, g, a.id)
      if (g?.kind === 'conhecer') return sairConhecer(rest, g, a.id)
      if (g?.kind === 'cavalos') {
        const { [a.id]: _, ...bets } = g.bets
        return { ...rest, game: { ...g, bets } }
      }
      if (g?.kind === 'card')
        return { ...rest, game: { ...g, roda: g.roda === a.id ? undefined : g.roda, votes: Object.fromEntries(Object.entries(g.votes).filter(([de, em]) => de !== a.id && em !== a.id)) } }
      return rest
    }
    case 'set': return { ...s, [a.key]: a.value }
    case 'nivel': return { ...s, nivel: a.value }
    case 'go': return { ...largarPrevisoes(s, ctx), screen: a.screen, game: null, timer: null, vote: null }
    case 'vote': return { ...s, screen: 'menu', game: null, timer: null, vote: shuffle(TODOS.filter(x => x !== 'surpresa' && x !== 'torneio'), ctx.rand).slice(0, 3) }
    case 'start': return start(s, a.id, ctx)
    case 'next': return paused(s) ? s : next(s, ctx)
    case 'skip': {
      if (g?.kind === 'previsoes') return maisTarde(s, g, ctx)
      if (g?.kind === 'impostor') return start(s, 'impostor', ctx)
      if (g?.kind !== 'card') return s
      return drawCard(s, g.id, g.n, ctx)
    }
    case 'reveal':
      if (paused(s)) return s
      if (g?.kind === 'quiz' || g?.kind === 'conhecer') return g.phase === 'pergunta' ? next(s, ctx) : s
      if (g?.kind === 'previsoes') return g.phase === 'ler' ? next(s, ctx) : s
      if (g?.kind === 'impostor') return g.phase === 'apontar' ? next(s, ctx) : s
      return g?.kind === 'card' && !g.revealed && g.deck !== 'euNunca' ? { ...s, timer: null, game: { ...g, revealed: true } } : s
    case 'defend':
      return g?.kind === 'card' && g.deck === 'maisProvavel' && g.revealed ? { ...s, timer: startTimer(30, ctx.now) } : s
    case 'card.vote': {
      const existe = (id: string) => s.players.some(p => p.id === id)
      if (g?.kind !== 'card' || g.revealed || !existe(a.playerId)) return s
      const vale = g.deck === 'istoOuAquilo' || g.deck === 'facto' ? a.to === '0' || a.to === '1' : g.deck === 'maisProvavel' && existe(a.to)
      return vale ? { ...s, game: { ...g, votes: { ...g.votes, [a.playerId]: a.to } } } : s
    }
    case 'ficha.responder': return g?.kind === 'conhecer' ? responderFicha(s, g, a) : s
    case 'ficha.trocar': return g?.kind === 'conhecer' ? trocarPergunta(s, g, a, ctx.rand) : s
    case 'ficha.acabar': return g?.kind === 'conhecer' && (g.phase === 'ronda' || g.phase === 'pessoa') ? { ...s, timer: null, game: { ...g, phase: 'fim' } } : s
    case 'quiz.answer': {
      if (g?.kind === 'conhecer') return s.timer && !paused(s) && s.players.some(p => p.id === a.playerId) ? adivinhar(s, g, a, timeLeft(s.timer, ctx.now), ctx) : s
      if (g?.kind !== 'quiz' || g.phase !== 'pergunta' || !s.timer || paused(s) || g.answers[a.playerId]) return s
      if (!s.players.some(p => p.id === a.playerId) || ![0, 1, 2, 3].includes(a.o)) return s
      return { ...s, game: { ...g, answers: { ...g.answers, [a.playerId]: { o: a.o, left: timeLeft(s.timer, ctx.now) } } } }
    }
    case 'pause': {
      const t = s.timer
      if (!t) return s
      return { ...s, timer: t.endsAt === null ? { ...t, endsAt: ctx.now + t.left } : { ...t, endsAt: null, left: timeLeft(t, ctx.now) } }
    }
    case 'timeout': return timeout(s, ctx)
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
      if (g?.kind !== 'palavras' || g.phase !== 'turno' || paused(s) || !g.queue.length || (a.n !== undefined && a.n !== g.queue.length)) return s
      const [w, ...queue] = g.queue
      const groups = g.groups.map((x, i) => (i === g.at ? { ...x, round: x.round + 1, total: x.total + 1 } : x))
      const game = { ...g, queue, got: [...g.got, w], groups }
      const scored = { ...s, game }
      return queue.length ? scored : endTurn(scored, game, ctx)
    }
    case 'imp.seen': {
      if (g?.kind !== 'impostor' || g.seen.includes(a.playerId) || !g.order.includes(a.playerId)) return s
      return { ...s, game: { ...g, seen: [...g.seen, a.playerId] } satisfies ImpostorGame }
    }
    case 'imp.vote': {
      if (g?.kind !== 'impostor' || g.phase !== 'apontar' || a.to === a.playerId || !g.order.includes(a.playerId) || !g.order.includes(a.to)) return s
      const meus = g.votes[a.playerId] ?? []
      // tocar outra vez tira o voto; tocar numa pessoa a mais troca pelo voto mais antigo
      const novos = meus.includes(a.to) ? meus.filter(x => x !== a.to) : [...meus, a.to].slice(-g.impostors.length)
      const { [a.playerId]: _, ...votes } = g.votes
      return { ...s, game: { ...g, votes: novos.length ? { ...votes, [a.playerId]: novos } : votes } }
    }
    case 'duelo': return s.screen === 'lobby' || s.timer || s.desafio || (g?.kind === 'cavalos' && g.phase === 'corrida') ? s : novoDuelo(s, ctx)
    // um desafio ou um duelo ainda aberto não tem sempre relógio: por cima dele nada se abre
    case 'roda': return s.screen === 'lobby' || s.timer || s.desafio || s.duelo || (g?.kind === 'cavalos' && g.phase === 'corrida') || !s.players.length ? s : novaRoda(s, pick(aquiOuTodos(s, 1), ctx.rand), ctx)
    case 'previsoes': return s.players.length < 3 ? { ...s, aviso: 'As previsões precisam de pelo menos 3 pessoas no grupo.' } : abrirPrevisoes(s, ctx)
    case 'previsao.nova': return novaPrevisao(s, a)
    case 'previsao.tirar': return g?.kind === 'previsoes' && g.phase === 'escrever' ? { ...s, previsoes: s.previsoes.filter(p => p.id !== a.id || p.autor !== a.playerId) } : s
    case 'previsao.votar': return votarPrevisao(s, a)
    case 'cena.sair': case 'roda.girar': case 'missao.reparei': case 'missao.escolher': case 'missao.julgar': case 'missao.decidir': case 'duelo.aposta': return s
    case 'desafio.votar': case 'desafio.voto': case 'desafio.recusar': case 'desafio.decidir': case 'desafio.sair': case 'desafio.limite': case 'desafio.numero': return s
    case 'duelo.sair': case 'duelo.pronto': case 'duelo.valor': case 'duelo.jogada': case 'duelo.recusar': return s
    case 'tabela': return s.screen === 'lobby' || s.timer || s.desafio || s.duelo ? s : mostrarTabela(s, ctx)
    case 'premios': {
      const lista = premiosDaNoite(s)
      if (!lista.length) return { ...s, aviso: 'Ainda não há prémios para dar. Joguem primeiro com os telemóveis.' }
      return { ...s, screen: 'game', vote: null, timer: null, game: { kind: 'premios', lista, n: 0 } }
    }
  }
}

/** Descarta jogos guardados por uma versão anterior do site. */
export function recuperar(s: State): State {
  const g = s.game
  const velho = (g?.kind === 'palavras' && !Array.isArray(g.groups)) || (g?.kind === 'cavalos' && g.side.length !== PISTA - 1)
    || (g?.kind === 'impostor' && !g.votes)
    // as perguntas mudaram de sítio numa versão nova
    || (g?.kind === 'conhecer' && Object.values(g.fichas).flat().some(f => !conhecerCartas[f.q]))
    || (g?.kind === 'card' && (!g.votes || !SURPRESA.includes(g.deck)))
  return { ...initial(), ...s, duelo: s.duelo && { ...s.duelo, apostas: s.duelo.apostas ?? {}, jogadas: s.duelo.jogadas ?? {} }, vote: s.vote?.every(x => TODOS.includes(x)) ? s.vote : null, ...(velho ? { game: null, timer: null, screen: 'menu' as const } : {}) }
}

export function reduce(s: State, a: Action, ctx: Ctx): State {
  const feito = marcarTorneio(s, marcarRoda(s, pontuar(s, anotar(s, step(s.aviso ? { ...s, aviso: null } : s, a, ctx)), ctx), ctx), ctx)
  const quase = surpresa(s, chamarMissao(s, chamar(s, avisarPrevisoes(s, feito, a, ctx), a, ctx), a, ctx), a, ctx)
  const out = sortearAgente(s, quase, a, ctx)
  // um timeout prematuro não deve apagar o aviso nem provocar novo envio
  return a.type === 'timeout' && out.game === s.game && out.cena === s.cena && out.timer === s.timer ? s : out
}
