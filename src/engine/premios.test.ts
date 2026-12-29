import { describe, expect, it } from 'vitest'
import { factoCartas } from './decks'
import { anotar, apanhados, premiosDaNoite } from './premios'
import { initial, reduce } from './reducer'
import type { Action, CardGame, ImpostorGame, PremiosGame, State } from './types'
import { privateView, publicView, type PubImpostor } from './views'

function mesa(n: number) {
  let x = 7
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  const go = (a: Action) => (s = reduce(s, a, { now: 1000, rand }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  return { get s() { return s }, ids: s.players.map(p => p.id), go }
}

describe('impostor com votos', () => {
  it('são apanhados os mais votados e o empate salva', () => {
    expect(apanhados({ a: ['x'], b: ['x'], c: ['y'] }, 1)).toEqual(['x'])
    expect(apanhados({ a: ['x'], b: ['y'] }, 1)).toEqual([])
    expect(apanhados({ a: ['x', 'y'], b: ['x', 'y'], c: ['x', 'z'] }, 2).sort()).toEqual(['x', 'y'])
    expect(apanhados({ a: ['x', 'y'], b: ['x', 'z'] }, 2)).toEqual(['x'])
    expect(apanhados({}, 2)).toEqual([])
  })
  it('dois suspeitos por pessoa, em segredo até ao fim', () => {
    const m = mesa(9)
    m.go({ type: 'start', id: 'impostor' })
    const g = () => m.s.game as ImpostorGame
    m.go({ type: 'imp.vote', playerId: m.ids[0], to: m.ids[1] })
    expect(g().votes).toEqual({})
    while (g().phase !== 'apontar') m.go({ type: 'next' })
    const [a, b, c, d] = m.ids
    const votar = (to: string) => m.go({ type: 'imp.vote', playerId: a, to })
    votar(a); votar(b)
    const pub = () => publicView(m.s).game as PubImpostor
    expect(pub().voted).toEqual([])
    votar(c)
    expect(pub()).toMatchObject({ voted: [a], votes: {}, reveal: null })
    votar(d)
    expect(privateView(m.s, a).impostor!.suspeitos).toEqual([c, d])
    votar(d)
    expect(g().votes[a]).toEqual([c])
    m.go({ type: 'reveal' })
    expect(g().phase).toBe('revelado')
    expect(pub().votes).toEqual({ [a]: [c] })
  })
})

describe('prémios da noite', () => {
  it('sem jogos não há prémios', () => {
    const m = mesa(4)
    m.go({ type: 'premios' })
    expect(m.s.game).toBeNull()
    expect(m.s.aviso).toContain('prémios')
  })
  it('conta cada carta uma só vez e só entrega um prémio de cada vez', () => {
    const m = mesa(5)
    m.go({ type: 'start', id: 'facto' })
    const { v } = factoCartas[(m.s.game as CardGame).index]
    m.go({ type: 'card.vote', playerId: m.ids[0], to: v ? '0' : '1' })
    m.go({ type: 'card.vote', playerId: m.ids[1], to: v ? '1' : '0' })
    m.go({ type: 'reveal' }); m.go({ type: 'reveal' })
    expect(m.s.contas[m.ids[0]].treta).toBe(1)
    expect(m.s.contas[m.ids[1]]).toBeUndefined()
    m.go({ type: 'premios' })
    expect(JSON.stringify(publicView(m.s))).not.toContain('Acredita')
    m.go({ type: 'next' })
    expect(JSON.stringify(publicView(m.s))).toContain('Acredita')
    m.go({ type: 'next' })
    expect((m.s.game as PremiosGame).n).toBe(2)
    m.go({ type: 'next' })
    expect(m.s).toMatchObject({ screen: 'menu', game: null })
  })
  it('quiz: melhor e pior; empates grandes ficam por entregar', () => {
    const m = mesa(5)
    const [a, b, c, d] = m.ids
    const quiz = { kind: 'quiz', phase: 'resposta', ordem: [0], n: 0, answers: {}, ganhos: {}, pontos: { [a]: 300, [b]: -100 } } as const
    const s = anotar({ ...m.s, game: { ...quiz, ordem: [0] } }, { ...m.s, game: { ...quiz, ordem: [0], phase: 'fim' } })
    expect(premiosDaNoite(s).map(p => p.quem)).toEqual([[b], [a]])
    const conta = { alvo: 2, quiz: 0, cavalos: 0, treta: 0, minoria: 0, escapou: 0, faro: 0, duelos: 0 }
    expect(premiosDaNoite({ ...m.s, contas: { [a]: conta, [b]: conta, [c]: conta, [d]: conta } })).toEqual([])
  })
})
