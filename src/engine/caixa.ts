import type { Ctx } from './reducer'
import type { CardDeck, DeckCaixa, Frase, State } from './types'

export const MAX_FRASE = 90
export const MAX_FRASES = 3
/** Uma frase da caixa sai em quase metade das cartas: às vezes logo, às vezes não, para não denunciar quem a acabou de mandar. */
const PROBABILIDADE = 0.45

/** O início já está escrito no ecrã: se a pessoa o repetir, tira-se. */
export function limparFrase(deck: DeckCaixa, x: string): string {
  let t = x.replace(/\s+/g, ' ').trim()
  t = t.replace(deck === 'euNunca' ? /^(eu )?nunca\b[\s.…]*/i : /^(quem )?(é )?(o |a )?mais prov[áa]vel\b[\s.…]*/i, '').replace(/^[\s.…]+/, '').replace(/[\s?.…]+$/, '')
  // o teclado do telemóvel começa com maiúscula; siglas ficam como estão
  if (/^\p{Lu}(?!\p{Lu})/u.test(t)) t = t[0].toLocaleLowerCase('pt') + t.slice(1)
  return t.slice(0, MAX_FRASE).trim()
}

export function novaFrase(s: State, a: { playerId: string; deck: DeckCaixa; texto: string }): State {
  const texto = limparFrase(a.deck, a.texto)
  if (texto.length < 3 || !s.players.some(p => p.id === a.playerId)) return s
  if (s.caixa.filter(f => f.autor === a.playerId).length >= MAX_FRASES) return s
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
