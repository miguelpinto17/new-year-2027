import { describe, expect, it } from 'vitest'
import { ARENAS, CEDO, LADRILHOS, LASER_S, saltoLaser, tempoDecorar, novoMapa, passagens, quantosSaem, type ArenaId } from './arena'
import { initial, reduce, type Ctx } from './reducer'
import type { Action, BombaGame, CadeirasGame, ChaoGame, LaserGame, State } from './types'
import { soAssiste } from './grupo'
import { publicView } from './views'
import { lerAcao } from '../net/protocol'

function mesa(n = 8, semente = 5) {
  let x = semente
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial(), now = 1000, ligados: string[] | null = null
  const ctx = (): Ctx => ({ now, rand, online: [], ligados: ligados ?? s.players.map(p => p.id), telemoveis: s.players.length, falta: 9e6 })
  const go = (a: Action) => (s = reduce(s, a, ctx()))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  go({ type: 'set', key: 'duelos', value: false }); go({ type: 'go', screen: 'menu' })
  return { get s() { return s }, get g() { return s.game! }, go, rand, ids: s.players.map(p => p.id), passa: (ms: number) => { now += ms }, tempo: () => { now += s.timer!.left; go({ type: 'timeout' }) }, liga: (v: string[]) => { ligados = v } }
}
type Mesa = ReturnType<typeof mesa>
const abrir = (m: Mesa, id: ArenaId) => { m.go({ type: 'start', id }); m.go({ type: 'next' }) }
function jogar(m: Mesa) {
  const v: Record<string, number> = {}
  for (let i = 0; i < 3000; i++) {
    const g = m.g as BombaGame | CadeirasGame | LaserGame | ChaoGame
    if (g.phase === 'fim') return g
    if (g.kind === 'bomba' && g.phase === 'jogo') { const b = g.bombas[0]; m.go({ type: 'bomba.passar', playerId: b.com, para: g.vivos[Math.floor(m.rand() * g.vivos.length)], v: b.v }) }
    if (g.kind === 'cadeiras' && g.phase === 'sentar') { for (const id of g.vivos) if (m.rand() < 0.9) m.go({ type: 'cadeira.sentar', playerId: id, ms: Math.floor(300 + m.rand() * 900) }); m.go({ type: 'reveal' }); continue }
    if (g.kind === 'chao' && g.phase === 'escolher') for (const id of g.vivos) m.go({ type: 'chao.escolher', playerId: id, v: Math.floor(m.rand() * LADRILHOS) })
    if (g.kind === 'laser' && g.phase === 'jogo') { const t = LASER_S * 1000 - m.s.timer!.left, k = g.passagens.filter(p => p <= t).length; for (const id of g.vivos) { v[id] = k; if (k && m.rand() < 0.05) m.go({ type: 'laser.toque', playerId: id, i: k - 1 }) } }
    if (m.g && 'phase' in m.g && m.g.phase === 'jogo') { m.passa(700); m.s.timer!.left -= 700; if (m.s.timer!.left <= 0) m.go({ type: 'timeout' }); else m.go({ type: 'grupo.passo', v }) } else m.tempo()
  }
  throw new Error('não acabou')
}

describe('jogos de eliminação', () => {
  it('acabam sempre, com alguém a ganhar e sem perder ninguém pelo caminho', () => {
    for (const id of ARENAS) for (const n of [3, 4, 9, 15, 20]) for (let k = 1; k <= 6; k++) {
      const m = mesa(n, k * 91 + n); abrir(m, id); const g = jogar(m)
      expect(g.vivos.length).toBeGreaterThan(0)
      expect([...g.vivos, ...g.caidos.map(x => x.id)].sort()).toEqual([...m.ids].sort())
      if (id === 'bomba' || id === 'cadeiras') expect(g.vivos).toHaveLength(1)
      m.go({ type: 'next' }); expect(m.g).toMatchObject({ kind: id, phase: 'pronto', caidos: [] })
    }
  })
  it('pedem gente que chegue e aguentam quem sai do grupo a meio', () => {
    const p = mesa(2); p.go({ type: 'start', id: 'bomba' }); expect(p.s.aviso).toMatch(/A Bomba precisa de pelo menos 3/)
    for (const id of ARENAS) { const m = mesa(4); abrir(m, id); for (const x of m.ids.slice(0, 3)) m.go({ type: 'player.remove', id: x }); expect(m.s.game === null || (m.g as BombaGame).phase === 'fim').toBe(true) }
  })
  it('bomba: só passa quem a tem, e nunca para quem já tem outra', () => {
    const m = mesa(12); abrir(m, 'bomba'); m.tempo()
    const g = () => m.g as BombaGame, [a, b, c] = g().bombas, livre = m.ids.find(id => !g().bombas.some(x => x.com === id))!
    expect(g().bombas).toHaveLength(3); expect(new Set([a.com, b.com, c.com]).size).toBe(3)
    m.go({ type: 'bomba.passar', playerId: a.com, para: b.com, v: 0 }); m.go({ type: 'bomba.passar', playerId: livre, para: a.com, v: 0 }); m.go({ type: 'bomba.passar', playerId: a.com, para: livre, v: 7 })
    expect(g().bombas).toEqual([a, b, c])
    m.go({ type: 'bomba.passar', playerId: a.com, para: livre, v: 0 }); expect(g().bombas[0]).toEqual({ com: livre, de: a.com, v: 1 })
    // ninguém sabe quando rebenta
    expect(JSON.stringify(publicView(m.s))).not.toContain('resta')
  })
  it('cadeiras: saem os mais lentos, e quem toca cedo fica atrás de quem se sentou', () => {
    const m = mesa(8); abrir(m, 'cadeiras'); const [a, b, ...r] = m.ids
    m.go({ type: 'cadeira.sentar', playerId: a, ms: -1 }); m.go({ type: 'cadeira.sentar', playerId: b, ms: 200 })
    expect((m.g as CadeirasGame).tempos).toEqual({ [a]: CEDO })
    m.tempo(); m.go({ type: 'cadeira.sentar', playerId: a, ms: 100 }); r.forEach((id, i) => m.go({ type: 'cadeira.sentar', playerId: id, ms: 300 + i }))
    m.go({ type: 'reveal' })
    expect(quantosSaem(8)).toBe(2); expect(new Set((m.g as CadeirasGame).saem)).toEqual(new Set([a, b]))
  })
  it('laser: uma falha de rede que cala toda a gente não elimina ninguém, mas quem se cala sozinho sai', () => {
    const m = mesa(4), [a, b, c, d] = m.ids; abrir(m, 'laser'); m.tempo(); const g = () => m.g as LaserGame
    m.passa(g().passagens[4] + 5200); m.go({ type: 'grupo.passo', v: {} }); expect(g().vivos).toHaveLength(4)
    m.go({ type: 'grupo.passo', v: { [a]: 5, [b]: 5, [c]: 5 } }); expect(g().vivos).toEqual([a, b, c]); expect(g().caidos.map(x => x.id)).toEqual([d])
  })
  it('laser: um toque e está fora, não se inventam passagens futuras e um empate na última passagem é empate', () => {
    const m = mesa(3), [a, b, c] = m.ids; abrir(m, 'laser'); m.tempo()
    const g = () => m.g as LaserGame, ir = (i: number) => { const alvo = g().passagens[i] + 100, t = LASER_S * 1000 - (m.s.timer!.endsAt! - agora.t); m.passa(alvo - t); agora.t += alvo - t }, agora = { t: m.s.timer!.endsAt! - LASER_S * 1000 }
    ir(0); m.go({ type: 'laser.toque', playerId: b, i: 9 }); expect(g().vivos).toEqual([a, b, c])
    m.go({ type: 'laser.toque', playerId: a, i: 0 }); m.go({ type: 'laser.toque', playerId: a, i: 0 }); expect(g().caidos).toHaveLength(1)
    expect(g().vivos).toEqual([b, c])
    ir(2); m.go({ type: 'laser.toque', playerId: b, i: 2 }); m.go({ type: 'laser.toque', playerId: c, i: 2 }); expect(g().phase).toBe('jogo')
    m.passa(1400); m.go({ type: 'grupo.passo', v: { [a]: 3, [b]: 3, [c]: 3 } })
    expect(g()).toMatchObject({ phase: 'fim', vivos: [b, c] })
  })
  it('laser: quem fica calado, sem rede ou com o ecrã apagado, não ganha por isso', () => {
    const m = mesa(3), [a, b, c] = m.ids; abrir(m, 'laser'); m.tempo(); m.passa(16_000)
    m.go({ type: 'grupo.passo', v: { [a]: 9, [b]: 9 } }); expect((m.g as LaserGame).vivos).toEqual([a, b]); expect((m.g as LaserGame).caidos).toEqual([{ id: c, n: 0 }])
  })
  it('chão: o mapa esconde-se enquanto se escolhe, e se errarem todos ninguém cai', () => {
    const m = mesa(4); abrir(m, 'chao'); const g = () => m.g as ChaoGame
    expect(publicView(m.s).game).toMatchObject({ phase: 'decorar', alvo: null }); m.tempo()
    expect(publicView(m.s).game).toMatchObject({ phase: 'escolher', mapa: [] }); expect(g().mapa).toContain(g().alvo)
    const errado = g().mapa.findIndex(x => x !== g().alvo), certo = g().mapa.indexOf(g().alvo!)
    m.go({ type: 'chao.escolher', playerId: m.ids[0], v: errado }); m.tempo(); expect(g().aguentou).toBe(true); m.tempo(); expect(g().vivos).toHaveLength(4)
    m.tempo(); const c2 = g().mapa.indexOf(g().alvo!); m.go({ type: 'chao.escolher', playerId: m.ids[0], v: errado }); m.go({ type: 'chao.escolher', playerId: m.ids[0], v: c2 }); m.go({ type: 'chao.escolher', playerId: m.ids[1], v: c2 }); m.tempo(); m.tempo()
    expect(g().vivos).toEqual(m.ids.slice(0, 2)); expect(certo).toBeGreaterThanOrEqual(0)
  })
  it('o laser acelera mas dá sempre tempo de aterrar, e o chão fica mais difícil', () => {
    for (let k = 1; k < 40; k++) { const m = mesa(3, k), p = passagens(m.rand), d = p.slice(1).map((x, i) => x - p[i]); p.forEach((_, i) => { const x = saltoLaser(p, i); expect(x.volta).toBeLessThan(d[i] ?? 9e9); expect(x.ate + 95).toBeLessThan(d[i - 1] ?? 9e9) }); expect(d.at(-1)).toBeLessThan(420); expect(d.slice(0, 5).reduce((a, b) => a + b)).toBeGreaterThan(d.slice(-5).reduce((a, b) => a + b)); expect(new Set(novoMapa(1, m.rand)).size).toBe(4); expect(new Set(novoMapa(9, m.rand)).size).toBe(12); expect(tempoDecorar(5)).toBeLessThan(tempoDecorar(1)) }
  })
  it('um telemóvel só manda jogadas bem formadas', () => {
    expect(lerAcao({ type: 'chao.escolher', playerId: 'a', v: 'x' })).toBeNull(); expect(lerAcao({ type: 'bomba.passar', playerId: 'a', para: 3, v: 1 })).toBeNull()
    expect(lerAcao({ type: 'cadeira.sentar', playerId: 'a', ms: 300 })).toBeTruthy(); expect(lerAcao({ type: 'laser.toque', playerId: 'a', i: 2 })).toBeTruthy()
  })
})

describe('reações de quem só assiste', () => {
  const ids = ['a', 'b', 'c'], vivos = ['a', 'b']
  it('quem saiu ou chegou a meio pode reagir; quem joga não', () => {
    for (const kind of [...ARENAS, 'ponte']) {
      expect(soAssiste({ kind, phase: 'jogo', ids, vivos }, 'c')).toBe(true)
      expect(soAssiste({ kind, phase: 'jogo', ids, vivos }, 'novo')).toBe(true)
      expect(soAssiste({ kind, phase: 'jogo', ids, vivos }, 'a')).toBe(false)
    }
    expect(soAssiste({ kind: 'luz', phase: 'jogo', ids }, 'a')).toBe(false)
    expect(soAssiste({ kind: 'luz', phase: 'jogo', ids }, 'novo')).toBe(true)
    expect(soAssiste({ kind: 'quiz', phase: 'pergunta' }, 'a')).toBe(false)
    expect(soAssiste(null, 'a')).toBe(false)
  })
})
