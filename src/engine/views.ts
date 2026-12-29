import { decksDe } from './caixa'
import { impostorCartas } from './decks'
import { performer, timeLeft } from './reducer'
import type { CardGame, Desafio, Frase, FrasesGame, ImpostorGame, Player, PremiosGame, QuizGame, RaceGame, State, WordsGame } from './types'

export type PubWords = Omit<WordsGame, 'words' | 'queue' | 'got'> & {
  submitted: string[]; escritas: number; left: number; got: number; gotWords: string[]; performer: Player | null
}
export type PubImpostor = Omit<ImpostorGame, 'impostors' | 'index'> & {
  /** quem já escolheu todos os suspeitos */
  voted: string[]
  tema: string; count: number; reveal: { palavra: string; impostors: string[] } | null
}
/** Antes de revelar, só se sabe quem já votou ou respondeu, nunca em quê. */
export type PubCard = CardGame & { voted: string[] }
export type PubQuiz = Omit<QuizGame, 'ordem'> & { index: number; total: number; answered: string[] }
/** Os prémios por entregar não saem do PC. */
export type PubPremios = PremiosGame & { total: number }
/** Só números: nem as frases nem quem as escreveu saem do PC. */
export type PubFrases = FrasesGame & { pessoas: number; total: number }
export type PubGame = PubCard | PubFrases | PubQuiz | Omit<RaceGame, 'deck' | 'side'> & { side: RaceGame['side'] } | PubWords | PubImpostor | PubPremios
/** Os votos só se sabem no fim. */
export type PubDesafio = Desafio & { votaram: string[] }
export type Pub = Omit<State, 'game' | 'used' | 'contas' | 'proxDuelo' | 'duelados' | 'ultimoDuelo' | 'desafio' | 'fila' | 'descanso' | 'caixa'> & { game: PubGame | null; online: string[]; desafio: PubDesafio | null; /** quem tem um desafio à espera */ fila: string[] }

/** O que pode aparecer na TV e em qualquer telemóvel: sem palavras nem impostores. */
export function publicView(s: State, online: string[] = []): Pub {
  const { used: _u, contas: _c, proxDuelo: _p, duelados: _d, ultimoDuelo: _ud, descanso: _de, caixa, desafio, fila, game: g, ...rest } = s
  let game: PubGame | null
  if (!g) game = null
  else if (g.kind === 'card') game = { ...g, votes: g.revealed ? g.votes : {}, voted: Object.keys(g.votes) }
  else if (g.kind === 'frases') {
    const minhas = caixa.filter(f => decksDe(g.id).includes(f.deck))
    game = { ...g, total: minhas.length, pessoas: new Set(minhas.map(f => f.autor)).size }
  }
  else if (g.kind === 'quiz') {
    const { ordem, ...pub } = g
    game = { ...pub, answers: g.phase === 'resposta' ? g.answers : {}, answered: Object.keys(g.answers), index: ordem[g.n], total: ordem.length }
  }
  else if (g.kind === 'cavalos') {
    const { deck: _d, ...pub } = g
    game = { ...pub, side: g.side.slice(0, g.flipped) }
  } else if (g.kind === 'palavras') {
    const { words, queue, got, ...pub } = g
    const acabou = g.phase !== 'turno'
    game = {
      ...pub, submitted: Object.keys(words).filter(id => words[id].length >= g.porPessoa),
      escritas: Object.values(words).reduce((n, w) => n + Math.min(w.length, g.porPessoa), 0), left: queue.length, got: got.length,
      gotWords: acabou ? got : [], performer: performer(s, g) ?? null,
    }
  } else if (g.kind === 'premios') game = { ...g, lista: g.lista.slice(0, g.n), total: g.lista.length }
  else {
    const { impostors, index, ...pub } = g
    game = {
      ...pub, tema: impostorCartas[index].tema, count: impostors.length,
      votes: g.phase === 'revelado' ? g.votes : {}, voted: Object.keys(g.votes).filter(id => g.votes[id].length === impostors.length),
      reveal: g.phase === 'revelado' ? { palavra: impostorCartas[index].palavra, impostors } : null,
    }
  }
  return {
    ...rest, game, online, fila: fila.map(d => d.autor),
    desafio: desafio && { ...desafio, votos: desafio.fase === 'fim' ? desafio.votos : {}, votaram: Object.keys(desafio.votos) },
  }
}

export interface Priv {
  id: string
  /** milissegundos até poder lançar outro desafio, e o meu voto no que está a decorrer */
  descanso: number
  votoDesafio: 0 | 1 | null
  /** as minhas frases que ainda não saíram */
  frases: Omit<Frase, 'autor'>[]
  words: string[] | null
  current: string | null
  /** o meu voto ou a minha resposta, enquanto ainda é segredo */
  vote: string | null
  impostor: { souImpostor: boolean; palavra: string | null; tema: string; suspeitos: string[] } | null
}

/** O que só uma pessoa pode ver. Ao impostor nunca se envia a palavra. */
export function privateView(s: State, id: string, now = 0): Priv {
  const g = s.game
  const priv: Priv = { id, descanso: Math.max(0, (s.descanso[id] ?? 0) - now), votoDesafio: s.desafio?.votos[id] ?? null, frases: s.caixa.filter(f => f.autor === id).map(({ autor: _, ...f }) => f), words: null, current: null, vote: null, impostor: null }
  if (g?.kind === 'card') priv.vote = g.votes[id] ?? null
  if (g?.kind === 'quiz' && g.answers[id]) priv.vote = String(g.answers[id].o)
  if (g?.kind === 'palavras') {
    priv.words = g.words[id] ?? null
    if (g.phase === 'turno' && performer(s, g)?.id === id) priv.current = g.queue[0] ?? null
  }
  if (g?.kind === 'impostor' && g.order.includes(id)) {
    const sou = g.impostors.includes(id)
    const { tema, palavra } = impostorCartas[g.index]
    priv.impostor = { souImpostor: sou, palavra: sou ? null : palavra, tema, suspeitos: g.votes[id] ?? [] }
  }
  return priv
}

/** Os relógios dos aparelhos diferem: para fora segue o tempo que falta. */
export const freezeTimer = (p: Pub, now: number): Pub =>
  p.timer ? { ...p, timer: { ...p.timer, left: timeLeft(p.timer, now) } } : p
export const thawTimer = (p: Pub, now: number): Pub =>
  p.timer && p.timer.endsAt !== null ? { ...p, timer: { ...p.timer, endsAt: now + p.timer.left } } : p
