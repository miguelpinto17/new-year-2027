import { paused } from '../engine/reducer'
import type { Pub } from '../engine/views'
import type { Clima } from './musica'

const VOLUME = [0, 0.18, 0.45]
/** As alturas de cada jogo em que só se espera: apostas, preparação, resultados. */
const ESPERA = new Set(['apostas', 'pronto', 'escrever', 'ronda', 'fimRonda', 'fim', 'revelado'])

/** A música é dos menus e das esperas; a jogar, ouvem-se os efeitos e as pessoas. falta são os milissegundos até à meia-noite. */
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
  return 'phase' in g && ESPERA.has(g.phase) ? toca() : cala
}
