import { impostorCartas } from './decks'
import { performer, timeLeft } from './reducer'
import type { CardGame, ImpostorGame, Player, RaceGame, State, WordsGame } from './types'

export type PubWords = Omit<WordsGame, 'words' | 'queue' | 'got'> & {
  submitted: string[]; escritas: number; left: number; got: number; gotWords: string[]; performer: Player | null
}
export type PubImpostor = Omit<ImpostorGame, 'impostors' | 'index'> & {
  tema: string; count: number; reveal: { palavra: string; impostors: string[] } | null
}
export type PubGame = CardGame | Omit<RaceGame, 'deck' | 'side'> & { side: RaceGame['side'] } | PubWords | PubImpostor
export type Pub = Omit<State, 'game' | 'used'> & { game: PubGame | null; online: string[] }

/** O que pode aparecer na TV e em qualquer telemóvel: sem palavras nem impostores. */
export function publicView(s: State, online: string[] = []): Pub {
  const { used: _u, game: g, ...rest } = s
  let game: PubGame | null
  if (!g || g.kind === 'card') game = g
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
  } else {
    const { impostors, index, ...pub } = g
    game = {
      ...pub, tema: impostorCartas[index].tema, count: impostors.length,
      reveal: g.phase === 'revelado' ? { palavra: impostorCartas[index].palavra, impostors } : null,
    }
  }
  return { ...rest, game, online }
}

export interface Priv {
  id: string
  words: string[] | null
  current: string | null
  impostor: { souImpostor: boolean; palavra: string | null; tema: string } | null
}

/** O que só uma pessoa pode ver. Ao impostor nunca se envia a palavra. */
export function privateView(s: State, id: string): Priv {
  const g = s.game
  const priv: Priv = { id, words: null, current: null, impostor: null }
  if (g?.kind === 'palavras') {
    priv.words = g.words[id] ?? null
    if (g.phase === 'turno' && performer(s, g)?.id === id) priv.current = g.queue[0] ?? null
  }
  if (g?.kind === 'impostor' && g.order.includes(id)) {
    const sou = g.impostors.includes(id)
    const { tema, palavra } = impostorCartas[g.index]
    priv.impostor = { souImpostor: sou, palavra: sou ? null : palavra, tema }
  }
  return priv
}

/** Os relógios dos aparelhos diferem: para fora segue o tempo que falta. */
export const freezeTimer = (p: Pub, now: number): Pub =>
  p.timer ? { ...p, timer: { ...p.timer, left: timeLeft(p.timer, now) } } : p
export const thawTimer = (p: Pub, now: number): Pub =>
  p.timer && p.timer.endsAt !== null ? { ...p, timer: { ...p.timer, endsAt: now + p.timer.left } } : p
