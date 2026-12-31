import { describe, expect, it } from 'vitest'
import { fazerCopia, lerCopia } from './copia'
import { podioDe } from './podio'
import { initial, performer, recuperar, reduce, type Ctx } from './reducer'
import { campeao, JOGOS_TORNEIO } from './torneio'
import type { Action, State } from './types'
import { publicView } from './views'
import { ambienteDe, climaDe } from '../lib/clima'

function mesa(n = 6, semente = 5) {
  let x = semente
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
  let s: State = initial(), now = 1000
  const aqui = () => s.players.map(p => p.id).filter(id => !s.fora.includes(id))
  const ctx = (): Ctx => ({ now, rand, online: aqui(), ligados: aqui(), telemoveis: aqui().length, falta: 9e6 })
  const go = (a: Action) => (s = reduce(s, a, ctx()))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `P${i}` })
  go({ type: 'set', key: 'duelos', value: false }); go({ type: 'go', screen: 'menu' })
  return { get s() { return s }, set s(v) { s = v }, go, rand, ids: s.players.map(p => p.id), passa: (ms: number) => { now += ms }, ctx, get now() { return now } }
}
/** Joga ao acaso até o jogo que está na TV acabar. */
function jogar(m: ReturnType<typeof mesa>) {
  const v: Record<string, number> = {}
  for (let i = 0; i < 4000; i++) {
    const g = m.s.game!
    if (m.s.duelo || m.s.desafio || m.s.cena) { m.go({ type: 'next' }); m.passa(30_000); m.go({ type: 'timeout' }); continue }
    if (('phase' in g && g.phase === 'fim') || (g.kind === 'impostor' && g.phase === 'revelado')) return
    if (g.kind === 'cavalos' && g.phase === 'apostas') { for (const id of m.ids) m.go({ type: 'bet', playerId: id, bet: { suit: Math.floor(m.rand() * 4) as 0, sips: 1 } }); m.go({ type: 'next' }) }
    else if (g.kind === 'cavalos') m.go({ type: 'race.step' })
    else if ((g.kind === 'corda' || g.kind === 'luz') && g.phase === 'jogo') { for (const id of m.ids) v[id] = (v[id] ?? 0) + Math.floor(m.rand() * 6); m.go({ type: 'grupo.passo', v }); m.passa(700); m.go({ type: 'timeout' }) }
    else if ((g.kind === 'bomba' || g.kind === 'cadeiras') && g.phase === 'jogo') { m.go({ type: 'grupo.passo', v: {} }); m.passa(700) }
    else if (g.kind === 'laser' && g.phase === 'jogo') { const k = g.passagens.filter(p => p <= 62_000 - (m.s.timer!.endsAt! - m.now)).length; for (const id of g.vivos) { v[id] = k; if (k && m.rand() < 0.08) m.go({ type: 'laser.toque', playerId: id, i: k - 1 }) } m.passa(700); m.go({ type: 'grupo.passo', v }); if (m.s.timer && m.s.timer.endsAt! <= m.now) m.go({ type: 'timeout' }) }
    else if (g.kind === 'cadeiras' && g.phase === 'sentar') { for (const id of g.vivos) m.go({ type: 'cadeira.sentar', playerId: id, ms: Math.floor(m.rand() * 900) }); m.go({ type: 'reveal' }) }
    else if (g.kind === 'chao' && g.phase === 'escolher') { for (const id of g.vivos) m.go({ type: 'chao.escolher', playerId: id, v: Math.floor(m.rand() * 9) }); m.passa(9000); m.go({ type: 'timeout' }) }
    else if (g.kind === 'quiz' && g.phase === 'pergunta') { for (const id of m.ids) m.go({ type: 'quiz.answer', playerId: id, o: Math.floor(m.rand() * 4) }); m.go({ type: 'reveal' }) }
    else if (g.kind === 'impostor' && g.phase === 'apontar') { for (const id of m.ids) m.go({ type: 'imp.vote', playerId: id, to: m.ids[Math.floor(m.rand() * m.ids.length)] }); m.go({ type: 'reveal' }) }
    else if (m.s.timer) { m.passa(100_000); m.go({ type: 'timeout' }) }
    else m.go({ type: 'next' })
  }
  throw new Error('o jogo não acabou: ' + JSON.stringify(m.s.game).slice(0, 300))
}

describe('torneio', () => {
  it('joga-se até alguém se isolar com as vitórias pedidas', () => {
    for (const tipo of ['rapidos', 'todos'] as const) for (let k = 1; k <= 12; k++) {
      const m = mesa(15, k * 77 + 1)
      m.go({ type: 'start', id: 'torneio' })
      expect(m.s.game).toMatchObject({ kind: 'torneio', phase: 'preparar' })
      m.go({ type: 'torneio.config', alvo: 3, tipo }); m.go({ type: 'next' })
      let antes = ''
      for (let n = 0; n < 60 && m.s.game?.kind === 'torneio' && m.s.game.phase === 'placar'; n++) {
        const { proximo } = m.s.torneio!
        expect(JOGOS_TORNEIO[tipo]).toContain(proximo); expect(proximo).not.toBe(antes); antes = proximo
        m.go({ type: 'next' }); while (m.s.desafio || m.s.cena) m.go({ type: 'next' })
        expect(m.s.game?.kind).toBe(proximo)
        jogar(m)
        expect(m.s.torneio!.n).toBe(n + 1)
        m.go({ type: 'next' })
      }
      expect(m.s.game).toMatchObject({ kind: 'torneio', phase: 'fim' })
      const c = campeao(m.s.torneio!)!
      expect(m.s.torneio!.vitorias[c]).toBeGreaterThanOrEqual(3)
      expect(m.s.contas[c].torneios).toBe(1)
      // com 15 pessoas e empates pelo meio, não se arrasta
      expect(m.s.torneio!.n).toBeLessThanOrEqual(20)
      m.go({ type: 'next' })
      expect(m.s).toMatchObject({ screen: 'menu', game: null, torneio: null })
    }
  })
  it('no desempate só contam os empatados', () => {
    const m = mesa(5), [a, b, c] = m.ids
    m.go({ type: 'start', id: 'torneio' }); m.go({ type: 'next' })
    m.s = { ...m.s, torneio: { ...m.s.torneio!, vitorias: { [a]: 3, [b]: 3, [c]: 1 }, proximo: 'luz' } }
    m.go({ type: 'next' }); jogar(m)
    const { ganhou } = m.s.torneio!.ultimo!
    expect(ganhou.every(id => id === a || id === b)).toBe(true)
    expect(m.s.torneio!.vitorias[c]).toBe(1)
  })
  it('um jogo aberto pelo menu não conta, e o torneio retoma-se', () => {
    const m = mesa()
    m.go({ type: 'start', id: 'torneio' }); m.go({ type: 'next' }); m.go({ type: 'next' })
    expect(m.s.torneio!.aDecorrer).toBe(true)
    m.go({ type: 'go', screen: 'menu' })
    m.go({ type: 'start', id: 'cavalos' }); jogar(m)
    expect(m.s.torneio).toMatchObject({ n: 0, aDecorrer: false })
    m.go({ type: 'next' }); expect(m.s.game?.kind).toBe('cavalos')
    m.go({ type: 'start', id: 'torneio' })
    expect(m.s.game).toMatchObject({ kind: 'torneio', phase: 'placar' })
    m.go({ type: 'torneio.sair' }); expect(m.s).toMatchObject({ torneio: null, screen: 'menu' })
  })
  it('precisa de três telemóveis; quem sai do grupo deixa de contar', () => {
    const p = mesa(2); p.go({ type: 'start', id: 'torneio' }); expect(p.s.aviso).toMatch(/3 telemóveis/)
    const t = { alvo: 2, tipo: 'rapidos' as const, feitos: [], proximo: 'luz' as const, n: 1, ultimo: null, aDecorrer: false }
    expect(campeao({ ...t, vitorias: { a: 2, b: 2 } })).toBeNull()
    expect(campeao({ ...t, vitorias: { a: 3, b: 2 } })).toBe('a')
    expect(campeao({ ...t, vitorias: {} })).toBeNull()
  })
  it('pódio com empates', () => {
    const f = (...ns: number[]) => podioDe(ns.map((n, i) => ({ id: String(i), n })))
    expect(f(5, 3, 2, 1)).toEqual([['0'], ['1'], ['2']])
    expect(f(5, 5, 3, 1)).toEqual([['0', '1'], [], ['2']])
    expect(f(5, 3, 3, 1)).toEqual([['0'], ['1', '2']])
    expect(f(0, 0)).toEqual([])
    expect(f(4, 4, 4, 1)).toEqual([['0', '1', '2']])
  })
})

describe('já venho', () => {
  it('quem saiu não é chamado para duelos, rodas nem desafios', () => {
    const m = mesa(4)
    m.go({ type: 'player.fora', playerId: m.ids[0], fora: true })
    for (let i = 0; i < 25; i++) {
      m.go({ type: 'duelo' }); expect(m.s.duelo!.quem).not.toContain(m.ids[0]); m.go({ type: 'duelo.sair' })
      m.go({ type: 'roda' }); expect(m.s.cena).toMatchObject({ kind: 'roda' }); expect(m.s.cena).not.toMatchObject({ quem: m.ids[0] }); m.go({ type: 'cena.sair' })
    }
    m.go({ type: 'desafio.novo', playerId: m.ids[1], texto: 'Dança', quem: [m.ids[0]], preco: '2 goles' })
    expect(m.s.desafio ?? m.s.fila[0]).toBeUndefined()
    m.go({ type: 'player.fora', playerId: m.ids[0], fora: false })
    m.go({ type: 'desafio.novo', playerId: m.ids[1], texto: 'Dança', quem: [m.ids[0]], preco: '2 goles' })
    // os duelos de cima ainda contam para o intervalo do grupo: fica na fila
    expect(m.s.fila).toHaveLength(1)
  })
  it('nas palavras, salta-se a vez e quem volta entra num grupo', () => {
    const m = mesa(7)
    m.go({ type: 'player.fora', playerId: m.ids[6], fora: true })
    m.go({ type: 'start', id: 'palavras' })
    for (const id of m.ids) m.go({ type: 'words.submit', playerId: id, words: ['a' + id, 'b' + id, 'c' + id] })
    m.go({ type: 'next' })
    const grupos = () => (m.s.game?.kind === 'palavras' ? m.s.game.groups : [])
    expect(grupos().flatMap(g => g.ids)).not.toContain(m.ids[6])
    m.go({ type: 'player.fora', playerId: m.ids[6], fora: false })
    expect(grupos().flatMap(g => g.ids)).toContain(m.ids[6])
    m.go({ type: 'next' })
    const quem = () => performer(m.s, m.s.game as Extract<State['game'], { kind: 'palavras' }>)!.id
    const [um, dois] = grupos()[0].ids
    expect(quem()).toBe(um)
    m.go({ type: 'player.fora', playerId: um, fora: true }); expect(quem()).toBe(dois)
    m.go({ type: 'next' })
    // a meio do turno, voltar não rouba a vez, e quem explica não pode sair
    m.go({ type: 'player.fora', playerId: um, fora: false }); expect(quem()).toBe(dois)
    m.go({ type: 'player.fora', playerId: dois, fora: true }); expect(m.s.fora).toEqual([])
  })
  it('sair do grupo limpa a marca', () => {
    const m = mesa(4)
    m.go({ type: 'player.fora', playerId: m.ids[0], fora: true }); m.go({ type: 'player.remove', id: m.ids[0] })
    expect(m.s.fora).toEqual([])
  })
})

describe('cópia da sala', () => {
  it('guarda o grupo e os pontos, sem o jogo a meio', () => {
    const m = mesa(5)
    m.go({ type: 'start', id: 'cavalos' }); jogar(m)
    const t = fazerCopia('P8G8', m.s, 'agora'), c = lerCopia(t)!
    expect(c.room).toBe('P8G8')
    expect(c.state).toMatchObject({ screen: 'lobby', game: null, timer: null, pontos: m.s.pontos, contas: m.s.contas })
    expect(c.state.players.map(p => p.name)).toEqual(m.s.players.map(p => p.name))
    expect(t).not.toMatch(/passe|claims|token/)
  })
  it('recusa o que não é cópia e arranja o que vem estragado', () => {
    for (const x of ['', '{}', 'null', '[]', '{"tipo":"nye-party-hub","room":"P8G8","state":{"players":[{"id":3}]}}']) expect(lerCopia(x)).toBeNull()
    const c = lerCopia(JSON.stringify({ tipo: 'nye-party-hub', room: 'P8G8', state: { players: [], pontos: 'x', fila: {}, seco: true } }))!
    expect(c.state).toMatchObject({ pontos: {}, fila: [], seco: true })
  })
})

describe('música', () => {
  const de = (m: ReturnType<typeof mesa>, falta = 9e6) => climaDe(publicView(m.s, m.ids), falta)
  it('toca nas apostas e nos resultados, e cala-se durante a corrida', () => {
    const m = mesa()
    m.go({ type: 'start', id: 'cavalos' }); expect(de(m).toca).toBe(true)
    m.go({ type: 'next' })
    while (m.s.game?.kind === 'cavalos' && m.s.game.phase === 'corrida') { expect(de(m).toca).toBe(false); m.go({ type: 'race.step' }) }
    expect(de(m).toca).toBe(true)
  })
  it('nas cartas fica muito baixinha', () => {
    const m = mesa(), menu = de(m).volume
    for (const id of ['euNunca', 'istoOuAquilo'] as const) { m.go({ type: 'start', id }); expect(de(m).toca).toBe(true); expect(de(m).volume).toBeLessThan(menu / 2) }
  })
  it('cada jogo da sala tem o seu ambiente, e a pausa cala tudo', () => {
    const m = mesa(), amb = () => ambienteDe(publicView(m.s, m.ids))
    m.go({ type: 'start', id: 'ponte' }); expect(amb()).toBe(null)
    m.go({ type: 'next' }); expect(amb()!.vento).toBeGreaterThan(0)
    m.go({ type: 'pause' }); expect(amb()).toBe(null)
    m.go({ type: 'go', screen: 'menu' }); expect(amb()).toBe(null)
  })
  it('os efeitos têm um volume à parte, que não se perde ao recomeçar', () => {
    const m = mesa(); expect(m.s.efeitos).toBe(1)
    m.go({ type: 'efeitos', v: 2 }); expect(m.s.efeitos).toBe(2); expect(m.s.musica).toBe(2)
    m.go({ type: 'zerar' }); expect(m.s.efeitos).toBe(2)
    const { efeitos: _, ...velho } = m.s; expect(recuperar(velho as typeof m.s).efeitos).toBe(1)
  })
  it('toca nos menus e cala-se a jogar, à meia-noite e quando se desliga', () => {
    const m = mesa()
    for (const id of ['corda', 'luz', 'ponte'] as const) { m.go({ type: 'start', id }); expect(de(m).toca).toBe(true); m.go({ type: 'next' }); expect(de(m).toca).toBe(false) }
    m.go({ type: 'go', screen: 'menu' }); expect(de(m).volume).toBeGreaterThan(0)
    expect(de(m, 10_000).toca).toBe(false)
    m.go({ type: 'musica', v: 0 }); expect(de(m).toca).toBe(false)
    m.go({ type: 'musica', v: 2 }); m.go({ type: 'set', key: 'som', value: false }); expect(de(m).toca).toBe(false)
  })
})
