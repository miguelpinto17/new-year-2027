import { goles } from '../engine/decks'
import { paused } from '../engine/reducer'
import type { Action, CardDeck, GameId } from '../engine/types'
import type { Pub } from '../engine/views'

export const jogos: Record<GameId, { nome: string; desc: string; tempo: string; cor: string; telemoveis?: boolean }> = {
  euNunca: { nome: 'Eu Nunca', desc: 'Quem já fez, bebe', tempo: 'à vontade', cor: '#ff5fae' },
  cavalos: { nome: 'Corrida de Cavalos', desc: 'Aposta num naipe e grita por ele', tempo: '5 min', cor: '#ff6f52' },
  istoOuAquilo: { nome: 'Isto ou Aquilo', desc: 'Escolhe um lado da sala. A minoria bebe', tempo: 'à vontade', cor: '#ff9a1f' },
  maisProvavel: { nome: 'Mais Provável', desc: 'Todos apontam ao mesmo tempo', tempo: 'à vontade', cor: '#ffbf1f' },
  trivia: { nome: 'Trivia Relâmpago', desc: '15 segundos, dedos no ar', tempo: '10 min', cor: '#ffe600' },
  facto: { nome: 'Facto ou Treta?', desc: 'Polegar para cima ou para baixo', tempo: '10 min', cor: '#b6f500' },
  caos: { nome: 'Carta do Caos', desc: 'Regras, desafios e cascatas', tempo: 'à vontade', cor: '#2ee88a' },
  palavras: { nome: 'Jogo das Palavras', desc: 'Descrever, mímica e uma só palavra', tempo: '30 min', cor: '#00d9ff', telemoveis: true },
  impostor: { nome: 'Impostor', desc: 'Alguém não sabe a palavra', tempo: '5 min', cor: '#6cb4ff', telemoveis: true },
  surpresa: { nome: 'Surpresa', desc: 'Cartas de vários jogos, sem escolher', tempo: 'à vontade', cor: '#b98aff' },
}

export const equipas = ['Roxos', 'Cianos'] as const
export const corEquipa = ['text-roxo', 'text-ciano'] as const
export const rondas = [
  { nome: 'Descrever', regra: 'Explica por palavras tuas, sem dizer a palavra nem partes dela.' },
  { nome: 'Mímica', regra: 'Só gestos. Nem uma palavra, nem um som.' },
  { nome: 'Uma só palavra', regra: 'Dizes uma única palavra e o teu grupo adivinha.' },
] as const
export const naipes = [
  { g: '♠\uFE0E', nome: 'Espadas', cor: '#00D9FF', cavalo: 'Trovão', pelagem: { pelo: '#4a3a52', sombra: '#2f2338', crina: '#17101c', meia: '#f4efe8', focinho: '#33263c' } },
  { g: '♥\uFE0E', nome: 'Copas', cor: '#FF5FA8', cavalo: 'Ressaca', pelagem: { pelo: '#b4522a', sombra: '#843617', crina: '#4a1c0e', meia: '#f4efe8', focinho: '#7a3216' } },
  { g: '♦\uFE0E', nome: 'Ouros', cor: '#FFE600', cavalo: 'Foguete', pelagem: { pelo: '#e79a3c', sombra: '#b86f1f', crina: '#fff3d6', meia: '#fff3d6', focinho: '#c98238' } },
  { g: '♣\uFE0E', nome: 'Paus', cor: '#B6F500', cavalo: 'Bagaço', pelagem: { pelo: '#f3eef6', sombra: '#bdb0c9', crina: '#8d7d9c', meia: '#bdb0c9', focinho: '#c9b3bd' } },
] as const

const p = (n: number, seco: boolean) => (seco ? 'faz o desafio' : `bebe ${goles(n)}`)
export function regra(deck: CardDeck, seco: boolean): string {
  switch (deck) {
    case 'euNunca': return `Quem já fez ${p(1, seco)}.`
    case 'istoOuAquilo': return `Cada um vai para um lado da sala. A minoria ${p(1, seco)}. Em empate, perdem todos.`
    case 'maisProvavel': return `O mais apontado ${p(2, seco)} e pode defender-se.`
    case 'trivia': return `Quem errar ${p(1, seco)}. O último a acertar também. Se todos acertarem, quem tem o comando escolhe.`
    case 'facto': return `Quem errar ${p(1, seco)}.`
    case 'caos': return ''
  }
}

export interface Controlo { label: string; action: Action; key: string; tecla: string; tipo?: 'principal' | 'equipa0' | 'equipa1' }
const c = (label: string, action: Action, key: string, tecla = key.toUpperCase(), tipo?: Controlo['tipo']): Controlo => ({ label, action, key, tecla, tipo })
const seguinte = (label: string) => c(label, { type: 'next' }, ' ', 'Espaço', 'principal')

/** A mesma lista serve o comando, o rato e o teclado do PC. */
export function controlos(s: Pub): Controlo[] {
  if (s.screen === 'lobby') return [c('Escolher um jogo', { type: 'go', screen: 'menu' }, ' ', 'Espaço', 'principal')]
  if (s.screen === 'menu') return [
    c(s.vote ? 'Outros três' : 'Votação', { type: 'vote' }, 'v'),
    ...(s.vote ? [c('Ver todos', { type: 'go', screen: 'menu' } as Action, 't')] : []),
    c('Grupo', { type: 'go', screen: 'lobby' }, 'g'),
  ]
  const g = s.game
  const menu = c('Menu', { type: 'go', screen: 'menu' }, 'm')
  if (!g) return [menu]
  const pausa = s.timer && (g.kind !== 'card' || g.deck === 'trivia')
    ? [c(paused(s) ? 'Continuar' : 'Pausa', { type: 'pause' }, 'p', 'P', paused(s) ? 'principal' : undefined)] : []
  if (g.kind === 'card') {
    const saltar = c('Saltar', { type: 'skip' }, 's')
    if (g.deck === 'maisProvavel' && !g.revealed) return s.timer ? [menu] : [seguinte('3, 2, 1, apontem!'), saltar, menu]
    if ((g.deck === 'trivia' || g.deck === 'facto') && !g.revealed)
      return [...(paused(s) ? pausa : [seguinte('Revelar'), ...pausa]), saltar, menu]
    const pontos = g.deck === 'trivia' ? ([0, 1] as const).map(t =>
      c(`+1 ${equipas[t]}`, { type: 'score', team: t, delta: 1 }, String(t + 1), String(t + 1), t ? 'equipa1' : 'equipa0')) : []
    return [seguinte('Próxima carta'), ...pontos, ...(g.revealed ? [] : [saltar]), menu]
  }
  if (g.kind === 'cavalos') {
    if (g.phase === 'corrida') return [menu]
    return [seguinte(g.phase === 'fim' ? 'Nova corrida' : 'Partida!'), menu]
  }
  if (g.kind === 'palavras') {
    if (g.phase === 'turno') return [...pausa, menu]
    const label = {
      escrever: 'Sortear grupos', grupos: 'Começar o jogo', pronto: 'Começar o turno', fimTurno: 'Próximo grupo', fimRonda: 'Próxima ronda', fim: 'Jogar outra vez',
    }[g.phase]
    return [seguinte(label), ...(g.phase === 'grupos' ? [c('Sortear outra vez', { type: 'groups.shuffle' }, 'r')] : []), menu]
  }
  const label = {
    ver: 'Todos viram, começar', pistas: g.at + 1 < g.order.length ? 'Próxima pessoa' : 'Discutir', discussao: 'Votar já',
    apontar: 'Revelar impostores', revelado: 'Outra palavra',
  }[g.phase]
  return [...(paused(s) ? [] : [seguinte(label)]), ...pausa, ...(g.phase === 'ver' ? [c('Trocar palavra', { type: 'skip' }, 's')] : []), menu]
}
