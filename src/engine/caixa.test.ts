import { describe, expect, it } from 'vitest'
import { limparFrase } from './caixa'
import { textoEuNunca, textoProvavel } from './decks'
import { initial, reduce } from './reducer'
import type { Action, State } from './types'
import { privateView, publicView } from './views'

function mesa() {
  let x = 7
  let s: State = initial()
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  const go = (a: Action) => (s = reduce(s, a, { now: 1, rand }))
  for (const name of ['Ana', 'Rui', 'Zé']) go({ type: 'player.add', name })
  return { get s() { return s }, go, ids: s.players.map(p => p.id) }
}

describe('caixa de frases', () => {
  it('completa a frase sem repetir o início nem deixar pontuação a dobrar', () => {
    expect(limparFrase('euNunca', ' Eu nunca... Menti ao meu chefe. ')).toBe('menti ao meu chefe')
    expect(limparFrase('maisProvavel', 'Quem é o mais provável de chorar?')).toBe('chorar')
    expect(limparFrase('maisProvavel', 'Quem tem mais probabilidade de chorar?')).toBe('chorar')
    expect(limparFrase('maisProvavel', 'Quem é mais provável chorar?')).toBe('chorar')
    expect(limparFrase('euNunca', 'TPC fiz a horas')).toBe('TPC fiz a horas')
    expect(limparFrase('euNunca', 'x'.repeat(200))).toHaveLength(90)
  })
  it('sai uma só vez, no jogo certo, e ninguém fica a saber de quem é', () => {
    const m = mesa()
    m.go({ type: 'frase.nova', playerId: m.ids[0], deck: 'euNunca', texto: 'dancei em cima de uma mesa' })
    m.go({ type: 'frase.nova', playerId: m.ids[1], deck: 'maisProvavel', texto: 'dormir no sofá' })
    expect(JSON.stringify(publicView(m.s))).not.toContain('dancei')
    expect(privateView(m.s, m.ids[1]).frases.map(f => f.texto)).toEqual(['dormir no sofá'])
    m.go({ type: 'start', id: 'euNunca' })
    const vistas: string[] = []
    for (let i = 0; i < 40; i++) {
      const g = publicView(m.s).game
      if (g?.kind === 'card' && g.texto) { vistas.push(textoEuNunca(g)); expect(JSON.stringify(g)).not.toContain(m.ids[0]) }
      m.go({ type: 'next' })
    }
    expect(vistas).toEqual(['Eu nunca dancei em cima de uma mesa'])
    m.go({ type: 'start', id: 'maisProvavel' })
    for (let i = 0; i < 40; i++) {
      const g = m.s.game
      if (g?.kind === 'card' && g.texto) {
        expect(textoProvavel(g)).toBe('Quem tem mais probabilidade de dormir no sofá?')
        m.go({ type: 'card.vote', playerId: m.ids[2], to: m.ids[0] })
        m.go({ type: 'next' })
        expect(m.s.game).toMatchObject({ revealed: true, texto: 'dormir no sofá' })
        break
      }
      m.go({ type: 'skip' })
    }
    expect(m.s.caixa).toEqual([])
  })
  it('limita a 3 por pessoa e só o autor as tira', () => {
    const m = mesa()
    for (const t of ['abc', 'abc', 'def', 'ghi', 'jkl', ' ']) m.go({ type: 'frase.nova', playerId: m.ids[0], deck: 'euNunca', texto: t })
    m.go({ type: 'frase.nova', playerId: 'intruso', deck: 'euNunca', texto: 'xyz' })
    expect(m.s.caixa.map(f => f.texto)).toEqual(['abc', 'def', 'ghi'])
    const { id } = m.s.caixa[0]
    m.go({ type: 'frase.tirar', playerId: m.ids[1], id })
    expect(m.s.caixa).toHaveLength(3)
    m.go({ type: 'frase.tirar', playerId: m.ids[0], id })
    expect(m.s.caixa).toHaveLength(2)
    m.go({ type: 'player.remove', id: m.ids[0] })
    expect(m.s.caixa).toHaveLength(0)
  })
  it('com telemóveis, o jogo começa com um minuto para escrever', () => {
    let s = initial()
    let now = 0
    let telemoveis = 3
    const go = (a: Action) => (s = reduce(s, a, { now, rand: () => 0.3, telemoveis }))
    for (const name of ['Ana', 'Rui']) go({ type: 'player.add', name })
    const [a, b] = s.players.map(p => p.id)
    go({ type: 'start', id: 'euNunca' })
    go({ type: 'frase.nova', playerId: a, deck: 'euNunca', texto: 'cantei no carro' })
    go({ type: 'frase.nova', playerId: a, deck: 'euNunca', texto: 'cantei no banho' })
    go({ type: 'frase.nova', playerId: b, deck: 'maisProvavel', texto: 'cantar' })
    const pub = publicView(s)
    expect(pub.game).toEqual({ kind: 'frases', id: 'euNunca', total: 2, pessoas: 1 })
    expect(JSON.stringify(pub)).not.toContain('cantei')
    go({ type: 'timeout' })
    expect(s.game?.kind).toBe('frases')
    now = 60_000
    go({ type: 'timeout' })
    expect(s).toMatchObject({ game: { kind: 'card', deck: 'euNunca' }, timer: null })
    go({ type: 'start', id: 'surpresa' })
    expect(s.game?.kind).toBe('frases')
    go({ type: 'next' })
    expect(s.game?.kind).toBe('card')
    telemoveis = 0
    go({ type: 'start', id: 'maisProvavel' })
    expect(s.game?.kind).toBe('card')
  })
})
