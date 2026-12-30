import { describe, expect, it } from 'vitest'
import { lerAcao } from '../net/protocol'
import { ADIVINHAR_MS, conhecerCartas, ERRADA, FOLGA_MS, MAX_RESPOSTA, MISTURAS, pontosConhecer, pontosJustos, POR_FICHA } from './conhecer'
import { initial, reduce } from './reducer'
import type { Action, ConhecerGame } from './types'
import { privateView, publicView } from './views'

/** Sorte sempre igual em cada corrida dos testes. */
const semente = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

function mesa(nomes: string[], online?: () => string[]) {
  const m = { s: initial(), now: 0, ids: [] as string[], g: () => m.s.game as ConhecerGame, go: (_: Action) => {}, tempo: () => {} }
  const rand = semente(7)
  m.go = a => { m.s = reduce(m.s, a, { now: m.now, rand, online: online?.() }) }
  m.tempo = () => { m.now = m.s.timer!.endsAt!; m.go({ type: 'timeout' }) }
  for (const name of nomes) m.go({ type: 'player.add', name })
  m.ids = m.s.players.map(p => p.id)
  m.go({ type: 'start', id: 'conhecer' })
  return m
}
const preencher = (m: ReturnType<typeof mesa>, id: string, n = POR_FICHA) => {
  for (let i = 0; i < n; i++) m.go({ type: 'ficha.responder', playerId: id, i, r: conhecerCartas[m.g().fichas[id][i].q].o[i % 8] })
}

describe('Quem Me Conhece', () => {
  it('perguntas bem formadas, e chegam de cada tipo', () => {
    expect(new Set(conhecerCartas.map(c => c.p)).size).toBe(conhecerCartas.length)
    for (const c of conhecerCartas) { expect(new Set(c.o).size, c.p).toBe(8); for (const o of c.o) expect(o.length).toBeLessThanOrEqual(MAX_RESPOSTA) }
    // 15 pessoas sem repetições, e ainda sobram 5 de cada tipo para trocar
    for (const m of MISTURAS) expect(m[0] + m[1] + m[2]).toBe(POR_FICHA)
    for (const [i, tipo] of [0, 2, 1].entries()) expect(conhecerCartas.filter(c => (c.q ?? 0) === tipo).length).toBeGreaterThanOrEqual(15 * Math.max(...MISTURAS.map(m => m[i])) + 5)
  })
  it('cada pessoa recebe uma das misturas, e 15 pessoas têm todas perguntas diferentes, mesmo com trocas', () => {
    const m = mesa('ABCDEFGHIJKLMNO'.split(''))
    const todas = m.ids.flatMap(id => m.g().fichas[id].map(f => f.q))
    expect(todas).toHaveLength(120)
    expect(new Set(todas).size).toBe(120)
    const saiu = m.ids.map(id => [0, 2, 1].map(t => m.g().fichas[id].filter(f => (conhecerCartas[f.q].q ?? 0) === t).length).join())
    for (const x of saiu) expect(MISTURAS.map(y => y.join())).toContain(x)
    expect(new Set(saiu).size).toBeGreaterThan(1)
    const antes = conhecerCartas[m.g().fichas[m.ids[0]][3].q].q
    m.go({ type: 'ficha.trocar', playerId: m.ids[0], i: 3 })
    expect(conhecerCartas[m.g().fichas[m.ids[0]][3].q].q).toBe(antes)
    for (const id of m.ids.slice(1, 5)) m.go({ type: 'ficha.trocar', playerId: id, i: 0 })
    expect(new Set(m.ids.flatMap(id => m.g().fichas[id].map(f => f.q))).size).toBe(120)
  })
  it('um segundo jogo na mesma noite traz perguntas novas', () => {
    const m = mesa('ABCDEFG'.split(''))
    const todas = () => m.ids.flatMap(id => m.g().fichas[id].map(f => f.q))
    const antes = todas()
    m.go({ type: 'start', id: 'conhecer' })
    expect(todas().filter(q => antes.includes(q))).toHaveLength(0)
  })
  it('joga-se do princípio ao fim, sem dizer a resposta antes do tempo', () => {
    const m = mesa(['Ana', 'Rui', 'Bia'])
    m.go({ type: 'next' })
    expect(m.s.aviso).toContain('Ainda ninguém')
    m.go({ type: 'ficha.trocar', playerId: m.ids[0], i: 0 })
    for (const id of m.ids.slice(0, 2)) preencher(m, id)
    m.go({ type: 'ficha.responder', playerId: m.ids[0], i: 0, r: '  Resposta   minha ' })
    expect(privateView(m.s, m.ids[0]).ficha![0].r).toBe('Resposta minha')
    expect(JSON.stringify(publicView(m.s))).not.toContain('Resposta minha')
    preencher(m, m.ids[2], 2)
    m.go({ type: 'next' })
    expect(m.g().ordem).toHaveLength(2) // a Bia só respondeu a 2
    for (let r = 0; r < 2; r++) {
      const alvo = m.g().ordem[m.g().at]
      const [bom, mau] = m.ids.filter(id => id !== alvo)
      m.go({ type: 'next' })
      for (let n = 0; n < POR_FICHA; n++) {
        expect(m.g()).toMatchObject({ phase: 'ler', n })
        expect(new Set(m.g().opcoes).size).toBe(4)
        m.go({ type: 'next' })
        expect(m.g().phase).toBe('pergunta')
        const pub = publicView(m.s).game as { certa: number | null }
        expect(pub.certa).toBeNull()
        m.go({ type: 'quiz.answer', playerId: alvo, o: m.g().certa })
        m.go({ type: 'quiz.answer', playerId: bom, o: m.g().certa })
        m.go({ type: 'quiz.answer', playerId: bom, o: 0 })
        m.go({ type: 'quiz.answer', playerId: mau, o: (m.g().certa + 1) % 4 })
        expect(Object.keys(m.g().answers)).toHaveLength(2)
        m.tempo()
        expect(m.g().phase).toBe('resposta')
        expect((publicView(m.s).game as { certa: number }).certa).toBe(m.g().certa)
        m.tempo()
      }
      expect(m.g()).toMatchObject({ phase: 'ronda', acertos: { [bom]: 8 }, ronda: { [bom]: 1200, [mau]: -400 } })
      expect(m.s.contas[bom].conhece).toBeGreaterThan(0)
      m.go({ type: 'next' })
    }
    expect(m.g().phase).toBe('fim')
  })
  it('fecha logo quando todos os telemóveis responderam', () => {
    let on: string[] = []
    const m = mesa(['Ana', 'Rui', 'Bia'], () => on)
    on = m.ids
    preencher(m, m.ids[0])
    m.go({ type: 'next' }); m.go({ type: 'next' }); m.tempo()
    m.go({ type: 'quiz.answer', playerId: m.ids[1], o: 0 })
    expect(m.g().phase).toBe('pergunta')
    m.go({ type: 'quiz.answer', playerId: m.ids[2], o: 0 })
    expect(m.g().phase).toBe('resposta')
  })
  it('quem sai a meio da sua vez dá lugar ao seguinte, e pode acabar-se antes', () => {
    const m = mesa(['Ana', 'Rui', 'Bia'])
    for (const id of m.ids) preencher(m, id)
    m.go({ type: 'next' }); m.go({ type: 'next' })
    const [a, b] = m.g().ordem
    m.go({ type: 'player.remove', id: a })
    expect(m.g()).toMatchObject({ phase: 'pessoa', at: 0 })
    expect(m.g().ordem[0]).toBe(b)
    expect(m.s.timer).toBeNull()
    m.go({ type: 'ficha.acabar' })
    expect(m.g().phase).toBe('fim')
  })
  it('só passam ações bem formadas', () => {
    expect(lerAcao({ type: 'ficha.responder', playerId: 'a', i: 0, r: 'x' })).toBeTruthy()
    expect(lerAcao({ type: 'ficha.responder', playerId: 'a', i: 0.5, r: 'x' })).toBeNull()
    expect(lerAcao({ type: 'ficha.trocar', playerId: 'a' })).toBeNull()
  })
})

describe('pontuação justa', () => {
  it('ao calhas dá zero em média; saber vale mais do que correr', () => {
    expect(0.25 * pontosConhecer(true, ADIVINHAR_MS) + 0.75 * ERRADA).toBe(0)
    // os 2 primeiros segundos são iguais para todos
    expect(pontosConhecer(true, ADIVINHAR_MS - FOLGA_MS)).toBe(150)
    // uma certa no último segundo bate sempre calar-se, e 2 certas lentas batem 1 certa rápida e 1 errada
    expect(2 * pontosConhecer(true, 0)).toBeGreaterThan(pontosConhecer(true, ADIVINHAR_MS) + ERRADA)
    expect(pontosConhecer(true, ADIVINHAR_MS) / pontosConhecer(true, 0)).toBe(1.5)
  })
  it('estar a ser adivinhado não prejudica nem ajuda', () => {
    const g = { feitas: { a: 8, b: 8 }, pontos: { a: 400, b: 400, c: 800 } }
    expect(['a', 'b', 'c'].map(id => pontosJustos(g, id))).toEqual([800, 800, 800])
  })
  /** sabe: em quantas perguntas a pessoa sabe mesmo; no resto, atira ao calhas, mais devagar. */
  const noites = (n: number, sabe: [number, number], vezes: number) => {
    const rand = semente(2027)
    let geral = 0, rapido = 0
    for (let v = 0; v < vezes; v++) {
      const pontos = Array(n).fill(0) as number[]
      const quanto = pontos.map(() => sabe[0] + rand() * (sabe[1] - sabe[0]))
      for (let alvo = 0; alvo < n; alvo++) for (let k = 0; k < POR_FICHA; k++) for (let i = 0; i < n; i++) {
        if (i === alvo) continue
        // o 0 clica sempre ao calhas e no primeiro instante
        const certo = i !== 0 && rand() < quanto[i] || rand() < 0.25
        pontos[i] += pontosConhecer(certo, i === 0 ? ADIVINHAR_MS : ADIVINHAR_MS - 3000 - rand() * 9000)
      }
      if (pontos[0] >= Math.max(...pontos)) geral++
      // o 1 sabe o mesmo que o 2, mas nada o distingue: serve de controlo
      if (pontos[1] > pontos[2]) rapido++
    }
    return { geral: geral / vezes, controlo: rapido / vezes }
  }
  it('quem clica ao calhas praticamente nunca ganha a noite', () => {
    const r = { 'grupo de 15': noites(15, [0.15, 0.6], 1500), 'grupo de 6': noites(6, [0.15, 0.6], 4000), 'grupo de 6 que mal se conhece': noites(6, [0.05, 0.3], 4000) }
    console.log(JSON.stringify(r))
    expect(r['grupo de 15'].geral).toBeLessThan(0.002)
    expect(r['grupo de 6'].geral).toBeLessThan(0.02)
    expect(r['grupo de 15'].controlo).toBeGreaterThan(0.45)
    expect(r['grupo de 15'].controlo).toBeLessThan(0.55)
  })
})
