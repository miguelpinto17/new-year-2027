import { describe, expect, it } from 'vitest'
import { merito } from './duelo'
import { balanco, deslize, esgotou, folga, forca, JOGOS, juntaXY, limiteRolha, mesaDe, mira, pontosSeta, ponteiro, pressao, separaXY, TOMBA, torre, valorDe } from './mini'
import { initial, reduce } from './reducer'
import type { Action, State, TipoDuelo } from './types'
import { publicView } from './views'

function mesa(n = 5) {
  let x = 7, now = 1000
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  const go = (a: Action) => (s = reduce(s, a, { now, rand, online: s.players.map(p => p.id) }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  go({ type: 'go', screen: 'menu' })
  const ids = s.players.map(p => p.id)
  const passa = (ms: number) => { now += ms; go({ type: 'timeout' }) }
  return {
    get s() { return s }, go, ids, passa,
    desafia: (mini: TipoDuelo, quem = [1], de = 0) => go({ type: 'desafio.novo', playerId: ids[de], texto: '', quem: quem.map(i => ids[i]), preco: '2 goles', mini }),
    joga: () => { passa(15_000); for (const id of s.duelo!.quem) go({ type: 'duelo.pronto', playerId: id }); passa(6000); if (s.duelo!.fase === 'anuncio') go({ type: 'next' }); passa(3000) },
    jogada: (i: number, v: number) => go({ type: 'duelo.jogada', playerId: ids[i], v }),
  }
}

describe('contas dos minijogos', () => {
  it('setas: pontos do alvo verdadeiro', () => {
    expect(pontosSeta(0, 0).pontos).toBe(50); expect(pontosSeta(0, 12).pontos).toBe(25)
    expect(pontosSeta(0, 103)).toEqual({ pontos: 60, nome: 'Triplo 20' }); expect(pontosSeta(0, 165).pontos).toBe(40)
    expect(pontosSeta(60, 0).pontos).toBe(6); expect(pontosSeta(-60, 0).pontos).toBe(11); expect(pontosSeta(0, -60).pontos).toBe(3); expect(pontosSeta(0, 175).pontos).toBe(0)
    for (const [x, y] of [[0, 0], [-133, 87], [399, -400]]) expect(separaXY(juntaXY(x, y))).toEqual([x, y])
    let dentro = 0
    for (let t = 0; t < 60; t += 0.05) { const [x, y] = mira(t, 1, 44); if (pontosSeta(x, y).pontos) dentro++; expect(Math.hypot(x, y)).toBeLessThan(260) }
    expect(dentro).toBeGreaterThan(900)
  })
  it('torre: cai quando o copo fica fora do de baixo, e o primeiro assenta sempre', () => {
    expect(torre([90, 100, 80])).toEqual({ copos: 3, erro: 30, caiu: false })
    expect(torre([0, TOMBA + 1])).toMatchObject({ copos: 1, caiu: true })
    expect(valorDe('torre', [0, 0, 0], 1)!).toBeGreaterThan(valorDe('torre', [0, 9, 0], 1)!)
    expect(valorDe('torre', [0, 40, 80, 40], 1)!).toBeGreaterThan(valorDe('torre', [0, 0, 0], 1)!)
    expect(Math.max(...Array.from({ length: 200 }, (_, i) => balanco(i / 50, 3)))).toBeGreaterThan(130)
  })
  it('shot, rolha e braço têm sempre solução', () => {
    for (let s = 0; s < 200; s++) {
      expect(mesaDe(s)).toBeGreaterThan(deslize(1)); expect(mesaDe(s)).toBeLessThan(deslize(6))
      expect(limiteRolha(s)).toBeGreaterThan(pressao(2)); expect(limiteRolha(s)).toBeLessThan(100)
    }
    expect(folga(1500, 1500)).toBe(0); expect(folga(1501, 1500)).toBeNull()
    expect(valorDe('shot', [9999, mesaDe(3) - 40, 200], 3)).toBe(40); expect(valorDe('shot', [9999], 3)).toBe(-1)
    expect(merito('shot', 10)).toBeGreaterThan(merito('shot', 90)); expect(merito('shot', 900)).toBeGreaterThan(merito('shot', -1))
    expect(forca(ponteiro(0))).toBeGreaterThan(forca(0.3)); expect(forca(0.9)).toBeLessThan(0)
  })
})

describe('desafio para um minijogo', () => {
  it('escolher uma pessoa é jogar contra ela, e quem perde paga o preço em vez de ir à roda', () => {
    const m = mesa()
    m.desafia('shot')
    expect(m.s.desafio).toBeNull()
    expect(m.s.duelo).toMatchObject({ tipo: 'shot', quem: [m.ids[0], m.ids[1]], autor: m.ids[0], preco: '2 goles', fase: 'apostas' })
    m.joga()
    expect(m.s.duelo!.fase).toBe('jogo')
    const mesaMm = mesaDe(m.s.duelo!.penalti)
    m.jogada(2, 100)
    for (let i = 0; i < 4; i++) m.jogada(0, mesaMm - 30)
    expect(m.s.duelo!.jogadas).toEqual({ [m.ids[0]]: [mesaMm - 30, mesaMm - 30, mesaMm - 30] })
    for (let i = 0; i < 3; i++) m.jogada(1, mesaMm + 5)
    expect(m.s.duelo).toMatchObject({ fase: 'jogo', fechado: true })
    m.passa(4000)
    expect(m.s.duelo).toMatchObject({ fase: 'fim', vencedor: m.ids[0], valores: { [m.ids[0]]: 30, [m.ids[1]]: -1 } })
    m.go({ type: 'skip' }); expect(m.s.duelo!.fase).toBe('fim')
    m.go({ type: 'next' })
    expect(m.s).toMatchObject({ duelo: null, cena: null, screen: 'menu' })
  })
  it('recusar paga; quem lançou não pode recusar; não dá para se desafiar a si próprio', () => {
    const m = mesa()
    m.desafia('setas', [0]); expect(m.s.duelo).toBeNull()
    m.desafia('setas', [2, 3])
    expect(m.s.duelo!.quem).toEqual([m.ids[2], m.ids[3]])
    m.go({ type: 'duelo.recusar', playerId: m.ids[0] }); expect(m.s.duelo!.recusou).toBeUndefined()
    m.go({ type: 'duelo.recusar', playerId: m.ids[3] })
    expect(m.s.duelo).toMatchObject({ fase: 'fim', recusou: true, vencedor: m.ids[2] })
  })
  it('penáltis: escolha secreta, defesa no mesmo lado e fim antecipado', () => {
    const m = mesa()
    m.desafia('penaltis'); m.joga()
    m.jogada(0, 2)
    expect(publicView(m.s).duelo).toMatchObject({ escolheram: [m.ids[0]], pen: { escolhas: {} } })
    m.jogada(0, 1); m.jogada(1, 0)
    expect(m.s.duelo!.pen).toMatchObject({ fase: 'remate', golos: [1, 0], lances: [{ quem: 0, r: 2, d: 0, golo: true }] })
    m.passa(4000)
    for (let i = 0; i < 9 && m.s.duelo!.fase === 'jogo'; i++) { const z = m.s.duelo!.pen!.n % 2 === 0; m.jogada(0, 1); m.jogada(1, z ? 2 : 1); m.passa(4000) }
    expect(m.s.duelo).toMatchObject({ fase: 'fim', vencedor: m.ids[0] })
    expect(m.s.duelo!.pen!.lances.length).toBeLessThan(6)
  })
  it('todos os jogos acabam mesmo que ninguém jogue', () => {
    for (const t of JOGOS) {
      const m = mesa()
      m.desafia(t); m.joga()
      for (let i = 0; i < 40 && m.s.duelo!.fase !== 'fim'; i++) m.passa(33_000)
      expect(m.s.duelo!.fase).toBe('fim')
      if (t !== 'penaltis') expect(m.s.duelo!.vencedor).toBeNull()
    }
    expect(esgotou('torre', [0, 200])).toBe(true); expect(esgotou('braco', [1])).toBe(false)
  })
})
