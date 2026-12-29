import type { Ctx } from './reducer'
import type { CardDeck, DeckCaixa, Frase, FrasesGame, State } from './types'

export const MAX_FRASE = 90
/** À espera, por pessoa e por jogo. */
export const MAX_FRASES = 3
export const ESCREVER_S = 60
export const decksDe = (id: FrasesGame['id']): DeckCaixa[] => (id === 'surpresa' ? ['euNunca', 'maisProvavel'] : [id])
/** Uma frase da caixa sai em quase metade das cartas: às vezes logo, às vezes não, para não denunciar quem a acabou de mandar. */
const PROBABILIDADE = 0.45

/** O início já está escrito no ecrã: se a pessoa o repetir, tira-se. */
export function limparFrase(deck: DeckCaixa, x: string): string {
  let t = x.replace(/\s+/g, ' ').trim()
  t = t.replace(deck === 'euNunca' ? /^(eu )?nunca\b[\s.…]*/i : /^(quem )?((é )?(o |a )?mais prov[áa]vel|(tem )?mais probabilidades?)\b[\s.…]*(de\b[\s.…]*)?/i, '').replace(/^[\s.…]+/, '').replace(/[\s?.…]+$/, '')
  // o teclado do telemóvel começa com maiúscula; siglas ficam como estão
  if (/^\p{Lu}(?!\p{Lu})/u.test(t)) t = t[0].toLocaleLowerCase('pt') + t.slice(1)
  return t.slice(0, MAX_FRASE).trim()
}

export function novaFrase(s: State, a: { playerId: string; deck: DeckCaixa; texto: string }): State {
  const texto = limparFrase(a.deck, a.texto)
  if (texto.length < 3 || !s.players.some(p => p.id === a.playerId)) return s
  if (s.caixa.filter(f => f.autor === a.playerId && f.deck === a.deck).length >= MAX_FRASES) return s
  if (s.caixa.some(f => f.deck === a.deck && f.texto.toLocaleLowerCase('pt') === texto.toLocaleLowerCase('pt'))) return s
  const id = Math.max(0, ...s.caixa.map(f => f.id)) + 1
  return { ...s, caixa: [...s.caixa, { id, autor: a.playerId, deck: a.deck, texto }] }
}

/** Tira uma frase ao acaso, ou nada se não calhar. Cada uma sai uma só vez. */
export function daCaixa(s: State, deck: CardDeck, { rand }: Ctx): [State, Frase] | null {
  const minhas = s.caixa.filter(f => f.deck === deck)
  if (!minhas.length || rand() >= PROBABILIDADE) return null
  const f = minhas[Math.floor(rand() * minhas.length)]
  return [{ ...s, caixa: s.caixa.filter(x => x !== f) }, f]
}
