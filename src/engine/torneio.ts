import { podioDe } from './podio'
import { resultado } from './pontos'
import type { Ctx } from './reducer'
import type { Action, GameId, State, TipoTorneio, Torneio, TorneioGame } from './types'

export const MIN_TORNEIO = 3
export const ALVOS = [2, 3, 4, 5]
/** Só jogos com vencedor certo. O das palavras e o Quem Me Conhece ficam de fora: sozinhos levam meia hora. */
export const JOGOS_TORNEIO: Record<TipoTorneio, GameId[]> = {
  rapidos: ['corda', 'ponte', 'luz', 'bomba', 'cadeiras', 'laser', 'chao', 'cavalos'],
  todos: ['corda', 'ponte', 'luz', 'bomba', 'cadeiras', 'laser', 'chao', 'cavalos', 'quiz', 'impostor'],
}

/** No desempate só servem jogos em que cada um joga por si, para não voltarem a ganhar todos juntos. */
const DESEMPATE: Record<TipoTorneio, GameId[]> = { rapidos: ['luz', 'ponte', 'bomba', 'cadeiras', 'laser'], todos: ['luz', 'ponte', 'bomba', 'cadeiras', 'laser', 'quiz'] }

/** O jogo que está na TV já tem resultado. */
export const jogoAcabou = (g: { kind: string } | null) => !!g && 'phase' in g && (g.phase === 'fim' || (g.kind === 'impostor' && g.phase === 'revelado'))

/** Joga-se uma vez cada um antes de repetir, e nunca o mesmo duas vezes seguidas. */
function sortear(tipo: TipoTorneio, feitos: GameId[], fora: GameId | null, pessoas: number, rand: () => number, desempate = false): GameId {
  const lista = (desempate ? DESEMPATE : JOGOS_TORNEIO)[tipo].filter(x => x !== 'impostor' || pessoas >= 4)
  const novos = lista.filter(x => !feitos.includes(x) && x !== fora)
  const de = novos.length ? novos : lista.filter(x => x !== fora)
  return de[Math.floor(rand() * de.length)]
}

export function abrirTorneio(s: State, ctx: Ctx): State {
  if ((ctx.ligados?.length ?? 0) < MIN_TORNEIO) return { ...s, aviso: `O Torneio precisa de pelo menos ${MIN_TORNEIO} telemóveis ligados.` }
  const t = s.torneio
  const game: TorneioGame = { kind: 'torneio', phase: t ? (campeao(t) ? 'fim' : 'placar') : 'preparar', alvo: t?.alvo ?? 3, tipo: t?.tipo ?? 'rapidos' }
  return { ...s, screen: 'game', vote: null, timer: null, torneio: t && { ...t, aDecorrer: false }, game }
}
const placar = (s: State, t: Torneio): State => ({ ...s, screen: 'game', timer: null, torneio: { ...t, aDecorrer: false }, game: { kind: 'torneio', phase: campeao(t) ? 'fim' : 'placar', alvo: t.alvo, tipo: t.tipo } })

/** Quem já chegou às vitórias pedidas e está à frente. Mais do que um é um empate. */
function noTopo(t: Pick<Torneio, 'vitorias' | 'alvo'>): string[] {
  const max = Math.max(0, ...Object.values(t.vitorias))
  return max >= t.alvo ? Object.keys(t.vitorias).filter(id => t.vitorias[id] === max) : []
}
export const empatados = (t: Pick<Torneio, 'vitorias' | 'alvo'>) => { const x = noTopo(t); return x.length > 1 ? x : [] }
/** Só ganha quem lá chega sozinho à frente; com empate no topo, joga-se o desempate. */
export const campeao = (t: Torneio): string | null => { const x = noTopo(t); return x.length === 1 ? x[0] : null }
export const podioTorneio = (s: { players: { id: string }[] }, t: Torneio) => podioDe(s.players.map(p => ({ id: p.id, n: t.vitorias[p.id] ?? 0 })))

/** Devolve null quando a ação não é com o torneio. começar é quem sabe abrir cada jogo. */
export function passoTorneio(s: State, a: Action, ctx: Ctx, comecar: (s: State, id: GameId) => State): State | null {
  const { torneio: t, game: g } = s
  if (a.type === 'torneio.sair') return t || g?.kind === 'torneio' ? { ...s, torneio: null, ...(g?.kind === 'torneio' ? { screen: 'menu', game: null, timer: null } : {}) } : s
  if (g?.kind !== 'torneio') {
    if (a.type === 'torneio.config') return s
    return t?.aDecorrer && a.type === 'next' && jogoAcabou(g) && !(s.timer && s.timer.endsAt === null) ? placar(s, t) : null
  }
  switch (a.type) {
    case 'torneio.config': return g.phase === 'preparar' && ALVOS.includes(a.alvo) ? { ...s, game: { ...g, alvo: a.alvo, tipo: a.tipo } } : s
    case 'skip': return g.phase === 'placar' && t ? { ...s, torneio: { ...t, proximo: sortear(t.tipo, t.feitos, t.proximo, s.players.length, ctx.rand, empatados(t).length > 0) } } : s
    case 'next': {
      if (g.phase === 'fim') return { ...s, torneio: null, screen: 'menu', game: null }
      if (g.phase === 'preparar' || !t) return placar(s, { alvo: g.alvo, tipo: g.tipo, vitorias: {}, feitos: [], proximo: sortear(g.tipo, [], null, s.players.length, ctx.rand), n: 0, ultimo: null, aDecorrer: false })
      const n = comecar(s, t.proximo)
      // sem gente que chegue, o jogo não abre: fica o aviso e pode escolher-se outro
      return n.game?.kind === 'torneio' ? n : { ...n, torneio: { ...t, aDecorrer: true } }
    }
    default: return null
  }
}

/** Soma uma vitória a quem ganhou o jogo que acabou agora. Num jogo de equipas ganham todos os do lado vencedor; num desempate só se comparam os empatados. */
export function marcarTorneio(antes: State, s: State, { rand }: Ctx): State {
  const t = s.torneio, g = s.game
  if (!t?.aDecorrer || !g || antes.game?.kind !== g.kind || !jogoAcabou(g) || jogoAcabou(antes.game)) return s
  const todos = resultado(antes, s) ?? {}, emp = empatados(t)
  const r = emp.length ? Object.fromEntries(emp.map(id => [id, todos[id] ?? -1])) : todos
  const vs = Object.values(r), max = Math.max(...vs)
  const ganhou = vs.length < 2 || vs.every(v => v === max) ? [] : Object.keys(r).filter(id => r[id] === max && s.players.some(p => p.id === id))
  const vitorias = { ...t.vitorias }
  for (const id of ganhou) vitorias[id] = (vitorias[id] ?? 0) + 1
  const lista = JOGOS_TORNEIO[t.tipo], volta = [...t.feitos, t.proximo], feitos = lista.every(x => volta.includes(x)) ? [] : volta
  return { ...s, torneio: { ...t, vitorias, n: t.n + 1, ultimo: { jogo: t.proximo, ganhou }, feitos, proximo: sortear(t.tipo, feitos, t.proximo, s.players.length, rand, empatados({ vitorias, alvo: t.alvo }).length > 0) } }
}
