import perguntas from '../data/conhecer.json'
import type { ConhecerGame, Ficha, State, Timer } from './types'
import type { Ctx } from './reducer'

/** Sem q, a pergunta é geral; 1 é de sexo; 2 é de ex, traições e copos. O texto fala com a pessoa: serve no telemóvel dela e, com o nome antes, na TV. */
export const conhecerCartas = perguntas as { q?: 1 | 2; p: string; o: string[] }[]
export const POR_FICHA = 8
/** Quantas perguntas de cada tipo (gerais, ex e copos, sexo). Sai uma mistura à sorte a cada pessoa. */
export const MISTURAS = [[4, 1, 3], [3, 1, 4], [3, 2, 3]] as const
/** Com menos respostas do que isto, a pessoa não tem ronda. */
export const MIN_FICHA = 3
export const MAX_RESPOSTA = 40
export const LER_MS = 3000
export const ADIVINHAR_MS = 15000
export const VER_MS = 6000
/** Ler e tocar leva tempo e a rede também: até aqui, todos têm a rapidez toda. */
export const FOLGA_MS = 2000
export const CERTA = 100
export const RAPIDEZ = 50
export const ERRADA = -50

const timer = (ms: number, now: number): Timer => ({ total: ms, endsAt: now + ms, left: ms })
const baralhar = <T,>(xs: readonly T[], rand: () => number) => xs.map(x => ({ x, r: rand() })).sort((a, b) => a.r - b.r).map(y => y.x)
const igual = (a: string, b: string) => a.toLocaleLowerCase('pt') === b.toLocaleLowerCase('pt')

/**
 * Certa vale 100, mais até 50 pela rapidez; errada tira 50; calado fica em 0.
 * Clicar ao calhas em 4 opções, mesmo a toda a velocidade, dá 0 em média: 1 em 4 × 150 = 3 em 4 × 50.
 * Saber vale sempre mais do que correr: a rapidez nunca chega a metade de uma resposta certa a mais.
 */
export function pontosConhecer(certa: boolean, left: number): number {
  if (!certa) return ERRADA
  return CERTA + Math.round(RAPIDEZ * Math.min(1, Math.max(0, left / (ADIVINHAR_MS - FOLGA_MS))))
}

/** Ninguém responde sobre si próprio: nessas perguntas conta a média que a pessoa faz nas outras. */
export function pontosJustos(g: Pick<ConhecerGame, 'pontos' | 'feitas'>, id: string): number {
  const total = Object.values(g.feitas).reduce((a, b) => a + b, 0)
  const jogou = total - (g.feitas[id] ?? 0)
  return jogou ? Math.round(((g.pontos[id] ?? 0) * total) / jogou) : 0
}

/** Perguntas de um tipo: primeiro as que ninguém tem neste jogo, e dessas as que ainda não saíram esta noite. */
function escolher(fichas: Record<string, Ficha[]>, tipo: number, n: number, fora: number[], usadas: number[], rand: () => number): number[] {
  const usos = Object.values(fichas).flat().map(f => f.q)
  const conta = (xs: number[], i: number) => xs.filter(q => q === i).length
  return conhecerCartas.map((c, i) => ({ i, c, n: conta(usos, i) * 1000 + conta(usadas, i) + (fora.includes(i) ? 1e6 : 0), r: rand() }))
    .filter(x => (x.c.q ?? 0) === tipo).sort((a, b) => a.n - b.n || a.r - b.r).slice(0, n).map(x => x.i)
}
const anotar = (s: State, qs: number[]): State => ({ ...s, used: { ...s.used, conhecer: [...(s.used.conhecer ?? []), ...qs] } })
export function darFicha(s: State, g: ConhecerGame, id: string, rand: () => number): State {
  const [geral, ex, sexo] = MISTURAS[Math.floor(rand() * MISTURAS.length)]
  const qs = ([[0, geral], [2, ex], [1, sexo]] as const).flatMap(([tipo, n]) => escolher(g.fichas, tipo, n, [], s.used.conhecer ?? [], rand))
  return { ...anotar(s, qs), game: { ...g, fichas: { ...g.fichas, [id]: baralhar(qs, rand).map(q => ({ q, r: null })) } } }
}
export function novoConhecer(s: State, { rand }: Ctx): State {
  const g: ConhecerGame = {
    kind: 'conhecer', phase: 'escrever', fichas: {}, ordem: [], at: 0, n: 0, opcoes: [], certa: 0,
    answers: {}, ganhos: {}, ronda: {}, acertos: {}, pontos: {}, feitas: {},
  }
  let n: State = { ...s, screen: 'game', timer: null, game: g }
  // à sorte, para não serem sempre os mesmos a ficar com as perguntas repetidas
  for (const p of baralhar(s.players, rand)) n = darFicha(n, n.game as ConhecerGame, p.id, rand)
  return n
}

const respondidas = (g: ConhecerGame, id: string) => (g.fichas[id] ?? []).filter(f => f.r !== null)
export const fichaCheia = (g: ConhecerGame, id: string) => respondidas(g, id).length === POR_FICHA
export const atual = (g: ConhecerGame) => respondidas(g, g.ordem[g.at])[g.n]
export const quantas = (g: ConhecerGame) => respondidas(g, g.ordem[g.at]).length

export function responderFicha(s: State, g: ConhecerGame, a: { playerId: string; i: number; r: string }): State {
  const f = g.fichas[a.playerId]?.[a.i]
  let r = a.r.replace(/\s+/g, ' ').trim().slice(0, MAX_RESPOSTA)
  if (g.phase !== 'escrever' || !f || !r) return s
  // escrever uma opção que já existe é o mesmo que escolhê-la
  r = conhecerCartas[f.q].o.find(o => igual(o, r)) ?? r
  return { ...s, game: { ...g, fichas: { ...g.fichas, [a.playerId]: g.fichas[a.playerId].map((x, i) => (i === a.i ? { ...x, r } : x)) } } }
}
export function trocarPergunta(s: State, g: ConhecerGame, a: { playerId: string; i: number }, rand: () => number): State {
  const minha = g.fichas[a.playerId]
  const f = minha?.[a.i]
  if (g.phase !== 'escrever' || !f) return s
  const [q] = escolher(g.fichas, conhecerCartas[f.q].q ?? 0, 1, minha.map(x => x.q), s.used.conhecer ?? [], rand)
  return { ...anotar(s, [q]), game: { ...g, fichas: { ...g.fichas, [a.playerId]: minha.map((x, i) => (i === a.i ? { q, r: null } : x)) } } }
}

function pergunta(s: State, g: ConhecerGame, n: number, { now, rand }: Ctx): State {
  const { q, r } = respondidas(g, g.ordem[g.at])[n]
  const erradas = baralhar(conhecerCartas[q].o.filter(o => !igual(o, r!)), rand).slice(0, 3)
  const opcoes = baralhar([r!, ...erradas], rand)
  return { ...s, timer: timer(LER_MS, now), game: { ...g, phase: 'ler', n, opcoes, certa: opcoes.indexOf(r!), answers: {}, ganhos: {} } }
}
export function fecharConhecer(s: State, g: ConhecerGame, now: number): State {
  const alvo = g.ordem[g.at]
  const ganhos: Record<string, number> = {}
  const [ronda, acertos, pontos] = [{ ...g.ronda }, { ...g.acertos }, { ...g.pontos }]
  for (const [id, { o, left }] of Object.entries(g.answers)) {
    ganhos[id] = pontosConhecer(o === g.certa, left)
    ronda[id] = (ronda[id] ?? 0) + ganhos[id]
    pontos[id] = (pontos[id] ?? 0) + ganhos[id]
    if (o === g.certa) acertos[id] = (acertos[id] ?? 0) + 1
  }
  return { ...s, timer: timer(VER_MS, now), game: { ...g, phase: 'resposta', ganhos, ronda, acertos, pontos, feitas: { ...g.feitas, [alvo]: (g.feitas[alvo] ?? 0) + 1 } } }
}
/** Quem melhor conhece a pessoa desta ronda. */
export function melhores(ronda: Record<string, number>): string[] {
  const max = Math.max(0, ...Object.values(ronda))
  return max ? Object.keys(ronda).filter(id => ronda[id] === max) : []
}

export function passoConhecer(s: State, g: ConhecerGame, ctx: Ctx): State {
  switch (g.phase) {
    case 'escrever': {
      const ordem = baralhar(s.players.map(p => p.id).filter(id => respondidas(g, id).length >= MIN_FICHA), ctx.rand)
      if (!ordem.length) return { ...s, aviso: `Ainda ninguém respondeu. São precisas pelo menos ${MIN_FICHA} respostas de uma pessoa.` }
      return { ...s, game: { ...g, phase: 'pessoa', ordem, at: 0 } }
    }
    case 'pessoa': return pergunta(s, { ...g, ronda: {}, acertos: {} }, 0, ctx)
    case 'ler': return { ...s, timer: timer(ADIVINHAR_MS, ctx.now), game: { ...g, phase: 'pergunta' } }
    case 'pergunta': return fecharConhecer(s, g, ctx.now)
    case 'resposta': return g.n + 1 < quantas(g) ? pergunta(s, g, g.n + 1, ctx) : { ...s, timer: null, game: { ...g, phase: 'ronda' } }
    case 'ronda': return { ...s, game: g.at + 1 < g.ordem.length ? { ...g, phase: 'pessoa', at: g.at + 1 } : { ...g, phase: 'fim' } }
    case 'fim': return novoConhecer(s, ctx)
  }
}
export function adivinhar(s: State, g: ConhecerGame, a: { playerId: string; o: number }, left: number, ctx: Ctx): State {
  const alvo = g.ordem[g.at]
  if (g.phase !== 'pergunta' || a.playerId === alvo || g.answers[a.playerId] || !g.opcoes[a.o]) return s
  const game = { ...g, answers: { ...g.answers, [a.playerId]: { o: a.o, left } } }
  // com todos os telemóveis ligados respondidos, não se espera pelo relógio
  const esperados = (ctx.online ?? []).filter(id => id !== alvo)
  return esperados.length && esperados.every(id => game.answers[id]) ? fecharConhecer(s, game, ctx.now) : { ...s, game }
}
/** Sair do grupo a meio: se era a vez dessa pessoa, passa-se à seguinte. */
export function sairConhecer(s: State, g: ConhecerGame, id: string): State {
  const sem = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([x]) => x !== id))
  const i = g.ordem.indexOf(id)
  const base = { ...g, fichas: sem(g.fichas), answers: sem(g.answers), ganhos: sem(g.ganhos), ronda: sem(g.ronda), acertos: sem(g.acertos), pontos: sem(g.pontos), ordem: g.ordem.filter(x => x !== id) }
  if (g.phase === 'escrever' || g.phase === 'fim' || i < 0 || i > g.at) return { ...s, game: base }
  if (i < g.at) return { ...s, game: { ...base, at: g.at - 1 } }
  return { ...s, timer: null, game: g.at < base.ordem.length ? { ...base, phase: 'pessoa' } : { ...base, at: 0, phase: 'fim' } }
}
