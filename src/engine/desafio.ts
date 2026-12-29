import type { Action, Desafio, State } from './types'
import type { Ctx } from './reducer'

export const MAX_DESAFIO = 90
export const MAX_PRECO = 40
const MAX_FILA = 6
/** Depois de lançar um, cada pessoa espera um pouco antes do seguinte. */
export const DESCANSO_MS = 2 * 60_000
export const MIN_LIMITE = 2
export const MAX_LIMITE = 100
const limpar = (t: string, n: number) => t.trim().replace(/\s+/g, ' ').slice(0, n)

/** A TV já diz “Quais são as hipóteses de … ?”: tira o que a pessoa tenha repetido. */
function limparHip(t: string): string {
  const x = limpar(t, 200).replace(/^quais são as hipóteses\s*/i, '').replace(/^de\s+/i, '').replace(/[\s?.!…]+$/, '')
  return limpar(x.charAt(0).toLocaleLowerCase('pt') + x.slice(1), MAX_DESAFIO)
}

/** Aparece logo, exceto se estragasse o que está a acontecer: aí fica à espera da próxima pausa. */
export function podeInterromper(s: State, ctx: Ctx): boolean {
  const g = s.game
  return !s.timer && !s.duelo && !s.desafio && !s.cena && !ctx.sossego && s.screen !== 'lobby' && g?.kind !== 'premios' && g?.kind !== 'previsoes'
    && !(g?.kind === 'cavalos' && g.phase === 'corrida') && !((g?.kind === 'palavras' || g?.kind === 'conhecer') && g.phase === 'escrever')
}
export function chamar(antes: State, s: State, a: Action, ctx: Ctx): State {
  // acabado um desafio, volta-se ao jogo: o seguinte espera pela próxima carta
  if (!s.fila.length || antes.desafio || antes.duelo || antes.cena || !['desafio.novo', 'next', 'go'].includes(a.type) || !podeInterromper(s, ctx)) return s
  const [desafio, ...fila] = s.fila
  return { ...s, desafio, fila, vote: null }
}

export function novoDesafio(s: State, a: Extract<Action, { type: 'desafio.novo' }>, ctx: Ctx): State {
  const existe = (id: string) => s.players.some(p => p.id === id)
  const quem = [...new Set(a.quem)]
  const texto = a.hip ? limparHip(a.texto) : limpar(a.texto, MAX_DESAFIO)
  const preco = a.hip ? '' : limpar(a.preco, MAX_PRECO)
  if (!s.desafiar || !existe(a.playerId) || !quem.every(existe) || quem.length < 1 || quem.length > 2 || !texto || (!preco && !a.hip)) return s
  if (a.hip && quem.length !== 1) return s
  // a si próprio, só contra outra pessoa
  if (quem.length === 1 && quem[0] === a.playerId) return s
  if (s.fila.length >= MAX_FILA || ctx.now < (s.descanso[a.playerId] ?? 0)) return s
  if (s.desafio?.autor === a.playerId || s.fila.some(d => d.autor === a.playerId)) return s
  const d: Desafio = { id: Math.floor(ctx.rand() * 1e9), autor: a.playerId, texto, quem, preco, fase: a.hip ? 'limite' : 'aberto', votos: {}, ganha: [], paga: [], recusou: false, ...(a.hip ? { hip: { limite: null, nums: {} } } : {}) }
  return { ...s, fila: [...s.fila, d], descanso: { ...s.descanso, [a.playerId]: ctx.now + DESCANSO_MS } }
}

/** v é 0 ou 1: quem ganhou, ou, quando é só uma pessoa, conseguiu ou não. null é empate. */
function acabar(s: State, d: Desafio, v: 0 | 1 | null, recusou = false): State {
  const [x, y] = d.quem
  const [ganha, paga] = d.quem.length === 2
    ? v === null ? [[], [x, y]] : v === 0 ? [[x], [y]] : [[y], [x]]
    // quem desafia também arrisca: se a pessoa conseguir, ou se o grupo se dividir, paga quem desafiou
    : v === 1 ? [[d.autor], [x]] : [[x], [d.autor]]
  return { ...s, desafio: { ...d, fase: 'fim', ganha, paga, recusou } }
}
function contar(s: State, d: Desafio): State {
  const vs = Object.values(d.votos)
  const zero = vs.filter(v => v === 0).length
  return vs.length ? acabar(s, d, zero * 2 === vs.length ? null : zero * 2 > vs.length ? 0 : 1) : s
}

/** Os passos próprios das hipóteses; o resto (cancelar, mudar de ecrã) é igual aos outros desafios. */
function passoHipoteses(s: State, d: Desafio, h: NonNullable<Desafio['hip']>, a: Action): State | null {
  const [alvo] = d.quem
  const inteiro = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
  switch (a.type) {
    case 'desafio.limite':
      if (d.fase !== 'limite' || a.playerId !== alvo || !inteiro(a.n, MIN_LIMITE, MAX_LIMITE)) return s
      return { ...s, desafio: { ...d, fase: 'numeros', hip: { limite: a.n, nums: {} } } }
    case 'desafio.numero': {
      if (d.fase !== 'numeros' || (a.playerId !== alvo && a.playerId !== d.autor) || h.nums[a.playerId] !== undefined || !inteiro(a.n, 1, h.limite!)) return s
      const nums = { ...h.nums, [a.playerId]: a.n }
      return { ...s, desafio: { ...d, fase: Object.keys(nums).length === 2 ? 'contagem' : 'numeros', hip: { ...h, nums } } }
    }
    case 'desafio.recusar': return d.fase === 'limite' && a.playerId === alvo ? { ...s, desafio: { ...d, fase: 'fim', recusou: true } } : s
    // os números só se mostram depois de um instante de suspense, contado pela TV
    case 'reveal': return d.fase === 'contagem' ? { ...s, desafio: { ...d, fase: 'fim', paga: h.nums[alvo] === h.nums[d.autor] ? [alvo] : [] } } : s
    case 'next': return d.fase === 'fim' ? { ...s, desafio: null } : s
    case 'desafio.votar': case 'desafio.voto': case 'desafio.decidir': return s
    default: return passoDesafio(s, { ...d, hip: undefined }, a)
  }
}

export function passoDesafio(s: State, d: Desafio, a: Action): State | null {
  if (d.hip) return passoHipoteses(s, d, d.hip, a)
  switch (a.type) {
    case 'next': return d.fase === 'aberto' ? { ...s, desafio: { ...d, fase: 'voto' } } : d.fase === 'voto' ? contar(s, d) : { ...s, desafio: null }
    case 'reveal': return d.fase === 'voto' ? contar(s, d) : s
    case 'desafio.votar': return d.fase === 'aberto' && a.playerId === d.autor ? { ...s, desafio: { ...d, fase: 'voto' } } : s
    case 'desafio.voto':
      if (d.fase !== 'voto' || d.quem.includes(a.playerId) || !s.players.some(p => p.id === a.playerId)) return s
      return { ...s, desafio: { ...d, votos: { ...d.votos, [a.playerId]: a.v } } }
    case 'desafio.recusar': return d.fase === 'aberto' && d.quem.includes(a.playerId) ? acabar(s, d, d.quem.length === 1 || d.quem[0] === a.playerId ? 1 : 0, true) : s
    case 'desafio.decidir': return d.fase === 'fim' ? s : acabar(s, d, a.v)
    case 'desafio.sair': return { ...s, desafio: null }
    case 'skip': case 'pause': case 'timeout': case 'defend': case 'race.step': case 'duelo': case 'desafio.limite': case 'desafio.numero': return s
    default: return null
  }
}
