import { describe, expect, it } from 'vitest'
import { ESPERA } from './desafio'
import { initial, reduce } from './reducer'
import type { Action, State } from './types'
import { privateView, publicView } from './views'

const DESCANSO_MS = ESPERA * 60_000, INTERVALO_MS = DESCANSO_MS / 2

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
  it('na corrida de cavalos nada interrompe: o desafio espera que ela acabe', () => {
    const m = mesa()
    m.go({ type: 'start', id: 'cavalos' }); m.lanca(0, [1])
    expect(m.s.desafio).toBeNull(); expect(m.s.fila).toHaveLength(1)
    m.go({ type: 'next' }); expect(m.s.game).toMatchObject({ phase: 'corrida' })
    m.go({ type: 'desafio.chamar' }); m.go({ type: 'duelo' }); m.go({ type: 'roda' })
    expect(m.s).toMatchObject({ desafio: null, duelo: null, cena: null })
    for (let i = 0; i < 400 && (m.s.game as { phase: string }).phase === 'corrida'; i++) m.go({ type: 'race.step' })
    m.go({ type: 'desafio.chamar' }); expect(m.s.desafio).toMatchObject({ autor: m.ids[0] })
  })
  it('uma pessoa só: se conseguir paga quem desafiou; recusar também se paga', () => {
    const m = mesa()
    m.lanca(0, [1]); m.go({ type: 'desafio.decidir', v: 0 })
    expect(m.s.desafio).toMatchObject({ ganha: [m.ids[1]], paga: [m.ids[0]] })
    m.go({ type: 'next' })
    m.passa(INTERVALO_MS); m.lanca(2, [3]); m.go({ type: 'desafio.recusar', playerId: m.ids[3] })
    expect(m.s.desafio).toMatchObject({ fase: 'fim', recusou: true, paga: [m.ids[3]] })
    m.go({ type: 'next' }); m.passa(INTERVALO_MS)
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
    // o grupo joga cinco minutos ao resto antes do seguinte
    expect(m.s.desafio).toBeNull()
    expect(privateView(m.s, m.ids[3], 1000).naFila).toBe(INTERVALO_MS)
    m.passa(INTERVALO_MS); m.go({ type: 'next' })
    expect(m.s.desafio!.autor).toBe(m.ids[3])
  })
  it('passa à frente quem lançou menos, e quem comanda pode chamar já o próximo', () => {
    const m = mesa()
    m.lanca(0, [1]); m.go({ type: 'desafio.sair' }); m.passa(DESCANSO_MS)
    m.go({ type: 'start', id: 'quiz' }); m.go({ type: 'next' })
    m.lanca(0, [1]); m.lanca(2, [1]); m.lanca(3, [1])
    m.go({ type: 'desafio.chamar' })
    expect(m.s.desafio).toBeNull()
    expect(publicView(m.s).chamavel).toBe(false)
    m.go({ type: 'go', screen: 'menu' })
    expect(m.s.desafio!.autor).toBe(m.ids[2])
    m.go({ type: 'desafio.sair' })
    expect(publicView(m.s).chamavel).toBe(true)
    m.go({ type: 'desafio.chamar' })
    expect(m.s.desafio!.autor).toBe(m.ids[3])
    m.go({ type: 'desafio.sair' })
    expect(privateView(m.s, m.ids[0], 1000 + DESCANSO_MS).naFila).toBe(INTERVALO_MS)
  })
  it('recusa pedidos inválidos, repetidos e perto da meia-noite', () => {
    const m = mesa()
    m.lanca(0, [0]); m.lanca(0, [0, 1]); m.lanca(0, []); m.lanca(0, [1, 2, 3]); m.lanca(0, [1], '   ')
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

describe('quais são as hipóteses?', () => {
  const pede = (m: ReturnType<typeof mesa>, texto = 'Quais são as hipóteses de Ligares ao teu ex?', quem = [1]) =>
    m.go({ type: 'desafio.novo', playerId: m.ids[0], texto, quem: quem.map(i => m.ids[i]), preco: '', hip: true })
  const jogar = (m: ReturnType<typeof mesa>, a: number, b: number) => {
    m.go({ type: 'desafio.limite', playerId: m.ids[1], n: 100 })
    m.go({ type: 'desafio.numero', playerId: m.ids[0], n: a }); m.go({ type: 'desafio.numero', playerId: m.ids[1], n: b })
  }
  it('só o desafiado escolhe o limite, os números são secretos e iguais obrigam a fazer', () => {
    const m = mesa()
    m.go({ type: 'start', id: 'euNunca' })
    const jogo = m.s.game
    pede(m)
    expect(m.s.desafio).toMatchObject({ fase: 'limite', texto: 'ligares ao teu ex' })
    for (const [i, n] of [[0, 10], [2, 10], [1, 1], [1, 101], [1, 2.5]]) m.go({ type: 'desafio.limite', playerId: m.ids[i], n })
    expect(m.s.desafio!.fase).toBe('limite')
    m.go({ type: 'desafio.limite', playerId: m.ids[1], n: 100 })
    for (const [i, n] of [[2, 5], [0, 0], [0, 101], [0, 42], [0, 7]]) m.go({ type: 'desafio.numero', playerId: m.ids[i], n })
    expect(publicView(m.s).desafio).toMatchObject({ fase: 'numeros', votaram: [m.ids[0]], hip: { limite: 100, nums: {} } })
    expect(privateView(m.s, m.ids[0]).meuNumero).toBe(42)
    expect(JSON.stringify([publicView(m.s), privateView(m.s, m.ids[1])])).not.toContain('42')
    m.go({ type: 'desafio.numero', playerId: m.ids[1], n: 42 })
    expect(publicView(m.s).desafio).toMatchObject({ fase: 'contagem', hip: { nums: {} } })
    m.go({ type: 'next' }); m.go({ type: 'reveal' })
    expect(publicView(m.s).desafio).toMatchObject({ fase: 'fim', paga: [m.ids[1]], hip: { nums: { [m.ids[0]]: 42, [m.ids[1]]: 42 } } })
    m.go({ type: 'next' })
    expect(m.s).toMatchObject({ desafio: null, game: jogo })
  })
  it('diferentes, safa-se; também pode recusar e cancelar', () => {
    const m = mesa()
    pede(m); jogar(m, 3, 4); m.go({ type: 'reveal' })
    expect(m.s.desafio).toMatchObject({ fase: 'fim', paga: [], recusou: false })
    m.go({ type: 'next' }); m.passa(DESCANSO_MS)
    pede(m); m.go({ type: 'desafio.recusar', playerId: m.ids[0] })
    expect(m.s.desafio!.fase).toBe('limite')
    m.go({ type: 'desafio.recusar', playerId: m.ids[1] })
    expect(m.s.desafio).toMatchObject({ fase: 'fim', recusou: true, paga: [] })
    m.go({ type: 'next' }); m.passa(DESCANSO_MS)
    pede(m); m.go({ type: 'desafio.sair' })
    expect(m.s.desafio).toBeNull()
    m.passa(DESCANSO_MS)
    pede(m, 'x', [1, 2]); pede(m, 'x', [0]); pede(m, ' ? ')
    expect(m.s.desafio).toBeNull()
    pede(m); m.go({ type: 'player.remove', id: m.ids[1] })
    expect(m.s.desafio).toBeNull()
  })
})

describe('tempo entre desafios', () => {
  it('vale logo para quem já está à espera, e sem espera desafia-se a seguir', () => {
    const m = mesa()
    m.lanca(0, [1]); m.go({ type: 'desafio.sair' })
    expect(privateView(m.s, m.ids[0], 1000).descanso).toBe(DESCANSO_MS)
    m.go({ type: 'espera', min: 3 })
    expect(privateView(m.s, m.ids[0], 1000).descanso).toBe(3 * 60_000)
    m.go({ type: 'espera', min: 0 }); m.lanca(0, [1])
    expect(m.s.desafio!.autor).toBe(m.ids[0])
  })
  it('aumentar não volta a prender quem já podia, e o grupo espera metade', () => {
    const m = mesa()
    m.lanca(0, [1]); m.go({ type: 'desafio.sair' }); m.passa(DESCANSO_MS)
    m.go({ type: 'espera', min: 20 })
    m.lanca(0, [1]); expect(m.s.desafio!.autor).toBe(m.ids[0])
    m.go({ type: 'desafio.sair' }); m.lanca(2, [3])
    expect(privateView(m.s, m.ids[2], 1000 + DESCANSO_MS).naFila).toBe(10 * 60_000)
  })
  it('recusa valores fora dos limites e mantém-se ao começar do zero', () => {
    const m = mesa()
    for (const min of [-1, 61, 2.5, NaN]) m.go({ type: 'espera', min })
    expect(m.s.espera).toBe(ESPERA)
    m.go({ type: 'espera', min: 4 }); m.go({ type: 'zerar' })
    expect(m.s.espera).toBe(4)
  })
})
