import euNunca from '../data/euNunca.json'
import istoOuAquilo from '../data/istoOuAquilo.json'
import maisProvavel from '../data/maisProvavel.json'
import quiz from '../data/quiz.json'
import facto from '../data/factoOuTreta.json'
import desafios from '../data/desafios.json'
import impostor from '../data/impostor.json'
import type { CardGame, DeckId, Nivel } from './types'

export const NIVEIS: Nivel[] = ['leve', 'atrevido', 'semFiltro']
export const nivelNome: Record<Nivel | 'tudo', string> = {
  leve: 'Picante', atrevido: 'Porco', semFiltro: 'Sem filtro', tudo: 'Tudo misturado',
}

export const euNuncaCartas = NIVEIS.flatMap(nivel => euNunca[nivel].map(texto => ({ nivel, texto })))
export const istoCartas = istoOuAquilo as [string, string][]
export const provavelCartas = maisProvavel as string[]
/** d: 0 fácil, 1 média, 2 difícil. */
export const quizCartas = quiz as { d: 0 | 1 | 2; p: string; o: string[]; c: number }[]
export const factoCartas = facto as { t: string; v: boolean; e: string }[]
export const desafioCartas = desafios as string[]
export const impostorCartas = Object.entries(impostor as Record<string, string[]>)
  .flatMap(([tema, ps]) => ps.map(palavra => ({ tema, palavra })))

export const deckSize: Record<DeckId, number> = {
  euNunca: euNuncaCartas.length, istoOuAquilo: istoCartas.length, maisProvavel: provavelCartas.length,
  quiz: quizCartas.length, facto: factoCartas.length, impostor: impostorCartas.length,
}

/** O texto da carta, venha do baralho ou da caixa de frases. */
export const textoEuNunca = (g: CardGame) => `Eu nunca ${g.texto ?? euNuncaCartas[g.index].texto}`
export const textoProvavel = (g: CardGame) => `Quem tem mais probabilidade de ${g.texto ?? provavelCartas[g.index]}?`

const goles = (n: number) => `${n} ${n === 1 ? 'gole' : 'goles'}`

export { goles }
