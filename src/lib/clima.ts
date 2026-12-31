import type { Ambiente } from './ambiente'
import { paused } from '../engine/reducer'
import { META_LUZ } from '../engine/grupo'
import type { Pub } from '../engine/views'
import type { Clima } from './musica'

const VOLUME = [0, 0.18, 0.45]
/** As alturas de cada jogo em que só se espera: apostas, preparação, resultados. */
const ESPERA = new Set(['apostas', 'pronto', 'escrever', 'ronda', 'fimRonda', 'fim', 'revelado'])

/** A música é dos menus e das esperas; nas cartas fica muito baixinha, e nos outros jogos ouvem-se os efeitos e as pessoas. falta são os milissegundos até à meia-noite. */
export function climaDe(p: Pub, falta: number): Clima {
  const toca = (x = 1): Clima => ({ toca: true, volume: VOLUME[p.musica] * x })
  const cala: Clima = { toca: false, volume: 0 }
  // a meia-noite tem as suas badaladas
  if (!p.som || !p.musica || (falta < 60_000 && falta > -20_000)) return cala
  if (paused(p)) return toca(0.45)
  if (p.cena) return p.cena.kind === 'tabela' ? toca() : cala
  if (p.desafio || p.duelo) return cala
  const g = p.game
  if (!g) return toca()
  if (g.kind === 'premios' || g.kind === 'previsoes') return toca(0.6)
  if (g.kind === 'torneio') return toca()
  if (g.kind === 'card' || g.kind === 'frases') return toca(0.35)
  // na dança das cadeiras, a música é o jogo
  if (g.kind === 'cadeiras' && g.phase === 'jogo') return { toca: true, volume: VOLUME[2] }
  return 'phase' in g && ESPERA.has(g.phase) ? toca() : cala
}

/** O som de fundo dos jogos de toda a sala, enquanto se joga. */
export function ambienteDe(p: Pub): Ambiente | null {
  const g = p.game, nada: Ambiente = { publico: 0, vento: 0, suspense: 0, coracao: 0, passos: 0 }
  if (!g || !p.som || paused(p) || p.cena || p.desafio || p.duelo) return null
  // o ritmo da corda tem de se ouvir bem: o público só cresce quando um lado está quase
  if (g.kind === 'corda' && g.phase === 'jogo') return { ...nada, publico: 0.15 + 0.4 * Math.min(1, Math.abs(g.pos)) }
  if (g.kind === 'ponte' && (g.phase === 'escolha' || g.phase === 'salto')) {
    const aperto = 1 - g.vivos.length / Math.max(1, g.ids.length)
    return { ...nada, vento: 0.7, suspense: g.phase === 'salto' ? 0.8 : 0.3, coracao: Math.min(1, 0.15 + 0.6 * aperto + (g.phase === 'salto' ? 0.25 : 0)) }
  }
  if (g.kind === 'luz' && g.phase === 'jogo') {
    if (g.luz === 'vermelha') return { ...nada, suspense: 0.45, coracao: 0.3 }
    return { ...nada, publico: 0.1 + 0.25 * Math.min(1, Math.max(0, ...Object.values(g.pos)) / META_LUZ), passos: Math.min(16, 3 + g.ids.length - g.chegada.length) }
  }
  if (g.kind === 'bomba' && g.phase === 'jogo') return { ...nada, suspense: 0.4, coracao: 0.35 + 0.5 * (1 - g.vivos.length / Math.max(1, g.ids.length)) }
  if (g.kind === 'laser' && g.phase === 'jogo') return { ...nada, publico: 0.12 + 0.3 * (1 - g.vivos.length / Math.max(1, g.ids.length)) }
  if (g.kind === 'chao' && (g.phase === 'decorar' || g.phase === 'escolher' || g.phase === 'cair')) return { ...nada, vento: 0.6, suspense: g.phase === 'cair' ? 0.7 : 0.15 }
  if (g.kind === 'cadeiras' && g.phase === 'sentar') return { ...nada, publico: 0.4 }
  return null
}
