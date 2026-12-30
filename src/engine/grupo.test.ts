import { describe, expect, it } from 'vitest'
import { batida, BATIDAS, ESCOLHER_S, golesPonte, melhorRitmo, META_LUZ, PASSO_MS, pontosBatida, quantosBebem, SALTO_S } from './grupo'
import { initial, reduce } from './reducer'
import type { Action, CordaGame, LuzGame, PonteGame, RaceGame, State, Suit } from './types'
import { privateView, publicView } from './views'

function sala(n = 9, semente = 5) {
  let x = semente, now = 1000
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  let fora: string[] = []
  const go = (a: Action) => (s = reduce(s, a, { now, rand, ligados: s.players.map(p => p.id).filter(id => !fora.includes(id)) }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  go({ type: 'go', screen: 'menu' })
  return { get s() { return s }, go, ids: s.players.map(p => p.id), rand, passa: (ms: number) => { now += ms; go({ type: 'timeout' }) }, desliga: (id: string) => { fora = [...fora, id] } }
}
type Sala = ReturnType<typeof sala>
const todos = (m: Sala, f: (id: string, i: number) => number) => Object.fromEntries(m.ids.map((id, i) => [id, f(id, i)]))

describe('puxar a corda', () => {
  const g = (m: Sala) => m.s.game as CordaGame
  it('sorteia dois lados iguais, ganha a média e não o número de pessoas', () => {
    const m = sala(9)
    m.go({ type: 'start', id: 'corda' })
    expect(g(m).lados.map(l => l.length).sort()).toEqual([4, 5])
    m.go({ type: 'next' }); m.passa(3000)
    expect(g(m).phase).toBe('jogo')
    for (let k = 1; k < 8; k++) m.go({ type: 'grupo.passo', v: todos(m, () => k * 2) })
    expect(g(m).pos).toBeCloseTo(0)
    const forte = g(m).lados[0]
    for (let k = 8; k < 20 && g(m).phase === 'jogo'; k++) m.go({ type: 'grupo.passo', v: todos(m, id => k * (forte.includes(id) ? 4 : 2)) })
    expect(g(m)).toMatchObject({ phase: 'fim', vencedor: 0, pos: -1 })
    m.go({ type: 'next' })
    expect(g(m)).toMatchObject({ phase: 'pronto', pos: 0 })
  })
  it('no fim do tempo ganha quem vai à frente; quem perde a ligação não pesa no seu lado', () => {
    const m = sala(4)
    m.go({ type: 'start', id: 'corda' }); m.go({ type: 'next' }); m.passa(3000)
    m.desliga(g(m).lados[1][0])
    for (let k = 1; k < 6; k++) m.go({ type: 'grupo.passo', v: todos(m, id => (id === g(m).lados[1][0] ? 0 : k * 2)) })
    expect(g(m).pos).toBeCloseTo(0)
    m.passa(40_000)
    expect(g(m)).toMatchObject({ phase: 'fim', vencedor: null })
  })
  it('as batidas aceleram e o ritmo certo vale mais', () => {
    expect(BATIDAS.length).toBeGreaterThan(40)
    expect(BATIDAS[1] - BATIDAS[0]).toBeGreaterThan(BATIDAS.at(-1)! - BATIDAS.at(-2)!)
    expect(batida(BATIDAS[7] + 60)).toEqual({ i: 7, desvio: 60 })
    expect([0, 95, 150, 250].map(pontosBatida)).toEqual([2, 2, 1, 0])
    expect(melhorRitmo({ a: 3, b: 5 })).toBe('b'); expect(melhorRitmo({ a: 5, b: 5 })).toBeNull(); expect(melhorRitmo({})).toBeNull()
  })
})

describe('ponte de vidro', () => {
  const g = (m: Sala) => m.s.game as PonteGame
  it('acaba sempre com alguém de pé, seja qual for a sorte', () => {
    for (let k = 1; k < 60; k++) {
      const m = sala(3 + (k % 13), k * 31)
      m.go({ type: 'start', id: 'ponte' }); m.go({ type: 'next' })
      for (let r = 0; r < 14 && g(m).phase !== 'fim'; r++) {
        for (const id of m.ids) if (m.rand() < 0.8) m.go({ type: 'ponte.escolher', playerId: id, v: m.rand() < 0.5 ? 0 : 1 })
        m.passa(ESCOLHER_S * 1000)
        expect(g(m).phase).toBe('salto')
        m.passa(SALTO_S * 1000)
      }
      expect(g(m).phase).toBe('fim')
      expect(g(m).vivos.length).toBeGreaterThan(0)
      expect(g(m).vivos.length + g(m).caidos.length).toBe(m.ids.length)
    }
  })
  it('se fossem todos ao fundo, o vidro aguenta; a escolha é segredo até ao salto', () => {
    let aguentou = 0
    for (let k = 1; k < 20; k++) {
      const m = sala(4, k * 77)
      m.go({ type: 'start', id: 'ponte' }); m.go({ type: 'next' })
      for (const id of m.ids) m.go({ type: 'ponte.escolher', playerId: id, v: 0 })
      expect(publicView(m.s).game).toMatchObject({ escolhas: {}, voted: m.ids })
      expect(privateView(m.s, m.ids[1]).vote).toBe('0')
      m.go({ type: 'reveal' })
      if (g(m).aguentou) aguentou++
      m.passa(SALTO_S * 1000)
      expect(g(m).vivos).toHaveLength(4)
    }
    expect(aguentou).toBeGreaterThan(3); expect(aguentou).toBeLessThan(16)
    expect([1, 2, 3, 4, 9].map(golesPonte)).toEqual([3, 2, 1, 1, 1])
  })
  it('precisa de três telemóveis e aguenta que alguém saia a meio', () => {
    const m = sala(3)
    m.desliga(m.ids[0]); m.go({ type: 'start', id: 'ponte' })
    expect(m.s).toMatchObject({ game: null, aviso: 'A Ponte de Vidro precisa de pelo menos 3 telemóveis ligados.' })
    const n = sala(3)
    n.go({ type: 'start', id: 'ponte' }); n.go({ type: 'next' })
    n.go({ type: 'player.remove', id: n.ids[0] })
    expect(g(n)).toMatchObject({ phase: 'escolha', vivos: [n.ids[1], n.ids[2]] })
    n.go({ type: 'player.remove', id: n.ids[1] })
    expect(n.s).toMatchObject({ screen: 'menu', game: null, timer: null })
  })
})

describe('luz verde, luz vermelha', () => {
  const g = (m: Sala) => m.s.game as LuzGame
  const comeca = (n = 8) => { const m = sala(n); m.go({ type: 'start', id: 'luz' }); m.go({ type: 'next' }); m.passa(3000); return m }
  const parado = (m: Sala) => todos(m, id => g(m).visto[id] ?? 0)
  it('quem toca no vermelho volta ao início, uma só vez por luz', () => {
    const m = comeca()
    let k = 0
    while (g(m).luz === 'verde') m.go({ type: 'grupo.passo', v: todos(m, () => (k += 0, ++k)) })
    const [a, b] = m.ids
    const n = g(m).n
    expect(g(m).pos[a]).toBeGreaterThan(0)
    m.go({ type: 'luz.apanhado', playerId: a, n, v: 50 }); m.go({ type: 'luz.apanhado', playerId: a, n, v: 50 })
    m.go({ type: 'luz.apanhado', playerId: b, n: n - 1, v: 50 })
    expect(g(m).pos[a]).toBe(0); expect(g(m).quedas).toEqual({ [a]: 1 }); expect(g(m).pos[b]).toBeGreaterThan(0)
    m.go({ type: 'grupo.passo', v: { ...parado(m), [a]: 53 } })
    expect(g(m).pos[a]).toBe(3)
    // a mensagem que chega já na luz verde seguinte ainda conta
    while (g(m).luz === 'vermelha') m.go({ type: 'grupo.passo', v: parado(m) })
    m.go({ type: 'luz.apanhado', playerId: b, n, v: 60 })
    expect(g(m).pos[b]).toBe(0)
  })
  it('acaba quando só faltam os últimos, e são esses que bebem', () => {
    const m = comeca()
    const v = todos(m, () => 0)
    for (let k = 0; k < 90 && g(m).phase === 'jogo'; k++) {
      if (g(m).luz === 'verde') m.ids.forEach((id, i) => { v[id] += i < 6 ? 5 : i - 5 })
      m.go({ type: 'grupo.passo', v })
    }
    expect(quantosBebem(8)).toBe(2)
    expect(g(m).phase).toBe('fim')
    expect(g(m).chegada).toHaveLength(6)
    expect([...g(m).bebem].sort()).toEqual([m.ids[6], m.ids[7]].sort())
    expect(Math.max(...m.ids.slice(0, 6).map(id => g(m).pos[id]))).toBeGreaterThanOrEqual(META_LUZ)
  })
  it('uma ronda normal cabe no tempo', () => {
    const m = comeca(15)
    const v = todos(m, () => 0)
    let passos = 0
    for (; passos < 200 && g(m).phase === 'jogo'; passos++) {
      if (g(m).luz === 'verde') m.ids.forEach((id, i) => { v[id] += 2.5 + (i % 4) * 0.6 })
      m.go({ type: 'grupo.passo', v: Object.fromEntries(Object.entries(v).map(([id, x]) => [id, Math.floor(x)])) })
    }
    const s = (passos * PASSO_MS) / 1000
    expect(s).toBeGreaterThan(20); expect(s).toBeLessThan(70)
  })
})

describe('empurrões na corrida', () => {
  function corre(toques: (id: string, i: number) => number, semente: number) {
    const m = sala(8, semente)
    m.go({ type: 'start', id: 'cavalos' })
    m.ids.forEach((id, i) => m.go({ type: 'bet', playerId: id, bet: { suit: (i % 4) as Suit, sips: 2 } }))
    m.go({ type: 'next' })
    const g = () => m.s.game as RaceGame
    for (let k = 1; k < 90 && g().phase === 'corrida'; k++) m.go({ type: 'race.step', v: todos(m, (id, i) => k * toques(id, i)) })
    return g()
  }
  it('ajudam quem toca, mas a sorte continua a mandar', () => {
    const N = 500
    let sozinho = 0, igual = 0
    for (let k = 1; k <= N; k++) {
      if (corre((_, i) => (i % 4 === 0 ? 7 : 0), k * 991).winner === 0) sozinho++
      const g = corre(() => 7, k * 991)
      if (g.winner === 0) igual++
      expect(g.winner).not.toBeNull()
    }
    expect(igual / N).toBeGreaterThan(0.17); expect(igual / N).toBeLessThan(0.33)
    expect(sozinho / N).toBeGreaterThan(0.35); expect(sozinho / N).toBeLessThan(0.7)
  })
})
