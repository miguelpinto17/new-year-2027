import { expect, it } from 'vitest'
import { AVATARES } from './avatares'
import { initial, reduce } from './reducer'
import type { Action, State } from './types'

it('cada um troca o seu emoji, sem repetidos nem texto, mesmo a meio de um desafio', () => {
  expect(new Set(AVATARES).size).toBe(AVATARES.length)
  let s: State = initial()
  const go = (a: Action) => (s = reduce(s, a, { now: 1, rand: () => 0.3 + s.players.length / 100 }))
  for (const name of ['Ana', 'Rui', 'Zé']) go({ type: 'player.add', name })
  const [a, b, c] = s.players.map(p => p.id)
  const de = (id: string) => s.players.find(p => p.id === id)!.avatar
  go({ type: 'player.avatar', playerId: a, avatar: '👑' })
  expect(de(a)).toBe('👑')
  const antes = de(b)
  go({ type: 'player.avatar', playerId: b, avatar: '👑' })
  go({ type: 'player.avatar', playerId: b, avatar: 'olá' })
  expect(de(b)).toBe(antes)
  go({ type: 'go', screen: 'menu' })
  go({ type: 'desafio.novo', playerId: a, texto: 'x', quem: [b, c], preco: 'y' })
  go({ type: 'player.avatar', playerId: b, avatar: '🚀' })
  expect(s.desafio?.fase).toBe('aberto')
  expect(de(b)).toBe('🚀')
})
