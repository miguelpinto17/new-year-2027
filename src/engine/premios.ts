import { melhores } from './conhecer'
import { factoCartas } from './decks'
import { podioDe } from './podio'
import { linhas } from './pontos'
import { campeao } from './torneio'
import type { Conta, Premio, State } from './types'

const zero: Conta = { alvo: 0, quiz: 0, cavalos: 0, treta: 0, minoria: 0, escapou: 0, faro: 0, duelos: 0 }

/** Quem é apanhado: os mais votados, até ao número de impostores. Um empate a mais salva os empatados. */
export function apanhados(votes: Record<string, string[]>, quantos: number): string[] {
  const n: Record<string, number> = {}
  for (const id of Object.values(votes).flat()) n[id] = (n[id] ?? 0) + 1
  const ids = Object.keys(n)
  return ids.filter(id => ids.filter(x => n[x] >= n[id]).length <= quantos)
}

/** Vai tomando nota do que acontece nos jogos, uma vez por carta, pergunta ou ronda, para os prémios da noite. */
export function anotar(antes: State, s: State): State {
  const t = s.game?.kind === 'torneio' && s.game.phase === 'fim' && antes.game?.kind !== 'torneio' && s.torneio ? campeao(s.torneio) : null
  if (t) return { ...s, contas: { ...s.contas, [t]: { ...zero, ...s.contas[t], torneios: (s.contas[t]?.torneios ?? 0) + 1 } } }
  const d = s.duelo
  if (d?.vencedor && d.fase === 'fim' && antes.duelo?.fase !== 'fim')
    return { ...s, contas: { ...s.contas, [d.vencedor]: { ...zero, ...s.contas[d.vencedor], duelos: (s.contas[d.vencedor]?.duelos ?? 0) + 1 } } }
  const f = s.desafio
  if (f?.fase === 'fim' && antes.desafio?.fase !== 'fim' && f.ganha.length) {
    const [id] = f.ganha
    return { ...s, contas: { ...s.contas, [id]: { ...zero, ...s.contas[id], duelos: (s.contas[id]?.duelos ?? 0) + 1 } } }
  }
  const g = s.game
  const h = antes.game
  if (!g || !h || g === h) return s
  const soma: [string, keyof Conta, number][] = []
  if (g.kind === 'card' && h.kind === 'card' && g.revealed && !h.revealed) {
    const votos = Object.entries(g.votes)
    if (g.deck === 'maisProvavel') for (const [, em] of votos) soma.push([em, 'alvo', 1])
    if (g.deck === 'facto') for (const [id, v] of votos) if ((v === '1') !== factoCartas[g.index].v) soma.push([id, 'treta', 1])
    if (g.deck === 'istoOuAquilo') {
      const [a, b] = ['0', '1'].map(v => votos.filter(x => x[1] === v).map(x => x[0]))
      if (a.length && b.length && a.length !== b.length) for (const id of a.length < b.length ? a : b) soma.push([id, 'minoria', 1])
    }
  } else if (g.kind === 'quiz' && h.kind === 'quiz' && g.phase === 'fim' && h.phase !== 'fim') {
    for (const [id, p] of Object.entries(g.pontos)) soma.push([id, 'quiz', p])
  } else if (g.kind === 'conhecer' && h.kind === 'conhecer' && g.phase === 'ronda' && h.phase === 'resposta') {
    for (const id of melhores(g.ronda)) soma.push([id, 'conhece', 1])
  } else if (g.kind === 'cavalos' && h.kind === 'cavalos' && g.phase === 'fim' && h.phase !== 'fim') {
    for (const [id, b] of Object.entries(g.bets)) if (b.suit !== g.winner) soma.push([id, 'cavalos', 1])
  } else if (g.kind === 'impostor' && h.kind === 'impostor' && g.phase === 'revelado' && h.phase !== 'revelado' && Object.keys(g.votes).length) {
    const presos = apanhados(g.votes, g.impostors.length)
    for (const id of g.impostors) if (!presos.includes(id)) soma.push([id, 'escapou', 1])
    for (const [id, em] of Object.entries(g.votes)) if (!g.impostors.includes(id)) soma.push([id, 'faro', em.filter(x => g.impostors.includes(x)).length])
  }
  if (!soma.length) return s
  const contas = { ...s.contas }
  for (const [id, campo, n] of soma) contas[id] = { ...(contas[id] ?? zero), [campo]: (contas[id]?.[campo] ?? 0) + n }
  return { ...s, contas }
}

const vezes = (n: number) => (n === 1 ? '1 vez' : `${n} vezes`)
const PREMIOS: { nome: string; campo: keyof Conta; pior?: boolean; porque: (n: number) => string }[] = [
  { nome: 'Prémio do Contra', campo: 'minoria', porque: n => `${vezes(n)} na minoria no Isto ou Aquilo` },
  { nome: 'Prémio Cavalo Errado', campo: 'cavalos', porque: n => (n === 1 ? '1 aposta perdida nos cavalos' : `${n} apostas perdidas nos cavalos`) },
  { nome: 'Prémio Acredita em Tudo', campo: 'treta', porque: n => (n === 1 ? '1 resposta errada no Facto ou Treta' : `${n} respostas erradas no Facto ou Treta`) },
  { nome: 'Prémio Faro de Detetive', campo: 'faro', porque: n => (n === 1 ? '1 voto certeiro num impostor' : `${n} votos certeiros em impostores`) },
  { nome: 'Prémio Cara de Pau', campo: 'escapou', porque: n => (n === 1 ? '1 fuga como impostor' : `${n} fugas como impostor`) },
  { nome: 'Prémio Dedo no Gatilho', campo: 'duelos', porque: n => (n === 1 ? '1 duelo ou desafio ganho' : `${n} duelos e desafios ganhos`) },
  { nome: 'Prémio Mais Valia Estar Calado', campo: 'quiz', pior: true, porque: n => `${n} pontos no quiz`.replace('-', '−') },
  { nome: 'Prémio Enciclopédia', campo: 'quiz', porque: n => `${n} pontos no quiz` },
  { nome: 'Prémio Melhor Amigo', campo: 'conhece', porque: n => (n === 1 ? '1 ronda ganha no Quem Me Conhece' : `${n} rondas ganhas no Quem Me Conhece`) },
  { nome: 'Prémio Campeão do Torneio', campo: 'torneios', porque: n => (n === 1 ? '1 torneio ganho' : `${n} torneios ganhos`) },
  { nome: 'Prémio Inimigo Público', campo: 'alvo', porque: n => (n === 1 ? '1 voto no Mais Provável' : `${n} votos no Mais Provável`) },
]

/** O último a entregar: quem tem mais pontos na classificação geral. */
function vencedor(s: State): Premio[] {
  const l = linhas(s)
  if (!l[0]?.pontos) return []
  const nome = (id: string) => s.players.find(p => p.id === id)!.name
  const quem = l.filter(x => x.lugar === 1).map(x => x.id)
  const resto = l.slice(quem.length, 3).filter(x => x.pontos).map(x => `${nome(x.id)} (${x.pontos})`)
  return [{ nome: 'Vencedor da Noite', quem, podio: podioDe(l.map(x => ({ id: x.id, n: x.pontos }))), porque: `${l[0].pontos} pontos na classificação geral${resto.length ? `. Logo a seguir: ${resto.join(' e ')}` : ''}` }]
}

/** Só há prémio quando alguém se destaca: com mais de três empatados, fica por entregar. */
export function premiosDaNoite(s: State): Premio[] {
  return [...PREMIOS.flatMap(({ nome, campo, pior, porque }) => {
    const lista = s.players.map(p => ({ id: p.id, n: s.contas[p.id]?.[campo] ?? 0 })).filter(x => (pior ? x.n < 0 : x.n > 0))
    if (!lista.length) return []
    const melhor = (pior ? Math.min : Math.max)(...lista.map(x => x.n))
    const quem = lista.filter(x => x.n === melhor).map(x => x.id)
    return quem.length > 3 ? [] : [{ nome, quem, porque: porque(melhor) }]
  }), ...vencedor(s)]
}
