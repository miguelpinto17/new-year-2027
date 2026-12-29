import euNunca from '../data/euNunca.json'
import istoOuAquilo from '../data/istoOuAquilo.json'
import maisProvavel from '../data/maisProvavel.json'
import trivia from '../data/trivia.json'
import facto from '../data/factoOuTreta.json'
import caos from '../data/cartasCaos.json'
import desafios from '../data/desafios.json'
import impostor from '../data/impostor.json'
import type { DeckId, Nivel } from './types'

export const NIVEIS: Nivel[] = ['leve', 'atrevido', 'semFiltro']
export const nivelNome: Record<Nivel | 'tudo', string> = {
  leve: 'Leve', atrevido: 'Atrevido', semFiltro: 'Sem Filtro', tudo: 'Tudo misturado',
}

export const euNuncaCartas = NIVEIS.flatMap(nivel => euNunca[nivel].map(texto => ({ nivel, texto })))
export const istoCartas = istoOuAquilo as [string, string][]
export const provavelCartas = maisProvavel as string[]
export const triviaCartas = trivia as { p: string; o: string[]; c: number }[]
export const factoCartas = facto as { t: string; v: boolean; e: string }[]
export type TipoCaos = 'grupo' | 'desafio' | 'regra' | 'cascata'
export const caosCartas = caos as { tipo: TipoCaos; texto: string; seco?: string }[]
export const caosNome: Record<TipoCaos, string> = {
  grupo: 'Regra de grupo', desafio: 'Desafio rápido', regra: 'Nova regra', cascata: 'Cascata',
}
export const desafioCartas = desafios as string[]
export const impostorCartas = Object.entries(impostor as Record<string, string[]>)
  .flatMap(([tema, ps]) => ps.map(palavra => ({ tema, palavra })))

export const deckSize: Record<DeckId, number> = {
  euNunca: euNuncaCartas.length, istoOuAquilo: istoCartas.length, maisProvavel: provavelCartas.length,
  trivia: triviaCartas.length, facto: factoCartas.length, caos: caosCartas.length, impostor: impostorCartas.length,
}

const goles = (n: number) => `${n} ${n === 1 ? 'gole' : 'goles'}`

/** Troca {bebe 2} por "bebe 2 goles" ou, sem álcool, "faz um desafio". */
export function penalizar(texto: string, seco: boolean): string {
  return texto.replace(/\{(\w+) (\d+)\}/g, (_, verbo: string, n: string) => {
    if (!seco) return `${verbo} ${goles(+n)}`
    const faz: Record<string, string> = {
      bebe: 'faz um desafio', bebes: 'fazes um desafio', bebem: 'fazem um desafio', distribui: 'escolhe quem faz um desafio',
    }
    return faz[verbo] ?? texto
  })
}
export { goles }
