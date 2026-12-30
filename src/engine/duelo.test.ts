import { describe, expect, it } from 'vitest'
import { merito, PENALTIS } from './duelo'
import { juntaXY } from './mini'
import { initial, reduce } from './reducer'
import type { Action, CardGame, State } from './types'
import { publicView } from './views'

function mesa(n: number, ligados = n) {
  let x = 11
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  let now = 1000
  const go = (a: Action) => (s = reduce(s, a, { now, rand, online: s.players.slice(0, ligados).map(p => p.id) }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  return { get s() { return s }, go, passa: (ms: number) => { now += ms } }
}

/** Só esta pessoa joga, e bem. */
function so(m: ReturnType<typeof mesa>, id: string) {
  const d = m.s.duelo!
  if (d.pen) while (m.s.duelo!.fase === 'jogo') {
    const p = m.s.duelo!.pen!
    if (p.fase === 'escolha') { for (const [i, x] of d.quem.entries()) m.go({ type: 'duelo.jogada', playerId: x, v: d.quem[p.n % 2] === id ? i : 1 }) }
    m.passa(11_000); m.go({ type: 'timeout' })
  }
  else if (d.tipo === 'shot' || d.tipo === 'setas' || d.tipo === 'torre') for (let i = 0; i < 3; i++) m.go({ type: 'duelo.jogada', playerId: id, v: d.tipo === 'setas' ? juntaXY(0, 0) : d.tipo === 'shot' ? 1400 : 0 })
  else m.go({ type: 'duelo.valor', playerId: id, v: d.tipo === 'relogio' ? 7000 : 60 })
}

describe('duelo', () => {
  it('quem ganha em cada jogo', () => {
    expect(merito('toques', 50)).toBeGreaterThan(merito('toques', 40))
    expect(merito('reflexos', 200)).toBeGreaterThan(merito('reflexos', 300))
    expect(merito('reflexos', 900)).toBeGreaterThan(merito('reflexos', -1))
    expect(merito('relogio', 7100)).toBeGreaterThan(merito('relogio', 6500))
    expect(merito('toques', 0)).toBeGreaterThan(merito('toques', undefined))
    expect(new Set(PENALTIS).size).toBe(PENALTIS.length)
  })
  it('interrompe entre cartas, passado o tempo, e devolve o mesmo jogo', () => {
    const m = mesa(6)
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'next' })
    expect(m.s.duelo).toBeNull()
    m.passa(10 * 60_000); m.go({ type: 'next' })
    const d = m.s.duelo!
    const carta = m.s.game as CardGame
    expect(d.fase).toBe('apostas')
    m.go({ type: 'duelo.pronto', playerId: 'intruso' })
    for (const id of d.quem) m.go({ type: 'duelo.pronto', playerId: id })
    expect(m.s.duelo!.fase).toBe('apostas')
    const [a, b] = m.s.players.map(p => p.id).filter(id => !d.quem.includes(id))
    m.go({ type: 'duelo.aposta', playerId: a, em: d.quem[0] }); m.go({ type: 'duelo.aposta', playerId: a, em: d.quem[1] })
    m.go({ type: 'duelo.aposta', playerId: b, em: a }); m.go({ type: 'duelo.aposta', playerId: d.quem[0], em: d.quem[0] })
    expect(m.s.duelo!.apostas).toEqual({ [a]: d.quem[1] })
    expect(publicView(m.s).duelo).toMatchObject({ apostas: {}, apostaram: [a] })
    m.passa(14_000); m.go({ type: 'timeout' })
    expect(m.s.duelo!.fase).toBe('apostas')
    m.passa(1000); m.go({ type: 'timeout' })
    expect(m.s.duelo!.fase).toBe('anuncio')
    expect(publicView(m.s).duelo!.apostas).toEqual({ [a]: d.quem[1] })
    m.passa(6000); m.go({ type: 'timeout' })
    expect(m.s.duelo!.fase).toBe('contagem')
    m.passa(3000); m.go({ type: 'timeout' })
    expect(m.s.duelo!.fase).toBe('jogo')
    so(m, d.quem[1])
    m.passa(33_000); m.go({ type: 'timeout' })
    expect(m.s.duelo).toMatchObject({ fase: 'fim', vencedor: d.quem[1] })
    expect(m.s.contas[d.quem[1]].duelos).toBe(1)
    m.go({ type: 'next' })
    expect(m.s).toMatchObject({ duelo: null, cena: { kind: 'roda', quem: d.quem[0], fase: 'espera' } })
    m.go({ type: 'cena.sair' })
    expect(m.s).toMatchObject({ cena: null, timer: null, screen: 'game', game: carta })
    m.go({ type: 'next' })
    expect(m.s.duelo).toBeNull()
  })
  it('desligado, sem telemóveis ou a meio de uma pergunta não aparece', () => {
    const a = mesa(6)
    a.go({ type: 'set', key: 'duelos', value: false })
    const b = mesa(6, 1)
    for (const m of [a, b]) for (let i = 0; i < 8; i++) { m.go(i ? { type: 'next' } : { type: 'start', id: 'euNunca' }); m.passa(10 * 60_000); expect(m.s.duelo).toBeNull() }
    const c = mesa(6)
    c.go({ type: 'start', id: 'quiz' })
    for (let i = 0; i < 12; i++) { c.go({ type: 'next' }); c.passa(10 * 60_000); expect(c.s.duelo).toBeNull() }
  })
  it('toda a gente joga antes de alguém repetir, e sair cancela', () => {
    const m = mesa(6)
    m.go({ type: 'go', screen: 'menu' })
    const vistos: string[] = []
    for (let i = 0; i < 3; i++) { m.go({ type: 'duelo' }); vistos.push(...m.s.duelo!.quem); m.go({ type: 'next' }); m.go({ type: 'next' }); m.go({ type: 'duelo.sair' }) }
    expect(new Set(vistos).size).toBe(6)
    m.go({ type: 'duelo' })
    expect(publicView(m.s).duelo).toBeTruthy()
    m.go({ type: 'player.remove', id: m.s.duelo!.quem[0] })
    expect(m.s.duelo).toBeNull()
  })
})
