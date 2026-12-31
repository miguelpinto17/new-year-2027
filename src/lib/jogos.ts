import { goles } from '../engine/decks'
import { ABRE_MS } from '../engine/previsoes'
import { jogoAcabou } from '../engine/torneio'
import { paused } from '../engine/reducer'
import type { Action, CardDeck, GameId } from '../engine/types'
import type { Pub } from '../engine/views'
import { faltaParaMeiaNoite } from './util'

export const jogos: Record<GameId, { nome: string; desc: string; tempo: string; /** cor viva, com letras escuras */ cor: string; /** cor de fundo, com letras claras */ fundo: string }> = {
  euNunca: { nome: 'Eu Nunca', desc: 'Quem já o fez bebe', tempo: 'à vontade', cor: '#ff5fae', fundo: '#b8065a' },
  cavalos: { nome: 'Corrida de Cavalos', desc: 'Escolhe o teu cavalo e grita', tempo: '5 min', cor: '#b6f500', fundo: '#17693a' },
  corda: { nome: 'Puxar a Corda', desc: 'Dois lados à sorte, um só ritmo', tempo: '1 min', cor: '#ff8a00', fundo: '#a83606' },
  ponte: { nome: 'Ponte de Vidro', desc: 'Esquerda ou direita? Um parte-se', tempo: '2 min', cor: '#b98aff', fundo: '#4a1fb0' },
  luz: { nome: 'Luz Verde, Luz Vermelha', desc: 'Corre e para a tempo', tempo: '1 min', cor: '#ff6f7d', fundo: '#9c1230' },
  bomba: { nome: 'Bomba', desc: 'Passa-a antes que rebente', tempo: '2 min', cor: '#ff8a4a', fundo: '#a12a08' },
  cadeiras: { nome: 'Dança das Cadeiras', desc: 'A música parou. Tens lugar?', tempo: '2 min', cor: '#ff9ad0', fundo: '#8a1560' },
  laser: { nome: 'Salta o Laser', desc: 'Cada vez mais depressa', tempo: '1 min', cor: '#4fe8ff', fundo: '#10307a' },
  chao: { nome: 'Chão Falso', desc: 'Decora o chão antes que caia', tempo: '2 min', cor: '#9cc4ff', fundo: '#2450b8' },
  istoOuAquilo: { nome: 'Isto ou Aquilo', desc: 'Escolhe um lado. A minoria bebe', tempo: 'à vontade', cor: '#c9a2ff', fundo: '#5b27b8' },
  maisProvavel: { nome: 'Mais Provável', desc: 'Vota em quem merece', tempo: 'à vontade', cor: '#ffbf1f', fundo: '#a03a08' },
  quiz: { nome: 'Quem Sabe, Sabe', desc: 'Dez perguntas que valem pontos', tempo: '8 min', cor: '#6cb4ff', fundo: '#1040b0' },
  conhecer: { nome: 'Quem Me Conhece', desc: 'Um quiz sobre cada um de vocês', tempo: '3 min por pessoa', cor: '#ff8fc8', fundo: '#9a0f6a' },
  facto: { nome: 'Facto ou Treta?', desc: 'Adivinha se é verdade ou treta', tempo: '10 min', cor: '#8be03a', fundo: '#0a6345' },
  palavras: { nome: 'Jogo das Palavras', desc: 'Descrição, mímica e uma só palavra', tempo: '30 min', cor: '#00d9ff', fundo: '#0a5f8a' },
  impostor: { nome: 'Impostor', desc: 'Alguém não sabe a palavra', tempo: '5 min', cor: '#ff7d8e', fundo: '#641030' },
  surpresa: { nome: 'Surpresa', desc: 'Cartas de vários jogos, sem escolher', tempo: 'à vontade', cor: '#d9a6ff', fundo: '#6a1fc4' },
  torneio: { nome: 'Torneio', desc: 'Vários jogos, um só vencedor', tempo: '20 min', cor: '#ffe600', fundo: '#844506' },
}

/** A fotografia de cada jogo: alta para o cartaz, larga para encher o ecrã. */
export const cartaz = (id: GameId, larga = false) => `./cartazes/${id}${larga ? '-g' : ''}.webp`

/** As regras em três frases, para o genérico. */
export function passos(id: GameId, seco: boolean): [string, string, string] {
  const bebe = seco ? 'faz um desafio' : 'bebe'
  switch (id) {
    case 'euNunca': return ['A TV mostra uma frase', 'Nada de mentiras', `Quem já o fez ${bebe}`]
    case 'cavalos': return ['Escolhe o teu cavalo', 'A corrida é pura sorte', `Quem perde ${bebe}`]
    case 'corda': return ['Dois lados, à sorte', 'Toca ao ritmo da batida', 'Quem perde vai à espuma']
    case 'ponte': return ['Escolhe esquerda ou direita', 'Um dos vidros parte-se', 'Quem cair fica de fora']
    case 'luz': return ['Luz verde: toca para correr', 'Luz vermelha: tira o dedo', 'O primeiro a chegar ganha']
    case 'bomba': return ['Acerta na cor pedida', 'Atira a bomba a alguém', 'Se rebentar na tua mão, sais']
    case 'cadeiras': return ['Dança enquanto há música', 'Quando parar, toca na cadeira', 'Os mais lentos saem']
    case 'laser': return ['O laser passa rente ao chão', 'Toca para saltar', 'Um toque e estás fora']
    case 'chao': return ['Decora os símbolos do chão', 'Corre para o símbolo pedido', 'Tudo o resto cai']
    case 'istoOuAquilo': return ['Duas opções na TV', 'Escolhe um lado', `A minoria ${bebe}`]
    case 'maisProvavel': return ['A TV faz uma pergunta', 'Vota em quem merece', `O mais votado ${bebe}`]
    case 'quiz': return ['Dez perguntas', 'Quanto mais depressa, mais pontos', `Quem fica em último ${bebe}`]
    case 'conhecer': return ['Responde sobre ti, em segredo', 'Os outros tentam adivinhar', 'Ganha quem te conhece melhor']
    case 'facto': return ['A TV conta uma história', 'Facto ou treta? Vota', `Quem erra ${bebe}`]
    case 'palavras': return ['Cada um escreve palavras', 'O teu grupo tem de adivinhar', 'Descrição, mímica e uma só palavra']
    case 'impostor': return ['Todos sabem a palavra, menos o impostor', 'Cada um dá uma pista', 'Descubram quem está a fingir']
    case 'surpresa': return ['Cartas de vários jogos', 'Nunca se sabe o que vem a seguir', 'Segue as regras de cada carta']
    case 'torneio': return ['Vários jogos seguidos', 'Cada vitória conta', 'No fim, há um só vencedor']
  }
}

export const rondas = [
  { nome: 'Descrição', regra: 'Explica por palavras tuas, sem dizer a palavra nem partes dela.' },
  { nome: 'Mímica', regra: 'Só gestos. Nem uma palavra, nem um som.' },
  { nome: 'Uma só palavra', regra: 'Diz uma única palavra. O teu grupo tem de adivinhar.' },
] as const
export const naipes = [
  { g: '♠\uFE0E', nome: 'Espadas', cor: '#00D9FF', cavalo: 'Trovão', pelagem: { pelo: '#4a3a52', sombra: '#2f2338', crina: '#17101c', meia: '#f4efe8', focinho: '#33263c' } },
  { g: '♥\uFE0E', nome: 'Copas', cor: '#FF5FA8', cavalo: 'Ressaca', pelagem: { pelo: '#b4522a', sombra: '#843617', crina: '#4a1c0e', meia: '#f4efe8', focinho: '#7a3216' } },
  { g: '♦\uFE0E', nome: 'Ouros', cor: '#FFE600', cavalo: 'Foguete', pelagem: { pelo: '#e79a3c', sombra: '#b86f1f', crina: '#fff3d6', meia: '#fff3d6', focinho: '#c98238' } },
  { g: '♣\uFE0E', nome: 'Paus', cor: '#B6F500', cavalo: 'Bagaço', pelagem: { pelo: '#f3eef6', sombra: '#bdb0c9', crina: '#8d7d9c', meia: '#bdb0c9', focinho: '#c9b3bd' } },
] as const

const p = (n: number, seco: boolean) => (seco ? 'cumpre o desafio' : `bebe ${goles(n)}`)
export function regra(deck: CardDeck, seco: boolean): string {
  switch (deck) {
    case 'euNunca': return `Quem já o fez ${p(1, seco)}.`
    case 'istoOuAquilo': return `Escolhe no telemóvel ou vai para um lado da sala. A minoria ${p(1, seco)}.`
    case 'maisProvavel': return `Votem no telemóvel ou apontem todos ao mesmo tempo. O mais votado ${p(2, seco)} e pode defender-se.`
    case 'facto': return `Quem errou ${p(1, seco)}.`
  }
}

export interface Controlo { label: string; action: Action; key: string; tecla: string; tipo?: 'principal' }
const c = (label: string, action: Action, key: string, tecla = key.toUpperCase(), tipo?: Controlo['tipo']): Controlo => ({ label, action, key, tecla, tipo })
const seguinte = (label: string) => c(label, { type: 'next' }, ' ', 'Espaço', 'principal')

/** A mesma lista serve o comando, o rato e o teclado do PC. */
export function controlos(s: Pub): Controlo[] {
  const lista = doJogo(s)
  return s.chamavel ? [...lista, c(s.fila.length > 1 ? `Chamar desafio (${s.fila.length} à espera)` : 'Chamar o desafio à espera', { type: 'desafio.chamar' }, 'n')] : lista
}
function doJogo(s: Pub): Controlo[] {
  const volta = s.game ? 'Voltar ao jogo' : 'Voltar ao menu'
  if (s.cena) {
    const x = s.cena
    const fora = c('Cancelar', { type: 'cena.sair' }, 'm')
    if (paused(s)) return [c('Continuar', { type: 'pause' }, 'p', 'P', 'principal'), fora]
    if (x.kind === 'tabela' || x.fase === 'fim') return [seguinte(volta)]
    if (x.kind === 'roda') return x.fase === 'espera' ? [seguinte('Girar a roda'), fora] : [fora]
    return x.fase === 'reparou' || x.fase === 'escolher' ? [seguinte('Fechar as respostas'), fora]
      : [c('Alguém acertou', { type: 'missao.decidir', v: 1 }, '1'), c('Ninguém acertou', { type: 'missao.decidir', v: 0 }, '2'), fora]
  }
  if (s.desafio) {
    const d = s.desafio
    const nome = (id: string) => s.players.find(p => p.id === id)?.name ?? ''
    if (d.fase === 'fim') return [seguinte(volta)]
    if (d.hip) return [c('Cancelar', { type: 'desafio.sair' }, 'm')]
    const [a, b] = d.quem.length === 2 ? d.quem.map(id => `Ganhou ${nome(id)}`) : ['Conseguiu', 'Não conseguiu']
    return [
      ...(d.fase === 'aberto' ? [seguinte('Já acabou, votar')] : d.votaram.length ? [seguinte('Fechar a votação')] : []),
      c(a, { type: 'desafio.decidir', v: 0 }, '1'), c(b, { type: 'desafio.decidir', v: 1 }, '2'), c('Cancelar', { type: 'desafio.sair' }, 'm'),
    ]
  }
  if (s.duelo) {
    const fora = c('Cancelar duelo', { type: 'duelo.sair' }, 'm')
    if (paused(s)) return [c('Continuar', { type: 'pause' }, 'p', 'P', 'principal'), fora]
    const outras = s.duelo.autor ? [] : [c('Outras pessoas', { type: 'skip' }, 's')]
    if (s.duelo.fase === 'apostas') return [seguinte('Fechar as apostas'), ...outras, fora]
    if (s.duelo.fase === 'anuncio') return [seguinte('Começar já'), ...outras, fora]
    if (s.duelo.fase === 'fim' && s.duelo.autor) return [seguinte(volta)]
    if (s.duelo.fase === 'fim') return [seguinte(s.duelo.vencedor && s.rodas ? 'Ir à roda' : volta), c('Outro duelo', { type: 'duelo' }, 'u')]
    return [fora]
  }
  if (s.screen === 'lobby') return [c('Escolher um jogo', { type: 'go', screen: 'menu' }, ' ', 'Espaço', 'principal')]
  if (s.screen === 'menu') return [
    c(s.vote ? 'Outros três' : 'Votação', { type: 'vote' }, 'v'),
    ...(s.vote ? [c('Ver todos', { type: 'go', screen: 'menu' } as Action, 't')] : []),
    c('Grupo', { type: 'go', screen: 'lobby' }, 'g'),
    c('Duelo', { type: 'duelo' }, 'u'),
    c('Roda', { type: 'roda' }, 'r'),
    c('Classificação', { type: 'tabela' }, 'l'),
    // escrevem-se a partir das 23h20 e abrem-se depois da meia-noite; só então os prémios saltam à vista
    ...(faltaParaMeiaNoite() > 0 ? (faltaParaMeiaNoite() <= ABRE_MS ? [c('Previsões', { type: 'previsoes' }, 'o')] : [])
      : s.previsoes ? [c('Abrir as previsões', { type: 'previsoes' }, 'o', 'O', 'principal')] : []),
    c('Prémios da noite', { type: 'premios' }, 'p', 'P', faltaParaMeiaNoite() <= 0 && !s.previsoes ? 'principal' : undefined),
  ]
  const g = s.game
  const menu = c('Menu', { type: 'go', screen: 'menu' }, 'm')
  if (!g) return [menu]
  if (g.kind === 'torneio') {
    const t = s.torneio
    if (g.phase === 'preparar' || !t) return [seguinte('Começar o torneio'), menu]
    if (g.phase === 'fim') return [seguinte('Voltar aos jogos')]
    return [seguinte(`Jogar: ${jogos[t.proximo].nome}`), c('Outro jogo', { type: 'skip' }, 's'), c('Acabar o torneio', { type: 'torneio.sair' }, 'f'), menu]
  }
  if (s.torneio?.aDecorrer && jogoAcabou(g)) return [seguinte('Ver o torneio'), menu]
  const pausa = s.timer && g.kind !== 'card'
    ? [c(paused(s) ? 'Continuar' : 'Pausa', { type: 'pause' }, 'p', 'P', paused(s) ? 'principal' : undefined)] : []
  if (g.kind === 'card') {
    const saltar = c('Saltar', { type: 'skip' }, 's')
    const votos = g.voted.length > 0
    if (g.deck === 'maisProvavel' && !g.revealed) return s.timer ? [menu] : [seguinte(votos ? 'Mostrar os votos' : '3, 2, 1, apontem!'), saltar, menu]
    if (g.deck === 'facto' && !g.revealed) return [seguinte('Revelar'), saltar, menu]
    if (g.deck === 'istoOuAquilo' && !g.revealed && votos) return [seguinte('Mostrar as escolhas'), saltar, menu]
    const defesa = g.deck === 'maisProvavel' && !s.timer ? [c('Defesa, 30 segundos', { type: 'defend' }, 'd')] : []
    return [seguinte('Próxima carta'), ...defesa, ...(g.revealed ? [] : [saltar]), menu]
  }
  if (g.kind === 'corda' || g.kind === 'ponte' || g.kind === 'luz') {
    if (g.phase === 'pronto') return [seguinte('Começar'), menu]
    if (g.phase === 'fim') return [seguinte('Jogar outra vez'), menu]
    if (g.phase === 'contagem' || g.phase === 'salto') return [...(paused(s) ? pausa : []), menu]
    return [...(g.phase === 'escolha' && !paused(s) ? [seguinte('Saltar já')] : []), ...pausa, menu]
  }
  if (g.kind === 'bomba' || g.kind === 'cadeiras' || g.kind === 'laser' || g.kind === 'chao') {
    if (g.phase === 'pronto') return [seguinte('Começar'), menu]
    if (g.phase === 'fim') return [seguinte('Jogar outra vez'), menu]
    // uma pausa a meio do sprint para a cadeira estragava as contas
    return [...(paused(s) || g.phase === 'jogo' || g.phase === 'decorar' || g.phase === 'escolher' ? pausa : []), menu]
  }
  if (g.kind === 'frases') return [...(paused(s) ? [] : [seguinte('Começar já')]), ...pausa, menu]
  if (g.kind === 'previsoes') {
    if (paused(s)) return [...pausa, menu]
    const label = { aviso: 'Escrever as previsões', escrever: 'Fechar as previsões', guardadas: 'Continuar a festa', ler: 'Mostrar quem foi', quem: g.n < g.total ? 'Próxima previsão' : 'Acabar', fim: 'Voltar aos jogos' }[g.phase]
    return [seguinte(label), ...pausa, ...(g.phase === 'aviso' ? [c('Mais tarde', { type: 'skip' }, 's')] : g.phase === 'fim' ? [] : [menu])]
  }
  if (g.kind === 'conhecer') {
    const acabar = c('Acabar já', { type: 'ficha.acabar' }, 'f')
    if (paused(s) || g.phase === 'ler') return [...pausa, menu]
    const ultima = g.at + 1 >= g.ordem.length
    const label = {
      escrever: 'Começar a adivinhar', pessoa: 'Começar', pergunta: 'Fechar as respostas', resposta: g.n + 1 < g.total ? 'Próxima pergunta' : 'Ver quem ganhou',
      ronda: ultima ? 'Resultado final' : 'Próxima pessoa', fim: 'Jogar outra vez',
    }[g.phase]
    return [seguinte(label), ...pausa, ...((g.phase === 'ronda' && !ultima) || (g.phase === 'pessoa' && g.at > 0) ? [acabar] : []), menu]
  }
  if (g.kind === 'quiz') {
    if (paused(s)) return [...pausa, menu]
    if (g.phase === 'ler') return [...pausa, menu]
    const label = { pronto: 'Começar o quiz', pergunta: 'Fechar as respostas', resposta: g.n + 1 < g.total ? 'Próxima pergunta' : 'Ver quem ganhou', fim: 'Jogar outra vez' }[g.phase]
    return [seguinte(label), ...pausa, menu]
  }
  if (g.kind === 'cavalos') {
    if (g.phase === 'corrida') return [menu]
    return [seguinte(g.phase === 'fim' ? 'Nova corrida' : 'Partida!'), menu]
  }
  if (g.kind === 'palavras') {
    if (g.phase === 'turno') return [...pausa, menu]
    const label = {
      escrever: 'Sortear grupos', grupos: 'Começar o jogo', pronto: 'Começar o turno', fimTurno: 'Próximo grupo', fimRonda: 'Próxima ronda', fim: 'Jogar outra vez',
    }[g.phase]
    return [seguinte(label), ...(g.phase === 'grupos' ? [c('Sortear outra vez', { type: 'groups.shuffle' }, 'r')] : []), menu]
  }
  if (g.kind === 'premios') return [seguinte(g.n === 0 ? 'Primeiro prémio' : g.n < g.total ? 'Próximo prémio' : g.n === g.total ? 'Ver todos' : 'Voltar aos jogos'), menu]
  const label = {
    ver: 'Já todos viram, começar', pistas: g.at + 1 < g.order.length ? 'Próxima pessoa' : 'Discutir', discussao: 'Votar já',
    apontar: g.voted.length ? 'Mostrar os votos' : 'Revelar os impostores', revelado: 'Outra palavra',
  }[g.phase]
  return [...(paused(s) ? [] : [seguinte(label)]), ...pausa, ...(g.phase === 'ver' ? [c('Trocar palavra', { type: 'skip' }, 's')] : []), menu]
}
