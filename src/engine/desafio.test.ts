import { describe, expect, it } from 'vitest'
import { DESCANSO_MS } from './desafio'
import { initial, reduce } from './reducer'
import type { Action, State } from './types'
import { privateView, publicView } from './views'

function mesa(n = 6) {
  let x = 5
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  let now = 1000
  let sossego = false
  const go = (a: Action) => (s = reduce(s, a, { now, rand, sossego }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  go({ type: 'go', screen: 'menu' })
  const ids = s.players.map(p => p.id)
  const lanca = (de: number, quem: number[], texto = 'Braço de ferro') => go({ type: 'desafio.novo', playerId: ids[de], texto, quem: quem.map(i => ids[i]), preco: '2 goles' })
  return { get s() { return s }, go, ids, lanca, passa: (ms: number) => { now += ms }, calma: (v: boolean) => { sossego = v } }
}

describe('desafios do grupo', () => {
  it('aparece logo, o grupo vota em segredo e a maioria decide', () => {
    const m = mesa()
    m.go({ type: 'start', id: 'euNunca' })
    const jogo = m.s.game
    m.lanca(0, [1, 2])
    expect(m.s.desafio).toMatchObject({ fase: 'aberto', autor: m.ids[0] })
    m.go({ type: 'desafio.votar', playerId: m.ids[3] })
    expect(m.s.desafio!.fase).toBe('aberto')
    m.go({ type: 'desafio.votar', playerId: m.ids[0] })
    const voto = (i: number, v: 0 | 1) => m.go({ type: 'desafio.voto', playerId: m.ids[i], v })
    voto(1, 0); voto(0, 1); voto(3, 1); voto(4, 0)
    expect(publicView(m.s).desafio).toMatchObject({ votos: {}, votaram: [m.ids[0], m.ids[3], m.ids[4]] })
    expect(privateView(m.s, m.ids[3]).votoDesafio).toBe(1)
    m.go({ type: 'reveal' })
    expect(m.s.desafio).toMatchObject({ fase: 'fim', ganha: [m.ids[2]], paga: [m.ids[1]] })
    expect(m.s.contas[m.ids[2]].duelos).toBe(1)
    m.go({ type: 'next' })
    expect(m.s).toMatchObject({ desafio: null, game: jogo })
  })
  it('uma pessoa só: se conseguir paga quem desafiou; recusar também se paga', () => {
    const m = mesa()
    m.lanca(0, [1]); m.go({ type: 'desafio.decidir', v: 0 })
    expect(m.s.desafio).toMatchObject({ ganha: [m.ids[1]], paga: [m.ids[0]] })
    m.go({ type: 'next' })
    m.lanca(2, [3]); m.go({ type: 'desafio.recusar', playerId: m.ids[3] })
    expect(m.s.desafio).toMatchObject({ fase: 'fim', recusou: true, paga: [m.ids[3]] })
    m.go({ type: 'next' })
    m.lanca(4, [5, 1]); m.go({ type: 'desafio.recusar', playerId: m.ids[5] })
    expect(m.s.desafio).toMatchObject({ ganha: [m.ids[1]], paga: [m.ids[5]] })
  })
  it('não estraga uma pergunta: espera pela pausa seguinte', () => {
    const m = mesa()
    m.go({ type: 'start', id: 'quiz' }); m.go({ type: 'next' })
    m.lanca(0, [1, 2]); m.lanca(3, [4])
    expect(m.s.desafio).toBeNull()
    expect(publicView(m.s).fila).toEqual([m.ids[0], m.ids[3]])
    m.go({ type: 'go', screen: 'menu' })
    expect(m.s.desafio!.autor).toBe(m.ids[0])
    m.go({ type: 'desafio.sair' })
    expect(m.s.desafio).toBeNull()
    m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'next' })
    expect(m.s.desafio!.autor).toBe(m.ids[3])
  })
  it('recusa pedidos inválidos, repetidos e perto da meia-noite', () => {
    const m = mesa()
    m.lanca(0, [0]); m.lanca(0, []); m.lanca(0, [1, 2, 3]); m.lanca(0, [1], '   ')
    expect(m.s.desafio).toBeNull()
    m.lanca(0, [1], 'x'.repeat(300))
    expect(m.s.desafio!.texto).toHaveLength(90)
    m.go({ type: 'desafio.sair' }); m.lanca(0, [1])
    expect(m.s.desafio).toBeNull()
    m.passa(DESCANSO_MS); m.calma(true); m.lanca(0, [1])
    expect(m.s).toMatchObject({ desafio: null })
    expect(m.s.fila).toHaveLength(1)
    m.go({ type: 'player.remove', id: m.ids[1] })
    expect(m.s.fila).toHaveLength(0)
    m.go({ type: 'set', key: 'desafiar', value: false }); m.passa(DESCANSO_MS); m.calma(false); m.lanca(2, [3])
    expect(m.s.desafio).toBeNull()
  })
})
