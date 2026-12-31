import { expect, it } from 'vitest'
import { initial, recuperar, reduce } from './reducer'
import type { State } from './types'

const ctx = { rand: () => 0.5, now: 1 }
it('o modo simples muda-se e sobrevive a uma noite nova', () => {
  const s = reduce(initial(), { type: 'set', key: 'simples', value: true }, ctx)
  expect(reduce(s, { type: 'zerar' }, ctx).simples).toBe(true)
})
it('uma noite guardada antes de haver modo simples abre com o 3D', () => {
  const { simples: _, ...velho } = initial()
  expect(recuperar(velho as State).simples).toBe(false)
})
