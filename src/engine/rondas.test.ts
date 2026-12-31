import { describe, expect, it } from 'vitest'
import { CARREGA, contaRonda, DEFENDE, DESVIA, DISPARA, novaRonda, resolver, RONDAS } from './mini'
import { initial, reduce } from './reducer'
import type { Action, Ronda, State, TipoDuelo } from './types'
import { publicView } from './views'

const joga = (tipo: TipoDuelo, ...js: [number, number][]) => js.reduce<Ronda>((r, [a, b]) => resolver(tipo, r, a, b), novaRonda())

function duelo(mini: TipoDuelo) {
  let x = 7, now = 1000, s: State = initial()
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  const go = (a: Action) => (s = reduce(s, a, { now, rand, online: s.players.map(p => p.id) }))
  for (const name of ['Ana', 'Rui']) go({ type: 'player.add', name })
  go({ type: 'go', screen: 'menu' })
  const [a, b] = s.players.map(p => p.id), tempo = () => { now += 8000; go({ type: 'timeout' }) }
  go({ type: 'desafio.novo', playerId: a, texto: '', quem: [b], preco: '2 goles', mini })
  go({ type: 'next' }); tempo()
  return { get s() { return s }, a, b, tempo, joga: (p: string, v: number) => go({ type: 'duelo.jogada', playerId: p, v }) }
}

describe('pistola de cowboys', () => {
  it('só dispara quem tem balas, e o escudo para um tiro normal', () => {
    expect(joga('pistola', [DISPARA, CARREGA])).toMatchObject({ ganha: null, balas: [0, 1] })
    expect(joga('pistola', [CARREGA, CARREGA], [DISPARA, CARREGA])).toMatchObject({ ganha: 0, balas: [0, 2] })
    expect(joga('pistola', [CARREGA, CARREGA], [DISPARA, DEFENDE])).toMatchObject({ ganha: null, balas: [0, 1] })
    expect(joga('pistola', [CARREGA, CARREGA], [DISPARA, DISPARA])).toMatchObject({ ganha: null, balas: [0, 0] })
  })
  it('com três balas o tiro fura o escudo e vence um tiro normal', () => {
    const tres: [number, number][] = [[CARREGA, CARREGA], [CARREGA, CARREGA], [CARREGA, DEFENDE]]
    expect(joga('pistola', ...tres, [DISPARA, DEFENDE])).toMatchObject({ ganha: 0, balas: [0, 2] })
    expect(joga('pistola', ...tres, [DISPARA, DISPARA]).ganha).toBe(0)
  })
  it('as escolhas são segredo e o duelo acaba quando alguém acerta', () => {
    const m = duelo('pistola')
    expect(m.s.duelo).toMatchObject({ fase: 'jogo', ron: { n: 0, fase: 'escolha' } })
    m.joga(m.a, DISPARA); expect(m.s.duelo!.ron!.escolhas).toEqual({})
    m.joga(m.a, CARREGA); m.joga(m.a, DEFENDE)
    expect(m.s.duelo!.ron!.escolhas).toEqual({ [m.a]: CARREGA })
    expect(publicView(m.s).duelo).toMatchObject({ ron: { escolhas: {} }, escolheram: [m.a] })
    m.joga(m.b, CARREGA); expect(m.s.duelo!.ron!.fase).toBe('mostra')
    m.joga(m.a, DISPARA); expect(m.s.duelo!.ron!.lances).toHaveLength(1)
    m.tempo(); m.joga(m.a, DISPARA); m.tempo()
    expect(m.s.duelo).toMatchObject({ fase: 'jogo', ron: { fase: 'mostra', ganha: 0 } })
    m.tempo()
    expect(m.s.duelo).toMatchObject({ fase: 'fim', vencedor: m.a, valores: { [m.a]: 2, [m.b]: 0 } })
  })
  it('sem ninguém acertar, acaba empatado', () => {
    const m = duelo('pistola')
    for (let i = 0; i < 2 * RONDAS.pistola!; i++) { expect(m.s.duelo!.fase).toBe('jogo'); m.tempo() }
    expect(m.s.duelo).toMatchObject({ fase: 'fim', vencedor: null })
  })
})

describe('sumo', () => {
  it('forte vence curto, curto apanha quem se desvia, e desviar engana um forte', () => {
    expect(joga('sumo', [80, 30]).pos).toBe(30)
    expect(joga('sumo', [30, DESVIA]).pos).toBe(35)
    expect(joga('sumo', [70, DESVIA]).pos).toBe(-49)
    expect(joga('sumo', [DESVIA, 70]).pos).toBe(49)
    expect(joga('sumo', [100, DESVIA]).ganha).toBe(1)
    expect(joga('sumo', [DESVIA, DESVIA]).pos).toBe(0)
    expect(joga('sumo', [0, DESVIA]).pos).toBe(0)
    expect(joga('sumo', [100, 0], [100, 0])).toMatchObject({ pos: 100, ganha: 0 })
  })
  it('no fim das rondas ganha quem tem mais terreno', () => {
    const m = duelo('sumo')
    m.joga(m.a, 102); expect(m.s.duelo!.ron!.escolhas).toEqual({})
    m.joga(m.a, 20); m.joga(m.b, 60)
    for (let i = 0; i < 2 * RONDAS.sumo! - 1; i++) m.tempo()
    expect(m.s.duelo).toMatchObject({ fase: 'fim', vencedor: m.b })
  })
})

it('há sempre uma frase para cada ronda', () => {
  for (const [tipo, vs] of [['pistola', [0, 1, 2]], ['sumo', [0, 1, 44, 60, 90, 101]]] as [TipoDuelo, number[]][])
    for (const a of vs) for (const b of vs) { const t = contaRonda(tipo, resolver(tipo, { ...novaRonda(), balas: [1, 1] }, a, b), ['Ana', 'Rui']); expect(t).toMatch(/!$/); expect(t).not.toContain('undefined') }
})
