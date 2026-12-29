import { expect, it } from 'vitest'
import { lerAcao } from '../net/protocol'
import { initial, reduce } from './reducer'
import type { Action, State } from './types'

it('começar do zero apaga pessoas, pontos e frases, mas mantém as opções', () => {
  let s: State = initial()
  const go = (a: Action) => (s = reduce(s, a, { now: 1, rand: () => 0.3 }))
  go({ type: 'player.add', name: 'Ana' })
  go({ type: 'set', key: 'seco', value: true })
  go({ type: 'frase.nova', playerId: s.players[0].id, deck: 'euNunca', texto: 'cantei' })
  go({ type: 'start', id: 'euNunca' })
  go(lerAcao({ type: 'zerar' })!)
  expect(s).toEqual({ ...initial(), seco: true })
})
