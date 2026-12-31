import { expect, it } from 'vitest'
import { conhecerCartas, novoConhecer, POR_FICHA } from './conhecer'
import { initial } from './reducer'
import type { ConhecerGame, State } from './types'

it('Quem Me Conhece: cada jogo sorteia entre todas, sem repetir dentro do mesmo jogo', () => {
  const N = 15, JOGOS = 500, vezes = conhecerCartas.map(() => 0)
  let s: State = { ...initial(), players: Array.from({ length: N }, (_, i) => ({ id: `p${i}`, name: `P${i}`, avatar: '🦊' })) as State['players'] }
  let x = 7; const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let voltaram = 0, antes = new Set<number>()
  for (let j = 0; j < JOGOS; j++) {
    s = novoConhecer(s, { now: 0, rand })
    const qs = Object.values((s.game as ConhecerGame).fichas).flat().map(f => f.q)
    expect(new Set(qs).size).toBe(N * POR_FICHA)
    for (const { q } of (s.game as ConhecerGame).fichas.p0) { vezes[q]++; if (antes.has(q)) voltaram++ }
    antes = new Set(qs)
  }
  // a mesma pessoa recebe todas as perguntas com a mesma frequência
  const media = JOGOS * POR_FICHA / conhecerCartas.length
  expect(Math.min(...vezes)).toBeGreaterThan(media * 0.5)
  expect(Math.max(...vezes)).toBeLessThan(media * 1.6)
  expect(voltaram).toBeGreaterThan(0)
})
