import { describe, expect, it } from 'vitest'
import { initial, numImpostores, performer, PISTA, pontosDe, recuperar, reduce, ritmo, tamanhos, TODOS } from './reducer'
import { freezeTimer, privateView, publicView, thawTimer, type PubCard } from './views'
import { impostorCartas, quizCartas } from './decks'
import type { Action, State, WordsGame, ImpostorGame, RaceGame, CardGame, QuizGame } from './types'

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function mesa(n: number, seed = 1) {
  const rand = rng(seed)
  let now = 1000
  let s: State = initial()
  const go = (a: Action) => (s = reduce(s, a, { now, rand, ligados: s.players.map(p => p.id) }))
  for (let i = 0; i < n; i++) go({ type: 'player.add', name: `Pessoa ${i}` })
  return { get s() { return s }, go, espera: (ms: number) => { now += ms }, get now() { return now } }
}

describe('grupo', () => {
  it('recusa nomes repetidos', () => {
    const m = mesa(13)
    expect(m.s.players).toHaveLength(13)
    m.go({ type: 'player.add', name: ' pessoa  0 ' })
    expect(m.s.players).toHaveLength(13)
    expect(m.s.aviso).toContain('Já há')
    expect(new Set(m.s.players.map(p => p.id)).size).toBe(13)
    expect(new Set(m.s.players.map(p => p.avatar)).size).toBe(13)
  })
})

describe('cartas', () => {
  it('não repete até acabar o baralho', () => {
    const m = mesa(4)
    m.go({ type: 'start', id: 'istoOuAquilo' })
    const vistas = [(m.s.game as CardGame).index]
    for (let i = 1; i < 52; i++) { m.go({ type: 'next' }); vistas.push((m.s.game as CardGame).index) }
    expect(new Set(vistas).size).toBe(52)
    m.go({ type: 'next' })
    expect(m.s.game).toBeTruthy()
  })
  it('os votos só se veem depois de revelar', () => {
    const m = mesa(5)
    const [a, b, c] = m.s.players.map(p => p.id)
    m.go({ type: 'start', id: 'maisProvavel' })
    m.go({ type: 'card.vote', playerId: a, to: b })
    m.go({ type: 'card.vote', playerId: c, to: 'ninguem' })
    m.go({ type: 'card.vote', playerId: 'intruso', to: b })
    const g = () => publicView(m.s).game as PubCard
    expect(g()).toMatchObject({ votes: {}, voted: [a], revealed: false })
    expect(privateView(m.s, a).vote).toBe(b)
    expect(privateView(m.s, b).vote).toBeNull()
    m.go({ type: 'next' })
    expect(g()).toMatchObject({ votes: { [a]: b }, revealed: true })
    m.go({ type: 'card.vote', playerId: c, to: a })
    expect(g().voted).toEqual([a])
    m.go({ type: 'defend' }); m.espera(30000); m.go({ type: 'timeout' })
    expect(m.s.timer).toBeNull()
    m.go({ type: 'next' })
    expect(g()).toMatchObject({ voted: [], revealed: false })
  })
  it('isto ou aquilo só aceita os dois lados', () => {
    const m = mesa(3)
    const [a, b] = m.s.players.map(p => p.id)
    m.go({ type: 'start', id: 'istoOuAquilo' })
    m.go({ type: 'card.vote', playerId: a, to: '1' }); m.go({ type: 'card.vote', playerId: b, to: '2' })
    m.go({ type: 'player.remove', id: b }); m.go({ type: 'reveal' })
    expect((m.s.game as CardGame).votes).toEqual({ [a]: '1' })
  })
})

describe('quiz', () => {
  it('pontos por rapidez e penalização', () => {
    expect(pontosDe(0, true, 20000)).toBe(100)
    expect(pontosDe(2, true, 0)).toBe(150)
    expect(pontosDe(1, true, 10000)).toBe(150)
    expect(pontosDe(2, false, 20000)).toBe(-150)
  })
  it('dez perguntas diferentes, da mais fácil à mais difícil', () => {
    const m = mesa(3)
    const [a, b, c] = m.s.players.map(p => p.id)
    m.go({ type: 'start', id: 'quiz' })
    const g = () => m.s.game as QuizGame
    expect(new Set(g().ordem).size).toBe(10)
    expect(g().ordem.map(i => quizCartas[i].d)).toEqual([0, 0, 0, 1, 1, 1, 1, 2, 2, 2])
    const primeiras = g().ordem
    m.go({ type: 'next' })
    for (let n = 0; n < 10; n++) {
      m.go({ type: 'quiz.answer', playerId: a, o: 0 })
      expect(g().answers).toEqual({})
      m.espera(4000); m.go({ type: 'timeout' })
      expect(g().phase).toBe('pergunta')
      const certa = quizCartas[g().ordem[n]].c
      m.go({ type: 'quiz.answer', playerId: a, o: certa })
      m.go({ type: 'quiz.answer', playerId: a, o: (certa + 1) % 4 })
      m.go({ type: 'quiz.answer', playerId: b, o: (certa + 1) % 4 })
      expect(publicView(m.s).game).toMatchObject({ answers: {}, answered: [a, b] })
      m.espera(20000); m.go({ type: 'timeout' })
      expect(g().phase).toBe('resposta')
      m.go({ type: 'next' })
    }
    expect(g().phase).toBe('fim')
    expect(g().pontos).toEqual({ [a]: 300 + 800 + 900, [b]: -1000 })
    expect(g().pontos[c]).toBeUndefined()
    m.go({ type: 'next' })
    expect(g().ordem.some(i => primeiras.includes(i))).toBe(false)
  })
})

describe('corrida de cavalos', () => {
  it('acaba sempre com um vencedor', () => {
    for (let seed = 0; seed < 300; seed++) {
      const m = mesa(3, seed)
      m.go({ type: 'start', id: 'cavalos' })
      m.go({ type: 'bet', playerId: m.s.players[0].id, bet: { suit: 2, sips: 99 } })
      expect((m.s.game as RaceGame).bets[m.s.players[0].id].sips).toBe(5)
      m.go({ type: 'next' })
      const passo = ritmo(m.s.game as RaceGame)
      expect(passo).toBeGreaterThanOrEqual(700)
      let n = 0
      while ((m.s.game as RaceGame).phase === 'corrida') { m.go({ type: 'race.step' }); if (++n < 5) expect(Math.abs(ritmo(m.s.game as RaceGame) - passo)).toBe(0) }
      if (passo > 700 && passo < 1700) expect(Math.abs(n * passo - 49000)).toBeLessThan(100)
      for (let i = 0; i < 90; i++) m.go({ type: 'race.step' })
      const g = m.s.game as RaceGame
      expect(g.phase).toBe('fim')
      expect(g.pos[g.winner!]).toBe(PISTA)
      expect(g.pos.filter(p => p >= PISTA)).toHaveLength(1)
    }
  })
})

describe('jogo das palavras', () => {
  it('tamanhos dos grupos', () => {
    expect(tamanhos(13, 3)).toEqual([3, 3, 3, 2, 2])
    expect(tamanhos(13, 2)).toEqual([3, 2, 2, 2, 2, 2])
    expect(tamanhos(15, 4)).toEqual([4, 4, 4, 3])
    expect(tamanhos(5, 4)).toEqual([3, 2])
    for (let n = 4; n <= 20; n++) for (const t of [2, 3, 4]) {
      const g = tamanhos(n, t)
      expect(g.reduce((a, b) => a + b)).toBe(n)
      expect(Math.min(...g)).toBeGreaterThanOrEqual(2)
      expect(Math.max(...g)).toBeLessThanOrEqual(t === 2 && n % 2 ? 3 : t)
      expect(Math.max(...g) - Math.min(...g)).toBeLessThanOrEqual(1)
    }
  })
  it.each([[15, 5, 3], [13, 2, 2], [12, 10, 4], [4, 3, 4]])('%i pessoas, %i palavras, grupos de %i: 3 rondas completas', (n, porPessoa, tamanho) => {
    const m = mesa(n)
    m.go({ type: 'start', id: 'palavras' })
    m.go({ type: 'words.config', porPessoa, tamanho })
    m.go({ type: 'next' })
    expect(m.s.aviso).toContain('Faltam')
    m.s.players.forEach((p, i) => m.go({ type: 'words.submit', playerId: p.id, words: Array.from({ length: porPessoa + 2 }, (_, j) => `w${i}-${j}`) }))
    m.go({ type: 'next' })
    const g = () => m.s.game as WordsGame
    expect(g().phase).toBe('grupos')
    m.go({ type: 'groups.shuffle' })
    expect(g().groups.flatMap(x => x.ids).sort()).toEqual(m.s.players.map(p => p.id).sort())
    m.go({ type: 'next' })
    const total = n * porPessoa
    let turnos = 0
    for (let ronda = 0; ronda < 3; ronda++) {
      expect(g().round).toBe(ronda)
      expect(g().queue).toHaveLength(total)
      const ditas: string[] = []
      while (g().phase !== 'fimRonda' && g().phase !== 'fim') {
        const k = g().groups.length
        expect(g().at).toBe(turnos % k)
        const gr = g().groups[g().at]
        expect(performer(m.s, g())!.id).toBe(gr.ids[Math.floor(turnos / k) % gr.ids.length])
        m.go({ type: 'next' }); turnos++
        for (let i = 0; i < 4 && g().phase === 'turno'; i++) { ditas.push(g().queue[0]); m.go({ type: 'word.got' }); }
        if (g().phase === 'turno') {
          // sem passar: a palavra por acertar fica até acabar o minuto e é a primeira do grupo seguinte
          const presa = g().queue[0]
          m.espera(59000); m.go({ type: 'timeout' })
          expect(g()).toMatchObject({ phase: 'turno' }); expect(g().queue[0]).toBe(presa)
          m.espera(1000); m.go({ type: 'timeout' })
          expect(g().phase).toBe('fimTurno'); expect(g().queue[0]).toBe(presa)
        }
        if (g().phase === 'fimTurno') m.go({ type: 'next' })
      }
      expect(new Set(ditas).size).toBe(total)
      expect(ditas).toHaveLength(total)
      expect(g().groups.reduce((a, x) => a + x.round, 0)).toBe(total)
      for (const x of g().groups) if (!x.vezes) expect(x.round).toBe(0)
      expect(g().groups.some(x => x.vezes)).toBe(true)
      if (ronda < 2) m.go({ type: 'next' })
    }
    expect(g().phase).toBe('fim')
    expect(g().groups.reduce((a, x) => a + x.total, 0)).toBe(3 * total)
    m.go({ type: 'next' })
    expect(g()).toMatchObject({ phase: 'escrever', porPessoa, tamanho, words: {} })
  })
  it('entradas e saídas a meio não param o jogo', () => {
    const m = mesa(6)
    const g = () => m.s.game as WordsGame
    m.go({ type: 'start', id: 'palavras' }); m.go({ type: 'words.config', porPessoa: 3, tamanho: 2 })
    m.s.players.forEach((p, i) => m.go({ type: 'words.submit', playerId: p.id, words: [`a${i}`, `b${i}`, `c${i}`] }))
    m.go({ type: 'next' }); m.go({ type: 'next' }); m.go({ type: 'next' })
    for (const id of g().groups[0].ids) m.go({ type: 'player.remove', id })
    expect(g().phase).toBe('fimTurno')
    m.go({ type: 'player.add', name: 'Nova' })
    expect(g().groups[0].ids).toHaveLength(1)
    m.go({ type: 'next' })
    expect(g().at).toBe(1)
    expect(performer(m.s, g())).toBeTruthy()
  })
  it('dois toques seguidos não dão por certa a palavra seguinte', () => {
    const m = mesa(4), g = () => m.s.game as WordsGame
    m.go({ type: 'start', id: 'palavras' })
    m.s.players.forEach((p, i) => m.go({ type: 'words.submit', playerId: p.id, words: [`a${i}`, `b${i}`] }))
    m.go({ type: 'next' }); m.go({ type: 'next' }); m.go({ type: 'next' })
    const segunda = g().queue[1]
    m.go({ type: 'word.got', n: 8 }); m.go({ type: 'word.got', n: 8 })
    expect(g().got).toHaveLength(1); expect(g().queue[0]).toBe(segunda)
    m.go({ type: 'word.got', n: 7 })
    expect(g().got).toHaveLength(2)
  })
  it('com gente a sair e a voltar, as rondas têm sempre todas as palavras e só joga quem tem com quem', () => {
    for (let seed = 0; seed < 400; seed++) {
      const m = mesa(5 + (seed % 11), seed), r = rng(seed + 9999), g = () => m.s.game as WordsGame
      const cá = (i: number) => g().groups[i].ids.filter(id => !m.s.fora.includes(id)).length
      m.go({ type: 'start', id: 'palavras' }); m.go({ type: 'words.config', porPessoa: 2, tamanho: 2 + (seed % 3) })
      m.s.players.forEach((p, i) => m.go({ type: 'words.submit', playerId: p.id, words: [`a${i}`, `b${i}`] }))
      m.go({ type: 'next' }); m.go({ type: 'next' })
      const total = m.s.players.length * 2
      let ditas: string[] = [], presa: string | null = null, rondas = 0
      for (let k = 0; k < 2000 && g().phase !== 'fim'; k++) {
        if (r() < 0.1) m.go({ type: 'player.fora', playerId: m.s.players[Math.floor(r() * m.s.players.length)].id, fora: true })
        if (r() < 0.1 && m.s.fora.length) m.go({ type: 'player.fora', playerId: m.s.fora[0], fora: false })
        if (g().phase === 'turno') {
          if (r() < 0.6) { ditas.push(g().queue[0]); m.go({ type: 'word.got', n: g().queue.length }) }
          else { presa = g().queue[0]; m.espera(61000); m.go({ type: 'timeout' }); expect(g().phase).toBe('fimTurno') }
        } else {
          if (g().phase === 'pronto') {
            if (g().groups.some((_, i) => cá(i) > 1)) { expect(cá(g().at)).toBeGreaterThan(1); expect(m.s.fora).not.toContain(performer(m.s, g())!.id) }
            if (presa) expect(g().queue[0]).toBe(presa)
            presa = null
          }
          if (g().phase === 'fimRonda') { expect(new Set(ditas).size).toBe(total); expect(ditas).toHaveLength(total); ditas = []; rondas++ }
          m.go({ type: 'next' })
        }
      }
      expect(g()).toMatchObject({ phase: 'fim', round: 2 }); expect(rondas).toBe(2)
      expect(new Set(ditas).size).toBe(total); expect(ditas).toHaveLength(total)
    }
  })
  it('mudar o número de palavras reabre a escrita', () => {
    const m = mesa(4)
    m.go({ type: 'start', id: 'palavras' })
    const id = m.s.players[0].id
    const prontos = () => (publicView(m.s).game as { submitted: string[] }).submitted
    m.go({ type: 'words.submit', playerId: id, words: ['a', 'b', 'c'] })
    expect(prontos()).toEqual([id])
    m.go({ type: 'words.config', porPessoa: 4, tamanho: 2 })
    expect(prontos()).toEqual([])
    m.go({ type: 'words.config', porPessoa: 2, tamanho: 9 })
    expect(prontos()).toEqual([id])
    expect((m.s.game as WordsGame).tamanho).toBe(4)
  })
  it('um jogo guardado pela versão anterior não rebenta', () => {
    const s = recuperar({ ...initial(), screen: 'game', game: { kind: 'palavras', team: 0 } as unknown as WordsGame })
    expect(s).toMatchObject({ screen: 'menu', game: null })
  })
  it('só quem joga recebe a palavra', () => {
    const m = mesa(4)
    m.go({ type: 'start', id: 'palavras' })
    m.s.players.forEach((p, i) => m.go({ type: 'words.submit', playerId: p.id, words: [`segredo${i}`, `oculto${i}`] }))
    m.go({ type: 'next' }); m.go({ type: 'next' }); m.go({ type: 'next' })
    const g = m.s.game as WordsGame
    const quem = performer(m.s, g)!.id
    expect(privateView(m.s, quem).current).toBe(g.queue[0])
    for (const p of m.s.players) if (p.id !== quem) expect(privateView(m.s, p.id).current).toBeNull()
    expect(JSON.stringify(publicView(m.s))).not.toMatch(/segredo|oculto/)
  })
})

describe('impostor', () => {
  it('número de impostores', () => {
    expect([4, 8, 9, 13].map(numImpostores)).toEqual([1, 1, 2, 2])
  })
  it('a palavra não chega aos impostores nem à vista pública antes do fim', () => {
    const m = mesa(13)
    m.go({ type: 'start', id: 'impostor' })
    const g = () => m.s.game as ImpostorGame
    const { palavra } = impostorCartas[g().index]
    expect(g().impostors).toHaveLength(2)
    for (const p of m.s.players) {
      const txt = JSON.stringify(privateView(m.s, p.id))
      expect(txt.includes(palavra)).toBe(!g().impostors.includes(p.id))
    }
    const secreto = () => { const t = publicView(m.s).game as { reveal: unknown }; return t.reveal === null && !('impostors' in t) && !('index' in t) }
    expect(secreto()).toBe(true)
    for (let i = 0; i < 16; i++) { if (g().phase !== 'revelado') expect(secreto()).toBe(true); if (g().phase !== 'revelado') m.go({ type: 'next' }) }
    expect(g().phase).toBe('revelado')
    expect(secreto()).toBe(false)
  })
  it('se um impostor sai, a ronda recomeça com impostores', () => {
    const m = mesa(9)
    m.go({ type: 'start', id: 'impostor' })
    m.go({ type: 'player.remove', id: (m.s.game as ImpostorGame).impostors[0] })
    const g = m.s.game as ImpostorGame
    expect(g.impostors).toHaveLength(1)
    expect(m.s.players.some(p => p.id === g.impostors[0])).toBe(true)
  })
})

it('todos os jogos arrancam e o tempo sobrevive a relógios diferentes', () => {
  for (const id of TODOS) {
    const m = mesa(13)
    m.go({ type: 'start', id })
    expect(m.s.screen).toBe('game')
  }
  const m = mesa(4)
  m.go({ type: 'start', id: 'quiz' }); m.go({ type: 'next' }); m.go({ type: 'next' }); m.espera(4000)
  const noTelemovel = thawTimer(freezeTimer(publicView(m.s), m.now), 9_000_000)
  expect(noTelemovel.timer!.endsAt).toBe(9_000_000 + 16000)
})
