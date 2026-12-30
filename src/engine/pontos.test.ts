import { describe, expect, it } from 'vitest'
import { DESAFIOS_QUE_CONTAM, MOSTRA_S, TABELA_MS, linhas, pontuar, porLugar } from './pontos'
import { premiosDaNoite } from './premios'
import { initial, reduce } from './reducer'
import type { Action, Duelo, Game, State } from './types'
import { privateView, publicView } from './views'

const soma = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0)
function mesa(n: number) {
  let s: State = { ...initial(), duelos: false }, now = 1000, falta = 5 * 3600_000, x = 7
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  const go = (a: Action) => (s = reduce(s, a, { now, rand, falta }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `Pessoa ${i}` })
  go({ type: 'go', screen: 'menu' })
  const ids = s.players.map(p => p.id)
  return {
    get s() { return s }, ids, go, rand, passa: (ms: number) => { now += ms }, meiaNoite: () => { falta = -1000 },
    por: (y: Partial<State>) => { s = { ...s, ...y } },
    /** acaba um quiz em que cada pessoa ficou com estes pontos */
    quiz(pontos: Record<string, number>) {
      const g: Game = { kind: 'quiz', phase: 'resposta', ordem: [0], n: 0, answers: {}, pontos, ganhos: {} }
      s = { ...s, screen: 'game', timer: null, game: g }; go({ type: 'next' })
    },
    duelo(quem: string[], vencedor: string, recusa?: string) {
      const d: Duelo = { id: x, fase: recusa ? 'anuncio' : 'jogo', tipo: 'relogio', quem, prontos: [], jogadas: {}, apostas: {}, valores: {}, vencedor: null, espera: 0, penalti: 0, autor: quem[0], preco: 'x' }
      s = { ...s, timer: null, duelo: d }
      if (recusa) go({ type: 'duelo.recusar', playerId: recusa })
      else { const antes = s; s = { ...s, duelo: { ...d, fase: 'fim', vencedor } }; const fim = s; s = antes; s = reduceFim(antes, fim) }
      go({ type: 'next' })
    },
  }
  function reduceFim(a: State, b: State) { return pontuar(a, b, { now, rand }) }
}

describe('pontos por lugar', () => {
  it('dá de 10 ao primeiro a 1 ao último', () => {
    expect(porLugar({ a: 900, b: 300, c: -50, d: 10 })).toEqual({ a: 10, b: 7, d: 4, c: 1 })
  })
  it('um jogo por equipas dá no total o mesmo que um individual', () => {
    const ids = Array.from({ length: 15 }, (_, i) => `p${i}`)
    const um = porLugar(Object.fromEntries(ids.map((id, i) => [id, i])))
    const equipas = porLugar(Object.fromEntries(ids.map((id, i) => [id, i < 7 ? 1 : 0])))
    expect(Math.abs(soma(um) - soma(equipas))).toBeLessThanOrEqual(8)
    expect(new Set(Object.values(equipas)).size).toBe(2)
  })
  it('não conta com todos empatados nem com duas pessoas', () => {
    expect(porLugar({ a: 1, b: 1, c: 1 })).toEqual({})
    expect(porLugar({ a: 1, b: 2 })).toEqual({})
  })
})

describe('classificação geral', () => {
  it('soma um jogo uma só vez', () => {
    const m = mesa(4), [a, b, c, d] = m.ids
    m.quiz({ [a]: 400, [b]: 300, [c]: 200, [d]: 100 })
    expect(m.s.pontos).toEqual({ [a]: 10, [b]: 7, [c]: 4, [d]: 1 })
    m.go({ type: 'set', key: 'som', value: false }); m.go({ type: 'next' })
    expect(m.s.pontos[a]).toBe(10)
  })
  it('quem manda muitos desafios não passa do limite', () => {
    const m = mesa(4), [a, b] = m.ids
    for (let i = 0; i < 20; i++) m.duelo([a, b], a)
    expect(m.s.pontos).toEqual({ [a]: 3 * DESAFIOS_QUE_CONTAM })
    expect(m.s.contados).toEqual({ [a]: 20, [b]: 20 })
  })
  it('os desafios perdidos também gastam os que contam', () => {
    const m = mesa(4), [a, b] = m.ids
    for (let i = 0; i < DESAFIOS_QUE_CONTAM; i++) m.duelo([a, b], b)
    m.duelo([a, b], a)
    expect(m.s.pontos).toEqual({ [b]: 15 })
  })
  it('uma recusa não dá pontos', () => {
    const m = mesa(4), [a, b] = m.ids
    m.duelo([a, b], a, b)
    expect(m.s.pontos).toEqual({})
  })
  it('num desafio livre, conta para quem ganhou a votação', () => {
    const m = mesa(4), [a, b, c] = m.ids
    m.go({ type: 'desafio.novo', playerId: a, texto: 'Fazer o pino', quem: [b], preco: '2 goles' })
    m.go({ type: 'desafio.votar', playerId: a }); m.go({ type: 'desafio.voto', playerId: c, v: 0 }); m.go({ type: 'next' })
    expect(m.s.desafio?.fase).toBe('fim')
    expect(m.s.pontos).toEqual({ [b]: 3 })
  })
  it('o impostor que escapa fica à frente e o apanhado em último', () => {
    const m = mesa(5), [a, b, c, d, e] = m.ids
    const jogo = (votes: Record<string, string[]>): Game => ({ kind: 'impostor', phase: 'apontar', index: 0, impostors: [a], seen: [], order: m.ids, at: 0, votes })
    m.por({ screen: 'game', game: jogo({ [b]: [a], [c]: [a], [d]: [a], [e]: [b], [a]: [b] }) }); m.go({ type: 'next' })
    expect(m.s.pontos[a]).toBe(1); expect(m.s.pontos[b]).toBeGreaterThan(m.s.pontos[e])
    m.por({ pontos: {}, game: jogo({ [b]: [c], [c]: [d], [d]: [c], [e]: [c], [a]: [b] }) }); m.go({ type: 'next' })
    expect(m.s.pontos[a]).toBe(10)
  })
  it('aparece de 20 em 20 minutos, só numa pausa, e sai sozinha', () => {
    const m = mesa(4), [a, b, c, d] = m.ids, p = { [a]: 4, [b]: 3, [c]: 2, [d]: 1 }
    m.quiz(p)
    m.go({ type: 'go', screen: 'menu' }); expect(m.s.cena).toBeNull()
    m.passa(TABELA_MS)
    m.por({ screen: 'game', game: { kind: 'quiz', phase: 'pronto', ordem: [0], n: 0, answers: {}, pontos: {}, ganhos: {} } })
    m.go({ type: 'next' }); expect(m.s.cena).toBeNull()
    m.quiz({ [a]: 1, [b]: 9, [c]: 2, [d]: 3 }); expect(m.s.cena).toBeNull()
    m.go({ type: 'next' })
    const t = m.s.cena
    expect(t?.kind).toBe('tabela')
    expect(t?.kind === 'tabela' && t.linhas[0]).toEqual({ id: b, pontos: 17, lugar: 1, antes: null })
    m.passa(MOSTRA_S * 1000); m.go({ type: 'timeout' })
    expect(m.s.cena).toBeNull(); expect(m.s.timer).toBeNull(); expect(m.s.game?.kind).toBe('quiz')
    m.go({ type: 'go', screen: 'menu' }); expect(m.s.cena).toBeNull()
  })
  it('depois da meia-noite só aparece a pedido, e o vencedor é o último prémio', () => {
    const m = mesa(4), [a, b, c, d] = m.ids
    m.quiz({ [a]: 4, [b]: 3, [c]: 2, [d]: 1 }); m.passa(TABELA_MS); m.meiaNoite()
    m.go({ type: 'go', screen: 'menu' }); expect(m.s.cena).toBeNull()
    const v = premiosDaNoite(m.s).at(-1)!
    expect(v).toEqual({ nome: 'Vencedor da Noite', quem: [a], porque: '10 pontos na classificação geral. Logo a seguir: Pessoa 1 (7) e Pessoa 2 (4)', podio: [[a], [b], [c]] })
    m.go({ type: 'tabela' }); expect(m.s.cena?.kind).toBe('tabela'); expect(m.s.timer).toBeNull()
  })
  it('sem pontos avisa, e cada telemóvel só recebe os seus', () => {
    const m = mesa(4), [a, b, c] = m.ids
    m.go({ type: 'tabela' }); expect(m.s.cena).toBeNull(); expect(m.s.aviso).toContain('Ainda ninguém')
    m.quiz({ [a]: 4, [b]: 3, [c]: 2 })
    expect(privateView(m.s, a).pontos).toBe(10)
    expect(publicView(m.s)).not.toHaveProperty('pontos')
  })
})

describe('uma noite inteira', () => {
  it('quem joga melhor ganha, e o viciado em desafios não', () => {
    let melhor = 0, viciado = 0
    for (let noite = 0; noite < 200; noite++) {
      const m = mesa(15)
      for (let i = 0; i < noite * 3; i++) m.rand()
      const [bom, vic, ...resto] = m.ids
      for (let j = 0; j < 14; j++) {
        m.quiz(Object.fromEntries(m.ids.map(id => [id, m.rand() + (id === bom ? 0.35 : 0)])))
        const rival = resto[Math.floor(m.rand() * resto.length)]
        for (let k = 0; k < 3; k++) m.duelo([vic, rival], m.rand() < 0.7 ? vic : rival)
      }
      const l = linhas(m.s)
      if (l[0].id === bom) melhor++
      if (l[0].id === vic) viciado++
    }
    expect(melhor).toBeGreaterThan(viciado)
    expect(viciado).toBeLessThan(60)
  })
})
