export type Suit = 0 | 1 | 2 | 3
export type Nivel = 'leve' | 'atrevido' | 'semFiltro'
export type CardDeck = 'euNunca' | 'istoOuAquilo' | 'maisProvavel' | 'facto'
export type DeckId = CardDeck | 'impostor' | 'quiz'
export type GameId = CardDeck | 'cavalos' | 'quiz' | 'conhecer' | 'palavras' | 'impostor' | 'surpresa'

export interface Player { id: string; name: string; avatar: string }
/** endsAt está na hora do PC; quando em pausa é null e conta "left". */
export interface Timer { total: number; endsAt: number | null; left: number }

export interface CardGame {
  kind: 'card'; id: CardDeck | 'surpresa'; deck: CardDeck; index: number
  revealed: boolean; n: number
  /** Quem votou em quê: '0' ou '1' no Isto ou Aquilo, '1' (verdade) ou '0' (treta) no Facto, o id de uma pessoa no Mais Provável. */
  votes: Record<string, string>
  /** Mais Provável: quem vai à roda dos castigos, em vez de pagar já */
  roda?: string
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
export interface Conta { alvo: number; quiz: number; cavalos: number; treta: number; minoria: number; escapou: number; faro: number; duelos: number; /** vezes em que foi quem melhor conhecia alguém */ conhece?: number }
export type TipoDuelo = 'toques' | 'reflexos' | 'relogio'
/** Interrompe o jogo que estiver a decorrer, que fica guardado por baixo. */
export interface Duelo {
  id: number; fase: 'apostas' | 'anuncio' | 'contagem' | 'jogo' | 'fim'; tipo: TipoDuelo; quem: string[]; prontos: string[]
  /** quem apostou em quem; só se sabe quando as apostas fecham */
  apostas: Record<string, string>
  /** toques, ou milissegundos; -1 é falsa partida */
  valores: Record<string, number>
  vencedor: string | null; espera: number; penalti: number
}
/** Escrito por alguém no telemóvel: o quê, a quem e o que paga quem perder. */
export interface Desafio {
  id: number; autor: string; texto: string; quem: string[]; preco: string
  fase: 'aberto' | 'voto' | 'limite' | 'numeros' | 'contagem' | 'fim'; votos: Record<string, 0 | 1>
  ganha: string[]; paga: string[]; recusou: boolean
  /** “Quais são as hipóteses?”: o desafiado escolhe o limite, os dois escolhem um número e, se forem iguais, tem de o fazer. */
  hip?: { limite: number | null; nums: Record<string, number> }
}
/** Aparece na TV por cima do jogo; quem tem de girar é uma só pessoa. */
export interface Roda { kind: 'roda'; id: number; quem: string; fase: 'espera' | 'gira' | 'fim'; fatia: number; /** escolhe o desafio, se calhar essa fatia */ sorte: number }
/** Enviada em segredo de um telemóvel para outro. ate é o fim do prazo. */
export interface Missao { id: number; autor: string; alvo: string; texto: string; ate: number; fase: 'ativa' | 'feita' | 'recusada' }
export interface CenaMissao {
  kind: 'missao'; id: number; autor: string; alvo: string; texto: string
  fase: 'reparou' | 'dizer' | 'fim'; respostas: Record<string, 0 | 1>
  fim: 'ganhou' | 'apanhado' | 'recusou' | 'expirou' | null; /** quem descobriu */ por: string | null
}
export type Cena = Roda | CenaMissao
export interface Previsao { id: number; autor: string; sobre: string; texto: string }
/** volta é o jogo de cartas interrompido, para retomar no fim. */
export interface PrevisoesGame {
  kind: 'previsoes'; phase: 'aviso' | 'escrever' | 'guardadas' | 'ler' | 'quem' | 'fim'
  atual: number | null; n: number; votos: Record<string, string>; volta: CardGame | null
}
export interface Premio { nome: string; quem: string[]; porque: string }
/** n é o número de prémios já entregues; um a mais mostra a lista toda. */
export interface PremiosGame { kind: 'premios'; lista: Premio[]; n: number }
/** Antes da primeira carta, todos escrevem frases ao mesmo tempo. */
export interface FrasesGame { kind: 'frases'; id: DeckCaixa | 'surpresa' }
/** Uma pergunta sobre a própria pessoa; r é a resposta verdadeira, ou null enquanto não responde. */
export interface Ficha { q: number; r: string | null }
/** Um quiz sobre cada pessoa. ordem são as que têm ronda; feitas, quantas perguntas já saíram sobre cada uma. */
export interface ConhecerGame {
  kind: 'conhecer'; phase: 'escrever' | 'pessoa' | 'ler' | 'pergunta' | 'resposta' | 'ronda' | 'fim'
  fichas: Record<string, Ficha[]>; ordem: string[]; at: number; n: number
  opcoes: string[]; certa: number; answers: Record<string, Resposta>; ganhos: Record<string, number>
  ronda: Record<string, number>; acertos: Record<string, number>
  pontos: Record<string, number>; feitas: Record<string, number>
}
export type Game = CardGame | ConhecerGame | FrasesGame | QuizGame | RaceGame | WordsGame | ImpostorGame | PremiosGame | PrevisoesGame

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
  /** roda ou missão que está agora na TV */
  cena: Cena | null
  rodas: boolean
  missoes: Missao[]
  previsoes: Previsao[]
  previsoesFeitas: boolean
  /** a partir de quando pode voltar a aparecer o aviso */
  previsoesDepois: number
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
  | { type: 'set'; key: 'seco' | 'som' | 'relogio' | 'duelos' | 'desafiar' | 'rodas'; value: boolean }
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
  | { type: 'ficha.responder'; playerId: string; i: number; r: string }
  | { type: 'ficha.trocar'; playerId: string; i: number }
  /** acabar já, com a classificação até aqui */
  | { type: 'ficha.acabar' }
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
  | { type: 'duelo.aposta'; playerId: string; em: string }
  | { type: 'roda' }
  | { type: 'roda.girar'; playerId: string }
  | { type: 'cena.sair' }
  | { type: 'missao.nova'; playerId: string; alvo: string; texto: string }
  | { type: 'missao.feita' | 'missao.recusar' | 'missao.tirar'; playerId: string; id: number }
  | { type: 'missao.reparei'; playerId: string; v: 0 | 1 }
  /** quem mandou a missão diz quem acertou; quem comanda pode decidir por ele */
  | { type: 'missao.julgar'; playerId: string; quem: string | null }
  | { type: 'missao.decidir'; v: 0 | 1 }
  | { type: 'previsoes' }
  | { type: 'previsao.nova'; playerId: string; sobre: string; texto: string }
  | { type: 'previsao.tirar'; playerId: string; id: number }
  | { type: 'previsao.votar'; playerId: string; em: string }
  | { type: 'desafio.novo'; playerId: string; texto: string; quem: string[]; preco: string; hip?: boolean }
  | { type: 'desafio.limite' | 'desafio.numero'; playerId: string; n: number }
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
