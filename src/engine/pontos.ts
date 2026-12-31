import { apanhados } from './premios'
import { pontosJustos } from './conhecer'
import { podeInterromper } from './desafio'
import { intervalo } from './duelo'
import { alvosDe } from './missao'
import type { Ctx } from './reducer'
import type { Action, LinhaTabela, State, Tabela } from './types'

/** De quanto em quanto tempo a classificação aparece sozinha na TV. */
export const TABELA_MS = 20 * 60_000
/** Quanto tempo lá fica, se ninguém carregar em nada. */
export const MOSTRA_S = 20
/** Ganhar um duelo, um desafio ou uma missão vale pouco, e só contam os primeiros de cada pessoa, ganhos ou perdidos. */
export const POR_DESAFIO = 3
export const DESAFIOS_QUE_CONTAM = 5
/** Com menos gente do que isto, o jogo não conta. */
const MINIMO = 3

/**
 * Os mesmos pontos em todos os jogos: de 10 para o primeiro a 1 para o último. Os empatados dividem os lugares que ocupam,
 * por isso cada jogo dá sempre o mesmo no total, seja por equipas ou não. Se ficarem todos iguais, ninguém ganha nada.
 */
export function porLugar(valor: Record<string, number>): Record<string, number> {
  const vs = Object.values(valor)
  if (vs.length < MINIMO || vs.every(v => v === vs[0])) return {}
  return Object.fromEntries(Object.entries(valor).map(([id, v]) => {
    const abaixo = vs.filter(x => x < v).length, iguais = vs.filter(x => x === v).length - 1
    return [id, Math.round(1 + (9 * (abaixo + iguais / 2)) / (vs.length - 1))]
  }))
}

/** O resultado de cada pessoa no jogo que acabou agora mesmo (mais é melhor), ou null. */
export function resultado(antes: State, s: State): Record<string, number> | null {
  const g = s.game, h = antes.game
  if (!g || !h || g === h || g.kind !== h.kind || !('phase' in g) || !('phase' in h) || g.phase === h.phase) return null
  const de = (ids: string[], f: (id: string) => number) => Object.fromEntries(ids.map(id => [id, f(id)]))
  if (g.kind === 'impostor') {
    if (g.phase !== 'revelado' || !Object.keys(g.votes).length) return null
    const presos = apanhados(g.votes, g.impostors.length)
    // escapar é o melhor resultado; ser apanhado, o pior; os outros contam pelos impostores em que acertaram
    return de(g.order, id => (g.impostors.includes(id) ? (presos.includes(id) ? -1 : 9) : (g.votes[id] ?? []).filter(x => g.impostors.includes(x)).length))
  }
  if (g.phase !== 'fim') return null
  switch (g.kind) {
    case 'quiz': return { ...g.pontos }
    case 'conhecer': return de(Object.keys(g.pontos), id => pontosJustos(g, id))
    case 'cavalos': return de(Object.keys(g.bets), id => (g.bets[id].suit === g.winner ? 1 : 0))
    case 'palavras': return Object.fromEntries(g.groups.flatMap(x => x.ids.map(id => [id, x.total])))
    case 'corda': return g.vencedor === null ? null : de(g.ids, id => (g.lados[g.vencedor!].includes(id) ? 1 : 0))
    case 'ponte': case 'bomba': case 'cadeiras': case 'laser': case 'chao': return de(g.ids, id => g.caidos.find(x => x.id === id)?.n ?? 99)
    case 'luz': return de(g.ids, id => (g.chegada.includes(id) ? 1000 - g.chegada.indexOf(id) : g.pos[id] ?? 0))
    default: return null
  }
}

export function pontuar(antes: State, s: State, ctx: Ctx): State {
  let ganhos: Record<string, number> = {}
  let { contados } = s
  const confronto = (quem: string[], vencedores: string[]) => {
    ganhos = Object.fromEntries(vencedores.filter(id => (contados[id] ?? 0) < DESAFIOS_QUE_CONTAM).map(id => [id, POR_DESAFIO]))
    contados = { ...contados }
    for (const id of quem) contados[id] = (contados[id] ?? 0) + 1
  }
  const d = s.duelo, f = s.desafio, c = s.cena?.kind === 'missao' ? s.cena : null
  // recusar já tem o seu preço, e um empate não é vitória de ninguém
  if (d?.fase === 'fim' && antes.duelo && antes.duelo.fase !== 'fim') { if (d.vencedor && !d.recusou) confronto(d.quem, [d.vencedor]) }
  else if (f?.fase === 'fim' && antes.desafio && antes.desafio.fase !== 'fim') { if (f.ganha.length && !f.recusou) confronto([...f.ganha, ...f.paga], [f.ganha[0]]) }
  else if (c?.fase === 'fim' && antes.cena?.kind === 'missao' && antes.cena.fase !== 'fim') {
    // ganha quem enganou toda a gente ou quem descobriu
    if (c.fim === 'ganhou') confronto(alvosDe(c), alvosDe(c))
    else if (c.fim === 'apanhado') confronto([...alvosDe(c), ...(c.por ? [c.por] : [])], c.por ? [c.por] : [])
  } else { const r = resultado(antes, s); if (r) ganhos = porLugar(r) }
  const novos = Object.entries(ganhos).filter(([id]) => s.players.some(p => p.id === id))
  if (!novos.length && contados === s.contados) return s
  const pontos = { ...s.pontos }
  for (const [id, n] of novos) pontos[id] = (pontos[id] ?? 0) + n
  // os 20 minutos contam a partir dos primeiros pontos da noite
  return { ...s, pontos, contados, proxTabela: s.proxTabela || ctx.now + TABELA_MS }
}

export function linhas(s: State): LinhaTabela[] {
  const p = (id: string) => s.pontos[id] ?? 0
  return s.players.map(x => ({ id: x.id, pontos: p(x.id), lugar: 1 + s.players.filter(y => p(y.id) > p(x.id)).length, antes: s.lugares[x.id] ?? null }))
    .sort((a, b) => b.pontos - a.pontos)
}

export function mostrarTabela(s: State, ctx: Ctx, sozinha = false): State {
  const lista = linhas(s)
  if (!lista.some(x => x.pontos)) return { ...s, aviso: 'Ainda ninguém tem pontos. Joguem primeiro com os telemóveis.' }
  const cena: Tabela = { kind: 'tabela', id: Math.floor(ctx.rand() * 1e9), fase: 'mostra', linhas: lista }
  const ms = MOSTRA_S * 1000
  return {
    ...s, vote: null, cena, lugares: Object.fromEntries(lista.map(x => [x.id, x.lugar])), proxTabela: ctx.now + TABELA_MS,
    timer: sozinha ? { total: ms, endsAt: ctx.now + ms, left: ms } : null,
  }
}

/** Só entre jogos ou entre cartas. Depois da meia-noite já não aparece sozinha, para não estragar a entrega do prémio. */
export function chamarTabela(antes: State, s: State, a: Action, ctx: Ctx): State {
  if (s.game?.kind === 'torneio' || !s.proxTabela || ctx.now < s.proxTabela || (ctx.falta ?? 1) <= 0 || (a.type !== 'next' && a.type !== 'go')) return s
  const h = antes.game
  const acabou = a.type === 'next' && !!h && 'phase' in h && h.phase === 'fim' && h.kind !== 'previsoes'
  if (antes.cena || antes.duelo || antes.desafio || !podeInterromper(s, ctx) || !(acabou || intervalo(antes, s))) return s
  return mostrarTabela(s, ctx, true)
}

export function passoTabela(s: State, a: Action, ctx: Ctx): State | null {
  const fechar = { ...s, timer: null, cena: null }
  if (a.type === 'next') return fechar
  if (a.type === 'timeout') return s.timer?.endsAt && ctx.now >= s.timer.endsAt ? fechar : s
  return null
}
