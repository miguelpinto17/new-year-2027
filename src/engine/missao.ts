import ideias from '../data/missoes.json'
import { podeInterromper } from './desafio'
import { intervalo } from './duelo'
import type { Ctx } from './reducer'
import type { Action, CenaMissao, Missao, State } from './types'

export const MAX_MISSAO = 90
const MIN = 60_000
export const PRAZO_MS = 20 * MIN
/** Pouco tempo, mas quem mandou paga mais se correr bem. */
export const RELAMPAGO_MS = 5 * MIN
export const REPARAR_S = 15
export const ESCOLHER_MISSAO_S = 25
/** Missões por cumprir que cada pessoa pode ter ao mesmo tempo. */
export const MAX_POR_ALVO = 2
/** Entre duas acusações da mesma pessoa. */
export const ACUSAR_MS = 5 * MIN
/** O agente secreto que a TV escolhe: o primeiro ao fim de 10 minutos de festa, os outros de 25 em 25. */
export const PRIMEIRO_AGENTE_MS = 10 * MIN
export const AGENTE_MS = 25 * MIN
const MIN_AGENTE = 4

/** Quem tem de cumprir: uma pessoa, ou duas se for a dois. */
export const alvosDe = (m: { alvo: string; par?: string }) => (m.par ? [m.alvo, m.par] : [m.alvo])
export const cheio = (s: State, id: string) => s.missoes.filter(m => alvosDe(m).includes(id)).length >= MAX_POR_ALVO
/** Só se sabe que anda por aí; nunca quem é. */
export const haAgente = (s: State) => s.missoes.some(m => m.agente)

export function novaMissao(s: State, a: Extract<Action, { type: 'missao.nova' }>, ctx: Ctx): State {
  const existe = (id: string) => s.players.some(p => p.id === id)
  const texto = a.texto.trim().replace(/\s+/g, ' ').slice(0, MAX_MISSAO)
  const alvos = alvosDe(a)
  if (!s.desafiar || !existe(a.playerId) || texto.length < 3 || new Set(alvos).size !== alvos.length) return s
  if (!alvos.every(id => existe(id) && !s.fora.includes(id) && id !== a.playerId && !cheio(s, id)) || s.missoes.some(m => m.autor === a.playerId)) return s
  const m: Missao = {
    id: Math.floor(ctx.rand() * 1e9), autor: a.playerId, alvo: a.alvo, texto, ate: ctx.now + (a.relampago ? RELAMPAGO_MS : PRAZO_MS), fase: 'ativa',
    ...(a.par ? { par: a.par } : {}), ...(a.relampago ? { relampago: true } : {}),
  }
  return { ...s, missoes: [...s.missoes, m] }
}
/** Só quem a recebeu diz que já fez ou que não faz; só quem mandou a pode retirar. */
export function mexerMissao(s: State, a: Extract<Action, { type: 'missao.feita' | 'missao.recusar' | 'missao.tirar' }>): State {
  const m = s.missoes.find(x => x.id === a.id && x.fase === 'ativa')
  if (!m) return s
  if (a.type === 'missao.tirar') return m.autor === a.playerId ? { ...s, missoes: s.missoes.filter(x => x !== m) } : s
  if (!alvosDe(m).includes(a.playerId)) return s
  // a dois, se uma pessoa recusar, só essa paga
  const nova: Missao = a.type === 'missao.feita' ? { ...m, fase: 'feita' } : { ...m, fase: 'recusada', alvo: a.playerId, par: undefined }
  return { ...s, missoes: s.missoes.map(x => (x === m ? nova : x)) }
}

/** Acusa-se a qualquer momento; a TV trata do assunto na primeira pausa. */
export function acusar(s: State, a: Extract<Action, { type: 'missao.acusar' }>, ctx: Ctx): State {
  const existe = (id: string) => s.players.some(p => p.id === id)
  if (!s.desafiar || !existe(a.playerId) || !existe(a.alvo) || a.alvo === a.playerId || ctx.now < (s.acusou[a.playerId] ?? 0)) return s
  return { ...s, acusacoes: [...s.acusacoes, { por: a.playerId, alvo: a.alvo }], acusou: { ...s.acusou, [a.playerId]: ctx.now + ACUSAR_MS } }
}

/** De vez em quando a TV escolhe alguém às escondidas, começando por quem menos vezes o foi. */
export function sortearAgente(antes: State, s: State, a: Action, ctx: Ctx): State {
  if (!s.desafiar || ctx.sossego || (a.type !== 'next' && a.type !== 'go') || s.cena || s.duelo || s.desafio || !intervalo(antes, s)) return s
  if (!s.proxAgente) return { ...s, proxAgente: ctx.now + PRIMEIRO_AGENTE_MS }
  const vez = (id: string) => s.agentes[id] ?? 0
  const aqui = s.players.map(p => p.id).filter(id => ctx.online?.includes(id))
  const livres = aqui.filter(id => !cheio(s, id))
  if (ctx.now < s.proxAgente || haAgente(s) || aqui.length < MIN_AGENTE || !livres.length) return s
  const menos = Math.min(...livres.map(vez))
  const escolha = livres.filter(id => vez(id) === menos)
  const alvo = escolha[Math.floor(ctx.rand() * escolha.length)]
  let usadas = s.used.missoes ?? []
  if (usadas.length >= ideias.length) usadas = []
  const novas = ideias.map((_, i) => i).filter(i => !usadas.includes(i))
  const i = novas[Math.floor(ctx.rand() * novas.length)]
  const m: Missao = { id: Math.floor(ctx.rand() * 1e9), autor: '', agente: true, alvo, texto: ideias[i], ate: ctx.now + PRAZO_MS, fase: 'ativa' }
  return { ...s, missoes: [...s.missoes, m], used: { ...s.used, missoes: [...usadas, i] }, agentes: { ...s.agentes, [alvo]: vez(alvo) + 1 }, proxAgente: ctx.now + AGENTE_MS }
}

const tempo = (seg: number, ctx: Ctx) => ({ total: seg * 1000, endsAt: ctx.now + seg * 1000, left: seg * 1000 })
/** Nas missões da TV não há autor para julgar: quem diz que reparou escolhe qual foi, entre quatro. */
function provar(s: State, c: CenaMissao, ctx: Ctx): State {
  if (!c.agente) return { ...s, timer: null, cena: { ...c, fase: 'dizer' } }
  const opcoes = [c.texto]
  while (opcoes.length < 4) { const t = ideias[Math.floor(ctx.rand() * ideias.length)]; if (!opcoes.includes(t)) opcoes.splice(Math.floor(ctx.rand() * (opcoes.length + 1)), 0, t) }
  return { ...s, timer: tempo(ESCOLHER_MISSAO_S, ctx), cena: { ...c, fase: 'escolher', opcoes, escolhas: {} } }
}

/** Leva à TV, na primeira pausa, uma acusação ou uma missão cumprida, recusada ou fora de prazo. */
export function chamarMissao(antes: State, s: State, a: Action, ctx: Ctx): State {
  if ((!s.missoes.length && !s.acusacoes.length) || antes.cena || antes.desafio || antes.duelo || !['missao.feita', 'missao.recusar', 'missao.acusar', 'next', 'go'].includes(a.type) || !podeInterromper(s, ctx)) return s
  const [x, ...acusacoes] = s.acusacoes
  if (x) {
    // quem mandou a missão ou a partilha não ganha nada em denunciá-la
    const m = s.missoes.find(y => (y.fase === 'feita' || (y.fase === 'ativa' && y.ate > ctx.now)) && alvosDe(y).includes(x.alvo) && y.autor !== x.por && !alvosDe(y).includes(x.por))
    const base = { kind: 'missao' as const, alvo: x.alvo, acusacao: true, por: x.por, respostas: { [x.por]: 1 as const } }
    const n = { ...s, vote: null, acusacoes, timer: null }
    if (!m) return { ...n, cena: { ...base, id: Math.floor(ctx.rand() * 1e9), autor: '', texto: '', fase: 'fim', fim: 'falsa' } }
    return provar({ ...n, missoes: s.missoes.filter(y => y !== m) }, { ...base, id: m.id, autor: m.autor, texto: m.texto, agente: m.agente, relampago: m.relampago, original: m, fase: 'dizer', fim: null }, ctx)
  }
  const m = s.missoes.find(y => y.fase !== 'ativa') ?? s.missoes.find(y => y.ate <= ctx.now)
  if (!m) return s
  const cena: CenaMissao = {
    kind: 'missao', id: m.id, autor: m.autor, alvo: m.alvo, par: m.par, agente: m.agente, relampago: m.relampago, texto: m.texto, respostas: {}, por: null,
    fase: m.fase === 'feita' ? 'reparou' : 'fim', fim: m.fase === 'feita' ? null : m.fase === 'recusada' ? 'recusou' : 'expirou',
  }
  return { ...s, vote: null, cena, missoes: s.missoes.filter(y => y !== m), timer: cena.fase === 'reparou' ? tempo(REPARAR_S, ctx) : null }
}

export const repararam = (c: CenaMissao) => Object.keys(c.respostas).filter(id => c.respostas[id] === 1)
/** Se ninguém reparou, está ganha. Se alguém diz que reparou, tem de o provar. */
const fechar = (s: State, c: CenaMissao, ctx: Ctx): State => (repararam(c).length ? provar(s, c, ctx) : { ...s, timer: null, cena: { ...c, fase: 'fim', fim: 'ganhou' } })
/** Uma acusação falhada não acaba com a missão: volta para quem a tinha, e a TV não diz qual era. */
export const devolver = (s: State, c: CenaMissao): State => (c.original ? { ...s, missoes: [...s.missoes, c.original] } : s)
function julgar(s: State, c: CenaMissao, apanhado: boolean, por: string | null): State {
  if (c.acusacao && !apanhado) return { ...devolver(s, c), timer: null, cena: { ...c, original: undefined, fase: 'fim', fim: 'falsa' } }
  // apanhada uma pessoa, cai também quem era cúmplice
  return { ...s, timer: null, cena: { ...c, par: c.original?.par ? alvosDe(c.original).find(id => id !== c.alvo) : c.par, original: undefined, fase: 'fim', fim: apanhado ? 'apanhado' : 'ganhou', por: c.acusacao ? c.por : por } }
}
function contarEscolhas(s: State, c: CenaMissao): State {
  const certo = Object.entries(c.escolhas ?? {}).find(([, o]) => c.opcoes?.[o] === c.texto)
  return julgar(s, c, !!certo, certo?.[0] ?? null)
}

export function passoMissao(s: State, c: CenaMissao, a: Action, ctx: Ctx): State | null {
  const avancar = () => (c.fase === 'reparou' ? fechar(s, c, ctx) : c.fase === 'escolher' ? contarEscolhas(s, c) : s)
  switch (a.type) {
    case 'next': return c.fase === 'fim' ? { ...s, timer: null, cena: null } : avancar()
    case 'reveal': return c.fase === 'reparou' ? avancar() : s
    case 'timeout': return s.timer?.endsAt && ctx.now >= s.timer.endsAt ? avancar() : s
    case 'missao.reparei':
      if (c.fase !== 'reparou' || alvosDe(c).includes(a.playerId) || a.playerId === c.autor || !s.players.some(p => p.id === a.playerId)) return s
      return { ...s, cena: { ...c, respostas: { ...c.respostas, [a.playerId]: a.v } } }
    case 'missao.escolher': {
      if (c.fase !== 'escolher' || !repararam(c).includes(a.playerId) || c.escolhas?.[a.playerId] !== undefined || ![0, 1, 2, 3].includes(a.o)) return s
      const n = { ...c, escolhas: { ...c.escolhas, [a.playerId]: a.o } }
      return repararam(c).every(id => n.escolhas[id] !== undefined) ? contarEscolhas(s, n) : { ...s, cena: n }
    }
    case 'missao.julgar':
      if (c.fase !== 'dizer' || a.playerId !== c.autor || (a.quem !== null && !repararam(c).includes(a.quem))) return s
      return julgar(s, c, a.quem !== null, a.quem)
    case 'missao.decidir': return c.fase === 'dizer' ? julgar(s, c, a.v === 1, null) : s
    default: return null
  }
}
