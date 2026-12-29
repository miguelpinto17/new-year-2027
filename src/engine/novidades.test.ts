import { describe, expect, it } from 'vitest'
import ideias from '../data/missoes.json'
import { MAX_MISSAO, PRAZO_MS } from './missao'
import { initial, recuperar, reduce } from './reducer'
import { fatias, textoFatia } from './roda'
import type { Action, CenaMissao, PrevisoesGame, Roda, State } from './types'
import { privateView, publicView } from './views'

const MIN = 60_000
function mesa(n = 6, seed = 7) {
  let x = seed
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  let now = 1000
  let falta = 5 * 60 * MIN
  const go = (a: Action) => (s = reduce(s, a, { now, rand, falta, online: s.players.map(p => p.id) }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  go({ type: 'set', key: 'duelos', value: false })
  go({ type: 'go', screen: 'menu' })
  const ids = s.players.map(p => p.id)
  return { get s() { return s }, go, ids, passa: (ms: number) => { now += ms; falta -= ms }, faltam: (ms: number) => { falta = ms }, get now() { return now } }
}
const manda = (m: ReturnType<typeof mesa>, de = 0, a = 1) => { m.go({ type: 'missao.nova', playerId: m.ids[de], alvo: m.ids[a], texto: 'Pisca o olho' }); return m.s.missoes.at(-1)! }

describe('missões secretas', () => {
  it('só quem manda e quem recebe a veem; ninguém repara e paga quem mandou', () => {
    const m = mesa()
    const x = manda(m)
    expect(JSON.stringify(publicView(m.s))).not.toContain('Pisca')
    expect(JSON.stringify(m.ids.slice(2).map(id => privateView(m.s, id, m.now)))).not.toContain('Pisca')
    expect(privateView(m.s, m.ids[1], m.now)!.missoes).toHaveLength(1)
    m.go({ type: 'missao.feita', playerId: m.ids[2], id: x.id })
    expect(m.s.cena).toBeNull()
    m.go({ type: 'missao.feita', playerId: m.ids[1], id: x.id })
    expect(m.s.cena).toMatchObject({ kind: 'missao', fase: 'reparou' })
    expect(JSON.stringify(publicView(m.s))).not.toContain('Pisca')
    expect(publicView(m.s).cena).toMatchObject({ autor: '' })
    m.go({ type: 'missao.reparei', playerId: m.ids[2], v: 0 })
    m.go({ type: 'missao.reparei', playerId: m.ids[0], v: 1 })
    m.passa(15_000); m.go({ type: 'timeout' })
    expect(m.s.cena).toMatchObject({ fase: 'fim', fim: 'ganhou' })
    expect(JSON.stringify(publicView(m.s))).toContain('Pisca')
    m.go({ type: 'next' })
    expect(m.s).toMatchObject({ cena: null, missoes: [], screen: 'menu' })
  })
  it('quem reparou tem de provar e só quem mandou decide', () => {
    const m = mesa()
    m.go({ type: 'missao.feita', playerId: m.ids[1], id: manda(m).id })
    m.go({ type: 'missao.reparei', playerId: m.ids[3], v: 1 })
    m.go({ type: 'reveal' })
    expect((m.s.cena as CenaMissao).fase).toBe('dizer')
    m.go({ type: 'missao.julgar', playerId: m.ids[1], quem: null })
    m.go({ type: 'missao.julgar', playerId: m.ids[0], quem: m.ids[4] })
    expect((m.s.cena as CenaMissao).fase).toBe('dizer')
    m.go({ type: 'missao.julgar', playerId: m.ids[0], quem: m.ids[3] })
    expect(m.s.cena).toMatchObject({ fim: 'apanhado', por: m.ids[3] })
  })
  it('recusar, deixar passar o prazo, retirar e sair do grupo', () => {
    const a = mesa()
    a.go({ type: 'missao.recusar', playerId: a.ids[1], id: manda(a).id })
    expect(a.s.cena).toMatchObject({ fim: 'recusou' })
    const b = mesa()
    b.go({ type: 'start', id: 'euNunca' }); manda(b); manda(b)
    expect(b.s.missoes).toHaveLength(1)
    b.go({ type: 'next' }); b.passa(PRAZO_MS)
    for (let i = 0; i < 3 && !b.s.cena; i++) b.go({ type: 'next' })
    expect(b.s.cena).toMatchObject({ fim: 'expirou' })
    const c = mesa()
    c.go({ type: 'missao.tirar', playerId: c.ids[0], id: manda(c).id })
    expect(c.s.missoes).toHaveLength(0)
    manda(c); c.go({ type: 'player.remove', id: c.ids[1] })
    expect(c.s.missoes).toHaveLength(0)
  })
  it('as ideias cabem e não se repetem', () => {
    expect(new Set(ideias).size).toBe(ideias.length)
    for (const t of ideias) expect(t.length).toBeLessThanOrEqual(MAX_MISSAO)
  })
})

describe('roda dos castigos', () => {
  it('só gira quem lá foi parar, e saem todas as fatias', () => {
    const vistas = new Set<number>()
    const m = mesa()
    for (let i = 0; i < 80; i++) {
      m.go({ type: 'roda' })
      const r = m.s.cena as Roda
      m.go({ type: 'roda.girar', playerId: m.ids.find(id => id !== r.quem)! })
      expect((m.s.cena as Roda).fase).toBe('espera')
      m.go({ type: 'roda.girar', playerId: r.quem })
      expect((m.s.cena as Roda).fase).toBe('gira')
      m.passa(6000); m.go({ type: 'timeout' })
      const f = m.s.cena as Roda
      expect(f.fase).toBe('fim')
      expect(textoFatia(f, true) && textoFatia(f, false)).toBeTruthy()
      vistas.add(f.fatia)
      m.go({ type: 'next' })
    }
    expect(vistas.size).toBe(fatias(false).length)
    expect(fatias(true)).toHaveLength(fatias(false).length)
  })
  it('no Mais Provável o mais votado vai lá algumas vezes, e nunca com ela desligada', () => {
    const conta = (ligada: boolean) => {
      const m = mesa()
      m.go({ type: 'set', key: 'rodas', value: ligada })
      m.go({ type: 'start', id: 'maisProvavel' })
      if (m.s.game?.kind === 'frases') m.go({ type: 'next' })
      let n = 0
      for (let i = 0; i < 60; i++) {
        for (const id of m.ids.slice(1)) m.go({ type: 'card.vote', playerId: id, to: m.ids[0] })
        m.go({ type: 'reveal' }); m.go({ type: 'next' })
        if (m.s.cena) { n++; expect((m.s.cena as Roda).quem).toBe(m.ids[0]); m.go({ type: 'cena.sair' }) }
      }
      return n
    }
    expect(conta(false)).toBe(0)
    const n = conta(true)
    expect(n).toBeGreaterThan(8); expect(n).toBeLessThan(34)
  })
})

describe('previsões para 2027', () => {
  const fase = (m: ReturnType<typeof mesa>) => (m.s.game as PrevisoesGame).phase
  it('o aviso só aparece depois das 23h20, no fim de um jogo, e pode ficar para mais tarde', () => {
    const m = mesa()
    m.faltam(41 * MIN)
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'go', screen: 'menu' })
    expect(m.s.game).toBeNull()
    m.faltam(39 * MIN)
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'go', screen: 'menu' })
    expect(fase(m)).toBe('aviso')
    m.go({ type: 'skip' })
    expect(m.s).toMatchObject({ game: null, screen: 'menu' })
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'go', screen: 'menu' })
    expect(m.s.game).toBeNull()
    m.passa(11 * MIN)
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'go', screen: 'menu' })
    expect(fase(m)).toBe('aviso')
    m.faltam(5 * MIN); m.go({ type: 'skip' }); m.passa(11 * MIN); m.faltam(5 * MIN)
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'go', screen: 'menu' })
    expect(m.s.game).toBeNull()
  })
  it('entre cartas, às 23h35, volta depois ao mesmo jogo', () => {
    const m = mesa()
    m.go({ type: 'start', id: 'euNunca' })
    if (m.s.game?.kind === 'frases') m.go({ type: 'next' })
    m.faltam(24 * MIN); m.go({ type: 'next' })
    expect(fase(m)).toBe('aviso')
    m.go({ type: 'skip' })
    expect(m.s.game).toMatchObject({ kind: 'card', deck: 'euNunca' })
  })
  it('escrevem-se antes, ficam em segredo e abrem-se depois, uma só vez cada', () => {
    const m = mesa()
    m.faltam(30 * MIN); m.go({ type: 'previsoes' })
    const escreve = (de: number, sobre: number, texto: string) => m.go({ type: 'previsao.nova', playerId: m.ids[de], sobre: m.ids[sobre], texto })
    escreve(0, 1, 'Vai casar-se.'); escreve(0, 2, 'NBA nela'); escreve(0, 3, 'a mais'); escreve(1, 1, 'sobre mim'); escreve(2, 0, 'muda de casa')
    expect(m.s.previsoes.map(p => p.texto)).toEqual(['vai casar-se', 'NBA nela', 'muda de casa'])
    expect(JSON.stringify(publicView(m.s))).not.toContain('casar-se')
    expect(privateView(m.s, m.ids[0], m.now)!.previsoes).toHaveLength(2)
    m.go({ type: 'next' }); m.go({ type: 'next' })
    expect(m.s).toMatchObject({ screen: 'menu', previsoesFeitas: true })
    const s = recuperar(JSON.parse(JSON.stringify(m.s)))
    expect(s.previsoes).toHaveLength(3)
    m.faltam(-10 * MIN); m.go({ type: 'previsoes' })
    const lidas: number[] = []
    while (fase(m) !== 'fim') {
      expect(fase(m)).toBe('ler')
      const p = publicView(m.s).game!
      expect(p).toMatchObject({ kind: 'previsoes', autor: null, total: 3, votos: {} })
      lidas.push((m.s.game as PrevisoesGame).atual!)
      m.go({ type: 'previsao.votar', playerId: m.ids[4], em: m.ids[0] })
      m.passa(20_000); m.go({ type: 'timeout' })
      expect(fase(m)).toBe('quem')
      expect((publicView(m.s).game as { autor: string }).autor).toBeTruthy()
      m.go({ type: 'next' })
    }
    expect(new Set(lidas).size).toBe(3)
    expect(m.s.previsoes).toHaveLength(0)
  })
  it('sair para o menu a meio não traz logo outro aviso', () => {
    const m = mesa()
    m.faltam(30 * MIN); m.go({ type: 'previsoes' }); m.go({ type: 'go', screen: 'menu' })
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'go', screen: 'menu' })
    expect(m.s).toMatchObject({ game: null, previsoesFeitas: false })
  })
  it('sai quem a escreveu a meio da leitura', () => {
    const m = mesa()
    m.faltam(30 * MIN); m.go({ type: 'previsoes' })
    m.go({ type: 'previsao.nova', playerId: m.ids[0], sobre: m.ids[1], texto: 'vai casar-se' })
    m.go({ type: 'next' }); m.go({ type: 'next' }); m.faltam(-MIN); m.go({ type: 'previsoes' })
    m.go({ type: 'player.remove', id: m.ids[0] })
    expect(fase(m)).toBe('fim')
  })
})
