import { describe, expect, it } from 'vitest'
import dois from '../data/missoesDois.json'
import { lerAcao } from '../net/protocol'
import { ACUSAR_MS, AGENTE_MS, ESCOLHER_MISSAO_S, MAX_MISSAO, PRIMEIRO_AGENTE_MS, RELAMPAGO_MS } from './missao'
import { initial, reduce } from './reducer'
import type { Action, CenaMissao, State } from './types'
import { privateView, publicView } from './views'

function mesa(n = 6, seed = 11) {
  let x = seed, now = 1000
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  const go = (a: Action) => (s = reduce(s, a, { now, rand, falta: 5 * 3600_000, online: s.players.map(p => p.id) }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  go({ type: 'set', key: 'duelos', value: false }); go({ type: 'go', screen: 'menu' })
  const ids = s.players.map(p => p.id)
  const cartas = () => { go({ type: 'start', id: 'istoOuAquilo' }); go({ type: 'next' }) }
  return { get s() { return s }, get c() { return s.cena as CenaMissao }, get now() { return now }, ids, go, cartas, passa: (ms: number) => { now += ms } }
}
const manda = (m: ReturnType<typeof mesa>, extra = {}) => { m.go({ type: 'missao.nova', playerId: m.ids[0], alvo: m.ids[1], texto: 'Pisca o olho', ...extra }); return m.s.missoes.at(-1)! }
/** Uma missão da TV já entregue. */
function comAgente(seed = 11) {
  const m = mesa(6, seed)
  m.cartas(); m.passa(PRIMEIRO_AGENTE_MS); m.go({ type: 'next' })
  return m
}

describe('missões a dois e relâmpago', () => {
  it('os dois veem a missão, qualquer um a dá por feita e ganham os dois', () => {
    const m = mesa(), x = manda(m, { par: m.ids[2] })
    for (const i of [1, 2]) expect(privateView(m.s, m.ids[i]).missoes[0]).toMatchObject({ texto: 'Pisca o olho', par: m.ids[3 - i] })
    m.go({ type: 'missao.feita', playerId: m.ids[2], id: x.id })
    m.go({ type: 'missao.reparei', playerId: m.ids[2], v: 1 }); expect(m.c.respostas).toEqual({})
    m.go({ type: 'reveal' })
    expect(m.c.fim).toBe('ganhou')
    expect(m.s.pontos).toEqual({ [m.ids[1]]: 3, [m.ids[2]]: 3 })
  })
  it('se um recusar, só esse paga', () => {
    const m = mesa(), x = manda(m, { par: m.ids[2] })
    m.go({ type: 'missao.recusar', playerId: m.ids[2], id: x.id })
    expect(m.c).toMatchObject({ fim: 'recusou', alvo: m.ids[2] }); expect(m.c.par).toBeUndefined()
    expect(m.s.pontos).toEqual({})
  })
  it('não aceita pares impossíveis', () => {
    const m = mesa()
    for (const par of [m.ids[0], m.ids[1], 'ninguem']) m.go({ type: 'missao.nova', playerId: m.ids[0], alvo: m.ids[1], texto: 'Pisca o olho', par })
    expect(m.s.missoes).toHaveLength(0)
  })
  it('a relâmpago acaba aos 5 minutos', () => {
    const m = mesa(); m.cartas(); manda(m, { relampago: true })
    m.passa(RELAMPAGO_MS - 1); m.go({ type: 'next' }); m.go({ type: 'next' }); expect(m.s.cena).toBeNull()
    m.passa(1); m.go({ type: 'next' })
    expect(m.c).toMatchObject({ fim: 'expirou', relampago: true })
  })
  it('as ideias a dois cabem e não se repetem', () => {
    expect(new Set(dois).size).toBe(dois.length)
    for (const t of dois) expect(t.length).toBeLessThanOrEqual(MAX_MISSAO)
  })
})

describe('acusar', () => {
  it('certa: cai a missão, e o cúmplice também', () => {
    const m = mesa(); manda(m, { par: m.ids[2] })
    m.go({ type: 'missao.acusar', playerId: m.ids[4], alvo: m.ids[2] })
    expect(m.c).toMatchObject({ fase: 'dizer', acusacao: true })
    const pub = JSON.stringify(publicView(m.s))
    expect(pub).not.toContain('Pisca'); expect(pub).not.toContain('original')
    expect(publicView(m.s).cena).not.toHaveProperty('par')
    m.go({ type: 'missao.julgar', playerId: m.ids[0], quem: m.ids[4] })
    expect(m.c).toMatchObject({ fim: 'apanhado', por: m.ids[4], alvo: m.ids[2], par: m.ids[1] })
    expect(m.s.missoes).toHaveLength(0); expect(m.s.pontos).toEqual({ [m.ids[4]]: 3 })
  })
  it('errada: a missão continua em segredo e quem acusou tem de esperar', () => {
    const m = mesa(); manda(m)
    m.go({ type: 'missao.acusar', playerId: m.ids[3], alvo: m.ids[1] })
    m.go({ type: 'missao.julgar', playerId: m.ids[0], quem: null })
    expect(m.c.fim).toBe('falsa'); expect(m.s.missoes).toHaveLength(1)
    expect(JSON.stringify(publicView(m.s))).not.toContain('Pisca'); expect(publicView(m.s).cena).toMatchObject({ autor: '' })
    m.go({ type: 'next' }); m.go({ type: 'missao.acusar', playerId: m.ids[3], alvo: m.ids[2] })
    expect(m.s.cena).toBeNull(); expect(privateView(m.s, m.ids[3], m.now).acusar).toBe(ACUSAR_MS)
    m.passa(ACUSAR_MS); m.go({ type: 'missao.acusar', playerId: m.ids[3], alvo: m.ids[2] })
    expect(m.c.fim).toBe('falsa'); expect(m.s.pontos).toEqual({})
  })
  it('quem mandou a missão não a pode denunciar; cancelar devolve-a', () => {
    const m = mesa(); manda(m)
    m.go({ type: 'missao.acusar', playerId: m.ids[0], alvo: m.ids[1] }); expect(m.c.fim).toBe('falsa')
    m.go({ type: 'next' })
    m.go({ type: 'missao.acusar', playerId: m.ids[3], alvo: m.ids[1] }); m.go({ type: 'cena.sair' })
    expect(m.s.cena).toBeNull(); expect(m.s.missoes).toHaveLength(1)
  })
  it('a meio de um jogo com tempo, espera pela pausa', () => {
    const m = mesa(); manda(m); m.go({ type: 'start', id: 'quiz' }); m.go({ type: 'next' })
    m.go({ type: 'missao.acusar', playerId: m.ids[3], alvo: m.ids[1] })
    expect(m.s.cena).toBeNull(); expect(m.s.acusacoes).toHaveLength(1)
    m.go({ type: 'go', screen: 'menu' }); expect(m.c.fase).toBe('dizer'); expect(m.s.acusacoes).toHaveLength(0)
  })
})

describe('agente secreto', () => {
  it('a TV escolhe alguém sem dizer quem', () => {
    const m = comAgente(), [x] = m.s.missoes
    expect(x).toMatchObject({ agente: true, autor: '' }); expect(m.s.cena).toBeNull()
    const pub = publicView(m.s)
    expect(pub.agente).toBe(true)
    expect(JSON.stringify(pub)).not.toContain(x.texto); expect(pub).not.toHaveProperty('agentes')
    for (const id of m.ids) expect(privateView(m.s, id).missoes).toHaveLength(id === x.alvo ? 1 : 0)
  })
  it('quem diz que reparou escolhe entre quatro e fecha sozinho', () => {
    const m = comAgente(), [x] = m.s.missoes, [a, b] = m.ids.filter(id => id !== x.alvo)
    m.go({ type: 'missao.feita', playerId: x.alvo, id: x.id })
    m.go({ type: 'missao.reparei', playerId: a, v: 1 }); m.go({ type: 'missao.reparei', playerId: b, v: 1 }); m.go({ type: 'reveal' })
    expect(m.c.fase).toBe('escolher'); expect(new Set(m.c.opcoes).size).toBe(4)
    const certa = m.c.opcoes!.indexOf(x.texto)
    m.go({ type: 'missao.escolher', playerId: a, o: (certa + 1) % 4 }); m.go({ type: 'missao.escolher', playerId: a, o: certa })
    expect(publicView(m.s).cena).toMatchObject({ escolhas: {}, texto: '', escolheram: [a] }); expect(m.c.fase).toBe('escolher')
    m.go({ type: 'missao.escolher', playerId: b, o: certa })
    expect(m.c).toMatchObject({ fim: 'apanhado', por: b }); expect(m.s.pontos).toEqual({ [b]: 3 })
  })
  it('se ninguém escolher a tempo, o agente ganha', () => {
    const m = comAgente(), [x] = m.s.missoes, a = m.ids.find(id => id !== x.alvo)!
    m.go({ type: 'missao.feita', playerId: x.alvo, id: x.id }); m.go({ type: 'missao.reparei', playerId: a, v: 1 }); m.go({ type: 'reveal' })
    m.passa(ESCOLHER_MISSAO_S * 1000); m.go({ type: 'timeout' })
    expect(m.c.fim).toBe('ganhou'); expect(m.s.pontos).toEqual({ [x.alvo]: 3 })
  })
  it('ao longo da noite calha a todos antes de repetir', () => {
    const m = comAgente(), quem: string[] = [], textos: string[] = []
    for (let i = 0; i < 12; i++) {
      const [x] = m.s.missoes; quem.push(x.alvo); textos.push(x.texto)
      m.go({ type: 'missao.feita', playerId: x.alvo, id: x.id })
      for (let j = 0; j < 6 && !(m.s.cena?.kind === 'missao'); j++) m.go({ type: 'next' })
      m.go({ type: 'reveal' }); m.passa(AGENTE_MS)
      for (let j = 0; j < 8 && !m.s.missoes.length; j++) m.go({ type: 'next' })
    }
    expect(new Set(quem.slice(0, 6)).size).toBe(6); expect(new Set(textos).size).toBe(12)
  })
  it('com os desafios desligados não há agentes nem acusações', () => {
    const m = mesa(); m.go({ type: 'set', key: 'desafiar', value: false }); m.cartas(); m.passa(PRIMEIRO_AGENTE_MS * 9); m.go({ type: 'next' }); m.go({ type: 'next' })
    m.go({ type: 'missao.acusar', playerId: m.ids[0], alvo: m.ids[1] })
    expect(m.s.missoes).toHaveLength(0); expect(m.s.cena).toBeNull()
  })
})

it('do telemóvel só passam ações bem formadas', () => {
  expect(lerAcao({ type: 'missao.acusar', playerId: 'a' })).toBeNull()
  expect(lerAcao({ type: 'missao.escolher', playerId: 'a', o: 'x' })).toBeNull()
  expect(lerAcao({ type: 'missao.nova', playerId: 'a', alvo: 'b', texto: 'x', par: 3 })).toBeNull()
  expect(lerAcao({ type: 'missao.nova', playerId: 'a', alvo: 'b', texto: 'x', par: 'c', relampago: true })).not.toBeNull()
})
