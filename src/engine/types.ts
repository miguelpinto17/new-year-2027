import type { Aspeto } from './aspeto'

export type Suit = 0 | 1 | 2 | 3
export type Nivel = 'leve' | 'atrevido' | 'semFiltro'
export type CardDeck = 'euNunca' | 'istoOuAquilo' | 'maisProvavel' | 'facto'
export type DeckId = CardDeck | 'impostor' | 'quiz'
export type GameId = CardDeck | 'cavalos' | 'corda' | 'ponte' | 'luz' | 'bomba' | 'cadeiras' | 'laser' | 'chao' | 'quiz' | 'conhecer' | 'palavras' | 'impostor' | 'surpresa' | 'torneio'

export interface Player { id: string; name: string; avatar: string; /** o boneco dos jogos em 3D, se já o escolheu */ aspeto?: Aspeto }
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
/** Dois lados sorteados só para esta ronda. pos vai de -1 (ganha o primeiro) a 1 (ganha o segundo). */
export interface CordaGame {
  kind: 'corda'; phase: 'pronto' | 'contagem' | 'jogo' | 'fim'; ids: string[]; lados: [string[], string[]]
  pos: number; forca: [number, number]; pontos: Record<string, number>; visto: Record<string, number>; vencedor: 0 | 1 | null
}
/** Em cada passo escolhe-se um vidro, 0 ou 1. Os que já caíram também escolhem, para dar azar aos outros. */
export interface PonteGame {
  kind: 'ponte'; phase: 'pronto' | 'escolha' | 'salto' | 'fim'; ids: string[]; n: number; vivos: string[]
  caidos: { id: string; n: number }[]; escolhas: Record<string, 0 | 1>; parte: 0 | 1 | null; aguentou: boolean
}
/** n conta as luzes: ímpar é verde, par é vermelha. resta são os passos até mudar. */
export interface LuzGame {
  kind: 'luz'; phase: 'pronto' | 'contagem' | 'jogo' | 'fim'; ids: string[]; pos: Record<string, number>; visto: Record<string, number>
  luz: 'verde' | 'vermelha'; n: number; resta: number; apanhados: Record<string, number>; quedas: Record<string, number>; chegada: string[]; bebem: string[]
}
/** Quem fica até ao fim está em vivos; em caidos fica a ronda em que cada um saiu. */
interface Eliminacao { ids: string[]; vivos: string[]; caidos: { id: string; n: number }[]; n: number }
/** resta são os passos até rebentar, e nunca sai do PC. v sobe sempre que a bomba muda de mãos. */
export interface BombaGame extends Eliminacao { kind: 'bomba'; phase: 'pronto' | 'contagem' | 'jogo' | 'bum' | 'fim'; bombas: { com: string; de: string | null; v: number }[]; resta: number }
/** Em jogo está a música a tocar. tempos são os milissegundos que cada um demorou a sentar-se, medidos no seu telemóvel. */
export interface CadeirasGame extends Eliminacao { kind: 'cadeiras'; phase: 'pronto' | 'jogo' | 'sentar' | 'ronda' | 'fim'; tempos: Record<string, number>; saem: string[]; resta: number }
/** tocou é a última passagem em que cada um foi apanhado; ultima, o instante em que alguém saiu. */
export interface LaserGame extends Eliminacao { kind: 'laser'; phase: 'pronto' | 'contagem' | 'jogo' | 'fim'; passagens: number[]; tocou: Record<string, number>; ultima: number }
/** mapa diz que símbolo tem cada um dos nove ladrilhos. */
export interface ChaoGame extends Eliminacao { kind: 'chao'; phase: 'pronto' | 'decorar' | 'escolher' | 'cair' | 'fim'; mapa: number[]; alvo: number | null; escolhas: Record<string, number>; aguentou: boolean }
/** ids está pela ordem em que cada um explica. */
/** vezes: turnos jogados nesta ronda */
export interface Grupo { ids: string[]; turn: number; round: number; total: number; vezes?: number }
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
export interface Conta { alvo: number; quiz: number; cavalos: number; treta: number; minoria: number; escapou: number; faro: number; duelos: number; /** vezes em que foi quem melhor conhecia alguém */ conhece?: number; torneios?: number }
export type TipoDuelo = 'toques' | 'reflexos' | 'relogio' | 'penaltis' | 'shot' | 'braco' | 'torre' | 'setas' | 'rolha' | 'pistola' | 'sumo'
/** Pistola e sumo: em cada ronda os dois escolhem em segredo e a TV mostra o que deu. */
export interface Ronda {
  n: number; fase: 'escolha' | 'mostra'; escolhas: Record<string, number>
  /** só na pistola */
  balas: [number, number]
  /** só no sumo: de -100 a 100, positivo quando é o primeiro que está a ganhar terreno */
  pos: number
  lances: [number, number][]; ganha: 0 | 1 | null
}
/** Remates alternados: os dois escolhem um lado em segredo (0, 1, 2, como se vê na TV). */
export interface Penaltis {
  n: number; fase: 'escolha' | 'remate'; escolhas: Record<string, number>; golos: [number, number]
  lances: { quem: 0 | 1; r: number; d: number; golo: boolean }[]
}
/** Interrompe o jogo que estiver a decorrer, que fica guardado por baixo. */
export interface Duelo {
  id: number; fase: 'apostas' | 'anuncio' | 'contagem' | 'jogo' | 'fim'; tipo: TipoDuelo; quem: string[]; prontos: string[]
  /** quem apostou em quem; só se sabe quando as apostas fecham */
  apostas: Record<string, string>
  /** toques, ou milissegundos; -1 é falsa partida */
  valores: Record<string, number>
  vencedor: string | null; espera: number; penalti: number
  /** nos minijogos com várias jogadas, o que cada um já fez */
  jogadas: Record<string, number[]>
  pen?: Penaltis
  ron?: Ronda
  /** já jogaram os dois: é só dar tempo à TV de mostrar a última jogada */
  fechado?: boolean
  /** quando nasce de um desafio: quem o lançou e o que paga quem perder, em vez da roda */
  autor?: string; preco?: string; recusou?: boolean
}
/** Escrito por alguém no telemóvel: o quê, a quem e o que paga quem perder. */
export interface Desafio {
  id: number; autor: string; texto: string; quem: string[]; preco: string
  fase: 'aberto' | 'voto' | 'limite' | 'numeros' | 'contagem' | 'fim'; votos: Record<string, 0 | 1>
  ganha: string[]; paga: string[]; recusou: boolean
  /** “Quais são as hipóteses?”: o desafiado escolhe o limite, os dois escolhem um número e, se forem iguais, tem de o fazer. */
  hip?: { limite: number | null; nums: Record<string, number> }
  /** desafio para um minijogo: quando chega a vez dele, passa a duelo */
  mini?: TipoDuelo
}
/** Aparece na TV por cima do jogo; quem tem de girar é uma só pessoa. */
export interface Roda { kind: 'roda'; id: number; quem: string; fase: 'espera' | 'gira' | 'fim'; fatia: number; /** escolhe o desafio, se calhar essa fatia */ sorte: number }
/** Enviada em segredo de um telemóvel para outro. ate é o fim do prazo. */
export interface Missao { id: number; autor: string; alvo: string; texto: string; ate: number; fase: 'ativa' | 'feita' | 'recusada'; /** a dois: quem a cumpre com o alvo */ par?: string; /** 5 minutos em vez de 20 */ relampago?: boolean; /** escolhida pela TV: não tem autor */ agente?: boolean }
export interface CenaMissao {
  kind: 'missao'; id: number; autor: string; alvo: string; texto: string
  fase: 'reparou' | 'dizer' | 'escolher' | 'fim'; respostas: Record<string, 0 | 1>
  fim: 'ganhou' | 'apanhado' | 'recusou' | 'expirou' | 'falsa' | null; /** quem descobriu, ou quem acusou */ por: string | null
  par?: string; relampago?: boolean; agente?: boolean
  /** nas missões da TV: quatro hipóteses e o que cada um escolheu */
  opcoes?: string[]; escolhas?: Record<string, number>
  /** veio de uma acusação; se falhar, a missão original continua */
  acusacao?: boolean; original?: Missao
}
export interface LinhaTabela { id: string; pontos: number; lugar: number; /** o lugar da última vez que se mostrou */ antes: number | null }
/** A classificação geral, por cima do jogo e só nas pausas. */
export interface Tabela { kind: 'tabela'; id: number; fase: 'mostra'; linhas: LinhaTabela[] }
export type Cena = Roda | CenaMissao | Tabela
export interface Previsao { id: number; autor: string; sobre: string; texto: string }
/** volta é o jogo de cartas interrompido, para retomar no fim. */
export interface PrevisoesGame {
  kind: 'previsoes'; phase: 'aviso' | 'escrever' | 'guardadas' | 'ler' | 'quem' | 'fim'
  atual: number | null; n: number; votos: Record<string, string>; volta: CardGame | null
}
export interface Premio { nome: string; quem: string[]; porque: string; /** no último: quem ficou em primeiro, segundo e terceiro */ podio?: string[][] }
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
export type Game = TorneioGame | CordaGame | PonteGame | LuzGame | BombaGame | CadeirasGame | LaserGame | ChaoGame | CardGame | ConhecerGame | FrasesGame | QuizGame | RaceGame | WordsGame | ImpostorGame | PremiosGame | PrevisoesGame

export type TipoTorneio = 'rapidos' | 'todos'
/** Vários jogos seguidos; ganha quem chegar primeiro às vitórias combinadas, sozinho à frente. */
export interface Torneio {
  alvo: number; tipo: TipoTorneio; vitorias: Record<string, number>
  /** já jogados nesta volta, o seguinte e quantos já se fizeram */
  feitos: GameId[]; proximo: GameId; n: number
  /** o último jogo e quem o ganhou */
  ultimo: { jogo: GameId; ganhou: string[] } | null
  /** o jogo que está na TV conta para o torneio */
  aDecorrer: boolean
}
export interface TorneioGame { kind: 'torneio'; phase: 'preparar' | 'placar' | 'fim'; alvo: number; tipo: TipoTorneio }

export interface State {
  screen: 'lobby' | 'menu' | 'game'
  players: Player[]
  seco: boolean
  som: boolean
  relogio: boolean
  /** sem 3D, para computadores ou telemóveis que não aguentem */
  simples: boolean
  nivel: Nivel | 'tudo'
  used: Partial<Record<DeckId | 'conhecer' | 'missoes', number[]>>
  vote: GameId[] | null
  timer: Timer | null
  game: Game | null
  contas: Record<string, Conta>
  /** classificação geral, e em quantos duelos e desafios já entrou cada pessoa */
  pontos: Record<string, number>
  contados: Record<string, number>
  /** os lugares da última vez que a classificação se mostrou, e a partir de quando se volta a mostrar */
  lugares: Record<string, number>
  duelo: Duelo | null
  desafio: Desafio | null
  /** roda ou missão que está agora na TV */
  cena: Cena | null
  rodas: boolean
  missoes: Missao[]
  /** à espera de uma pausa, e a partir de quando cada pessoa pode voltar a acusar */
  acusacoes: { por: string; alvo: string }[]
  acusou: Record<string, number>
  /** agente secreto: quantas vezes calhou a cada pessoa e a partir de quando pode sair outro */
  agentes: Record<string, number>
  proxAgente: number
  previsoes: Previsao[]
  previsoesFeitas: boolean
  /** a partir de quando pode voltar a aparecer o aviso */
  previsoesDepois: number
  /** desafios à espera de uma pausa */
  fila: Desafio[]
  desafiar: boolean
  /** minutos que cada pessoa espera entre dois desafios seus; o grupo descansa metade */
  espera: number
  caixa: Frase[]
  /** a partir de quando cada pessoa pode voltar a desafiar */
  descanso: Record<string, number>
  /** a partir de quando pode aparecer outro desafio ou duelo, seja de quem for, e quantos já teve cada pessoa */
  proxDesafio: number
  lancados: Record<string, number>
  /** saíram por um bocado: ninguém os chama nem espera por eles */
  fora: string[]
  /** 0 desligada, 1 baixinha, 2 normal */
  musica: 0 | 1 | 2
  /** volume dos efeitos: 0 baixo, 1 normal, 2 alto */
  efeitos: 0 | 1 | 2
  torneio: Torneio | null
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
  | { type: 'player.aspeto'; playerId: string; aspeto: Aspeto }
  | { type: 'player.remove'; id: string }
  | { type: 'player.fora'; playerId: string; fora: boolean }
  | { type: 'musica' | 'efeitos'; v: 0 | 1 | 2 }
  | { type: 'torneio.config'; alvo: number; tipo: TipoTorneio }
  | { type: 'torneio.sair' }
  /** apaga pessoas, pontos e frases; as opções ficam */
  | { type: 'zerar' }
  | { type: 'set'; key: 'seco' | 'som' | 'relogio' | 'simples' | 'duelos' | 'desafiar' | 'rodas'; value: boolean }
  | { type: 'nivel'; value: Nivel | 'tudo' }
  | { type: 'espera'; min: number }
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
  /** só a própria TV manda estas duas; v são os toques de cada telemóvel até agora */
  | { type: 'race.step' }
  | { type: 'grupo.passo'; v: Record<string, number> }
  | { type: 'ponte.escolher'; playerId: string; v: 0 | 1 }
  /** tocou na luz vermelha número n, quando já ia em v toques */
  | { type: 'luz.apanhado'; playerId: string; n: number; v: number }
  | { type: 'bomba.passar'; playerId: string; para: string; v: number }
  /** ms é o tempo de reação; -1 se tocou com a música ainda a tocar */
  | { type: 'cadeira.sentar'; playerId: string; ms: number }
  /** foi apanhado na passagem número i */
  | { type: 'laser.toque'; playerId: string; i: number }
  | { type: 'chao.escolher'; playerId: string; v: number }
  /** quem comanda chama já o próximo desafio da fila */
  | { type: 'desafio.chamar' }
  | { type: 'words.submit'; playerId: string; words: string[] }
  | { type: 'words.config'; porPessoa: number; tamanho: number }
  | { type: 'groups.shuffle' }
  /** n: quantas palavras faltavam quando se tocou; assim, dois toques seguidos não dão por certa uma palavra que ninguém viu */
  | { type: 'word.got'; n?: number }
  | { type: 'imp.seen'; playerId: string }
  | { type: 'imp.vote'; playerId: string; to: string }
  | { type: 'premios' }
  | { type: 'tabela' }
  | { type: 'duelo' }
  | { type: 'duelo.aposta'; playerId: string; em: string }
  | { type: 'roda' }
  | { type: 'roda.girar'; playerId: string }
  | { type: 'cena.sair' }
  | { type: 'missao.nova'; playerId: string; alvo: string; texto: string; par?: string; relampago?: boolean }
  | { type: 'missao.feita' | 'missao.recusar' | 'missao.tirar'; playerId: string; id: number }
  | { type: 'missao.reparei'; playerId: string; v: 0 | 1 }
  /** quem mandou a missão diz quem acertou; quem comanda pode decidir por ele */
  | { type: 'missao.acusar'; playerId: string; alvo: string }
  | { type: 'missao.escolher'; playerId: string; o: number }
  | { type: 'missao.julgar'; playerId: string; quem: string | null }
  | { type: 'missao.decidir'; v: 0 | 1 }
  | { type: 'previsoes' }
  | { type: 'previsao.nova'; playerId: string; sobre: string; texto: string }
  | { type: 'previsao.tirar'; playerId: string; id: number }
  | { type: 'previsao.votar'; playerId: string; em: string }
  | { type: 'desafio.novo'; playerId: string; texto: string; quem: string[]; preco: string; hip?: boolean; mini?: TipoDuelo }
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
  | { type: 'duelo.recusar'; playerId: string }
  | { type: 'duelo.jogada'; playerId: string; v: number }
  | { type: 'duelo.valor'; playerId: string; v: number }
