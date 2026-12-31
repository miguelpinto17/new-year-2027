import { describe, expect, it } from 'vitest'
import { novoMapa } from './arena'
import { initial, reduce } from './reducer'
import type { Action, BombaGame, ImpostorGame, State, WordsGame } from './types'

const MIN = 60_000
function mesa(n = 5) {
  let x = 11, now = 1000, falta = 180 * MIN
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial()
  const go = (a: Action) => { now += 1000; const ids = s.players.map(p => p.id); return (s = reduce(s, a, { now, rand, falta, online: ids, ligados: ids } as Parameters<typeof reduce>[2])) }
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  for (const key of ['duelos', 'rodas'] as const) go({ type: 'set', key, value: false })
  go({ type: 'go', screen: 'menu' })
  return { get s() { return s }, set s(v: State) { s = v }, go, ids: s.players.map(p => p.id), faltam: (ms: number) => { falta = ms } }
}

describe('Chão Falso', () => {
  it('a primeira ronda só tem 4 símbolos e as outras ficam como estavam', () => {
    const quantos = (n: number) => new Set(novoMapa(n, () => 0.3)).size
    expect(quantos(1)).toBe(4); expect(quantos(2)).toBe(8)
    expect(quantos(3)).toBeGreaterThanOrEqual(quantos(2))
  })
})

describe('erros encontrados no ensaio', () => {
  it('nem a roda nem a classificação se abrem por cima de um desafio', () => {
    const m = mesa()
    m.go({ type: 'desafio.novo', playerId: m.ids[0], texto: 'cantar', quem: [m.ids[1]], preco: '', hip: true })
    expect(m.s.desafio).toBeTruthy()
    m.s = { ...m.s, pontos: { [m.ids[0]]: 3 } }
    for (const type of ['tabela', 'roda', 'duelo'] as const) { m.go({ type }); expect(m.s.cena).toBeNull(); expect(m.s.duelo).toBeNull() }
    m.go({ type: 'go', screen: 'menu' }); expect(m.s.desafio).toBeNull()
  })
  it('um torneio já ganho reabre no pódio', () => {
    const m = mesa(); m.go({ type: 'start', id: 'torneio' }); m.go({ type: 'next' })
    m.s = { ...m.s, torneio: { ...m.s.torneio!, vitorias: { [m.ids[0]]: m.s.torneio!.alvo } } }
    m.go({ type: 'go', screen: 'menu' }); m.go({ type: 'start', id: 'torneio' })
    expect(m.s.game).toMatchObject({ kind: 'torneio', phase: 'fim' })
  })
  it('o aviso das previsões não tapa o placar do torneio', () => {
    const m = mesa(); m.go({ type: 'start', id: 'torneio' }); m.go({ type: 'next' }); m.faltam(30 * MIN)
    const jogo = { kind: 'luz', phase: 'fim', ids: m.ids, pos: {}, visto: {}, luz: 'verde', n: 1, resta: 0, apanhados: {}, quedas: {}, chegada: [m.ids[0]], bebem: [] } as State['game']
    m.s = { ...m.s, game: jogo, torneio: { ...m.s.torneio!, aDecorrer: true } }
    m.go({ type: 'next' }); expect(m.s.game?.kind).toBe('torneio')
    m.s = { ...m.s, game: jogo, torneio: null }
    m.go({ type: 'next' }); expect(m.s.game?.kind).toBe('previsoes')
  })
  it('uma acusação interrompida não apaga a missão', () => {
    const acusada = () => { const m = mesa(); m.go({ type: 'start', id: 'euNunca' }); m.go({ type: 'missao.nova', playerId: m.ids[0], alvo: m.ids[1], texto: 'Dança' }); m.go({ type: 'missao.acusar', playerId: m.ids[2], alvo: m.ids[1] }); for (let i = 0; i < 4 && !m.s.cena; i++) m.go({ type: 'next' }); expect(m.s.cena?.kind).toBe('missao'); return m }
    let m = acusada(); m.go({ type: 'go', screen: 'menu' }); expect(m.s.missoes).toHaveLength(1)
    m = acusada(); m.go({ type: 'player.remove', id: m.ids[2] }); expect(m.s.missoes).toHaveLength(1)
    m = acusada(); m.go({ type: 'player.remove', id: m.ids[1] }); expect(m.s.missoes).toHaveLength(0)
  })
  it('remover quem não está na ronda do Impostor não a recomeça', () => {
    const m = mesa(6); m.go({ type: 'start', id: 'impostor' }); m.go({ type: 'player.add', name: 'Tarde' })
    const antes = m.s.game as ImpostorGame, id = m.s.players.at(-1)!.id
    expect(antes.order).not.toContain(id)
    m.go({ type: 'player.remove', id }); expect(m.s.game).toEqual(antes)
  })
  it('nas Palavras, quem sai leva as suas palavras, e a vez passa a um grupo com gente', () => {
    const m = mesa(4); m.go({ type: 'start', id: 'palavras' })
    const g = () => m.s.game as WordsGame, escreve = (id: string) => m.go({ type: 'words.submit', playerId: id, words: Array.from({ length: g().porPessoa }, (_, i) => `${id}-${i}`) })
    escreve(m.ids[0]); m.go({ type: 'player.remove', id: m.ids[0] }); expect(g().words).toEqual({})
    m.go({ type: 'player.add', name: 'Novo' }); m.s.players.forEach(p => escreve(p.id))
    for (let i = 0; i < 4 && g().phase !== 'pronto'; i++) m.go({ type: 'next' })
    expect(g().phase).toBe('pronto'); expect(g().groups.length).toBe(2)
    m.go({ type: 'player.remove', id: g().groups[g().at].ids[0] }); expect(g().groups[g().at].ids.length).toBeGreaterThan(1)
  })
  it('se quem tem a bomba sair, a bomba passa a outra pessoa', () => {
    const m = mesa(4); m.go({ type: 'start', id: 'bomba' })
    m.s = { ...m.s, game: { ...(m.s.game as BombaGame), phase: 'jogo', bombas: [{ com: m.ids[0], de: null, v: 1 }], resta: 20 } }
    m.go({ type: 'player.remove', id: m.ids[0] })
    const b = (m.s.game as BombaGame).bombas; expect(b).toHaveLength(1); expect((m.s.game as BombaGame).vivos).toContain(b[0].com)
  })
})
