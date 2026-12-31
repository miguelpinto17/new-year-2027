import { aspetoDe, OPCOES, PARTES, type Aspeto } from '../engine/aspeto'
import type { Player } from '../engine/types'
import type { Gente } from '../mini3d/boneco'

const EMOJIS = ['🦊', '🐙', '🦩', '🐸', '🦁', '🐼', '🦄', '🐧', '😎', '🤠', '👽', '🤖']
/** pele, corte, cor do cabelo, barba, óculos e topo, pela ordem de OPCOES */
const ASPETOS = [[1, 0, 5, 0, 0, 1], [4, 2, 0, 0, 1, 0], [0, 3, 7, 0, 0, 3], [2, 6, 9, 1, 2, 0], [3, 4, 1, 0, 3, 0], [1, 1, 2, 3, 0, 6], [0, 5, 4, 0, 0, 2], [5, 0, 0, 2, 2, 0], [2, 7, 0, 1, 1, 0], [1, 3, 8, 0, 0, 5], [4, 5, 1, 0, 0, 7], [0, 2, 3, 0, 1, 4]]
/** Sempre o mesmo elenco: as fotografias do menu e a cena ao vivo têm de coincidir. */
const FIGURANTES: Gente[] = EMOJIS.map((avatar, i) => ({ id: `f${i}`, nome: '', avatar, aspeto: Object.fromEntries(PARTES.map((k, j) => [k, ASPETOS[i][j] ?? (i * (j + 1)) % OPCOES[k].length])) as Aspeto }))

/** Quem aparece no menu: as pessoas da sala e, se faltar gente, figurantes sem nome. */
export const elenco = (ps: Player[]): Gente[] => {
  const g = ps.slice(0, 14).map(p => ({ id: p.id, nome: p.name, avatar: p.avatar, aspeto: aspetoDe(p) }))
  return [...g, ...FIGURANTES.slice(0, Math.max(0, 12 - g.length))]
}
