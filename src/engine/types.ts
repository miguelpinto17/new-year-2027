export type Suit = 0 | 1 | 2 | 3
export type Nivel = 'leve' | 'atrevido' | 'semFiltro'
export type CardDeck = 'euNunca' | 'istoOuAquilo' | 'maisProvavel' | 'facto'
export type DeckId = CardDeck | 'impostor' | 'quiz'
export type GameId = CardDeck | 'cavalos' | 'quiz' | 'palavras' | 'impostor' | 'surpresa'

export interface Player { id: string; name: string; avatar: string }
/** endsAt está na hora do PC; quando em pausa é null e conta "left". */
export interface Timer { total: number; endsAt: number | null; left: number }

export interface CardGame {
  kind: 'card'; id: CardDeck | 'surpresa'; deck: CardDeck; index: number
  revealed: boolean; n: number
  /** Quem votou em quê: '0' ou '1' no Isto ou Aquilo, '1' (verdade) ou '0' (treta) no Facto, o id de uma pessoa no Mais Provável. */
  votes: Record<string, string>
  /** escrita por alguém do grupo, em vez de vir do baralho */
  texto?: string
}
export type DeckCaixa = 'euNunca' | 'maisProvavel'
/** Uma frase escrita no telemóvel, à espera de sair. */
export interface Frase { id: number; autor: string; deck: DeckCaixa; texto: string }
/** left é o tempo que faltava quando a pessoa respondeu. */
export interface Resposta { o: number; left: number }
export interface QuizGame {
  kind: 'quiz'; phase: 'pronto' | 'ler' | 'pergunta' | 'resposta' | 'fim'
  ordem: number[]; n: number
  answers: Record<string, Resposta>; pontos: Record<string, number>; ganhos: Record<string, number>
}
export interface Bet { suit: Suit; sips: number }
export interface RaceGame {
  kind: 'cavalos'; phase: 'apostas' | 'corrida' | 'fim'; bets: Record<string, Bet>
  pos: number[]; deck: Suit[]; last: Suit | null; side: Suit[]; flipped: number; back: Suit | null; winner: Suit | null
}
/** ids está pela ordem em que cada um explica. */
export interface Grupo { ids: string[]; turn: number; round: number; total: number }
export interface WordsGame {
  kind: 'palavras'; phase: 'escrever' | 'grupos' | 'pronto' | 'turno' | 'fimTurno' | 'fimRonda' | 'fim'
  words: Record<string, string[]>; round: number; porPessoa: number; tamanho: number
  groups: Grupo[]; at: number
  queue: string[]; got: string[]
}
export interface ImpostorGame {
  kind: 'impostor'; phase: 'ver' | 'pistas' | 'discussao' | 'apontar' | 'revelado'
  index: number; impostors: string[]; seen: string[]; order: string[]; at: number
  /** Cada pessoa escolhe tantos suspeitos quantos os impostores. */
  votes: Record<string, string[]>
}
/** O que se vai contando de cada pessoa ao longo da noite. */
export interface Conta { alvo: number; quiz: number; cavalos: number; treta: number; minoria: number; escapou: number; faro: number; duelos: number }
export type TipoDuelo = 'toques' | 'reflexos' | 'relogio'
/** Interrompe o jogo que estiver a decorrer, que fica guardado por baixo. */
export interface Duelo {
  id: number; fase: 'anuncio' | 'contagem' | 'jogo' | 'fim'; tipo: TipoDuelo; quem: string[]; prontos: string[]
  /** toques, ou milissegundos; -1 é falsa partida */
  valores: Record<string, number>
  vencedor: string | null; espera: number; penalti: number
}
/** Escrito por alguém no telemóvel: o quê, a quem e o que paga quem perder. */
export interface Desafio {
  id: number; autor: string; texto: string; quem: string[]; preco: string
  fase: 'aberto' | 'voto' | 'fim'; votos: Record<string, 0 | 1>
  ganha: string[]; paga: string[]; recusou: boolean
}
export interface Premio { nome: string; quem: string[]; porque: string }
/** n é o número de prémios já entregues; um a mais mostra a lista toda. */
export interface PremiosGame { kind: 'premios'; lista: Premio[]; n: number }
/** Antes da primeira carta, todos escrevem frases ao mesmo tempo. */
export interface FrasesGame { kind: 'frases'; id: DeckCaixa | 'surpresa' }
export type Game = CardGame | FrasesGame | QuizGame | RaceGame | WordsGame | ImpostorGame | PremiosGame

export interface State {
  screen: 'lobby' | 'menu' | 'game'
  players: Player[]
  seco: boolean
  som: boolean
  relogio: boolean
  nivel: Nivel | 'tudo'
  used: Partial<Record<DeckId, number[]>>
  vote: GameId[] | null
  timer: Timer | null
  game: Game | null
  contas: Record<string, Conta>
  duelo: Duelo | null
  desafio: Desafio | null
  /** desafios à espera de uma pausa */
  fila: Desafio[]
  desafiar: boolean
  caixa: Frase[]
  /** a partir de quando cada pessoa pode voltar a desafiar */
  descanso: Record<string, number>
  /** duelos surpresa ligados, e a hora a partir da qual pode sair o próximo */
  duelos: boolean
  proxDuelo: number
  duelados: Record<string, number>
  ultimoDuelo: TipoDuelo | null
  /** Última recusa, para mostrar a quem tentou. */
  aviso: string | null
}

export type Action =
  | { type: 'player.add'; name: string }
  | { type: 'player.avatar'; playerId: string; avatar: string }
  | { type: 'player.remove'; id: string }
  /** apaga pessoas, pontos e frases; as opções ficam */
  | { type: 'zerar' }
  | { type: 'set'; key: 'seco' | 'som' | 'relogio' | 'duelos' | 'desafiar'; value: boolean }
  | { type: 'nivel'; value: Nivel | 'tudo' }
  | { type: 'go'; screen: 'lobby' | 'menu' }
  | { type: 'vote' }
  | { type: 'start'; id: GameId }
  | { type: 'next' }
  | { type: 'skip' }
  | { type: 'reveal' }
  | { type: 'pause' }
  | { type: 'timeout' }
  | { type: 'defend' }
  | { type: 'card.vote'; playerId: string; to: string }
  | { type: 'quiz.answer'; playerId: string; o: number }
  | { type: 'bet'; playerId: string; bet: Bet | null }
  | { type: 'race.step' }
  | { type: 'words.submit'; playerId: string; words: string[] }
  | { type: 'words.config'; porPessoa: number; tamanho: number }
  | { type: 'groups.shuffle' }
  | { type: 'word.got' }
  | { type: 'imp.seen'; playerId: string }
  | { type: 'imp.vote'; playerId: string; to: string }
  | { type: 'premios' }
  | { type: 'duelo' }
  | { type: 'desafio.novo'; playerId: string; texto: string; quem: string[]; preco: string }
  | { type: 'frase.nova'; playerId: string; deck: DeckCaixa; texto: string }
  | { type: 'frase.tirar'; playerId: string; id: number }
  | { type: 'desafio.votar'; playerId: string }
  | { type: 'desafio.voto'; playerId: string; v: 0 | 1 }
  | { type: 'desafio.recusar'; playerId: string }
  | { type: 'desafio.decidir'; v: 0 | 1 }
  | { type: 'desafio.sair' }
  | { type: 'duelo.sair' }
  | { type: 'duelo.pronto'; playerId: string }
  | { type: 'duelo.valor'; playerId: string; v: number }
