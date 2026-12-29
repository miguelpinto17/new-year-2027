import { decksDe } from './caixa'
import { impostorCartas } from './decks'
import { performer, timeLeft } from './reducer'
import { MAX_POR_ALVO, repararam } from './missao'
import { atual, fichaCheia, quantas } from './conhecer'
import type { CenaMissao, Duelo, Previsao, PrevisoesGame, Roda, CardGame, ConhecerGame, Desafio, Ficha, Frase, FrasesGame, ImpostorGame, Player, PremiosGame, QuizGame, RaceGame, State, WordsGame } from './types'

export type PubWords = Omit<WordsGame, 'words' | 'queue' | 'got'> & {
  submitted: string[]; escritas: number; left: number; got: number; gotWords: string[]; performer: Player | null
}
export type PubImpostor = Omit<ImpostorGame, 'impostors' | 'index'> & {
  /** quem já escolheu todos os suspeitos */
  voted: string[]
  tema: string; count: number; reveal: { palavra: string; impostors: string[] } | null
}
/** Antes de revelar, só se sabe quem já votou ou respondeu, nunca em quê. */
export type PubCard = CardGame & { voted: string[] }
export type PubQuiz = Omit<QuizGame, 'ordem'> & { index: number; total: number; answered: string[] }
/** Os prémios por entregar não saem do PC. */
export type PubPremios = PremiosGame & { total: number }
/** Só números: nem as frases nem quem as escreveu saem do PC. */
export type PubFrases = FrasesGame & { pessoas: number; total: number }
/** As respostas de cada um só saem do PC uma a uma, e a certa só depois de fechar a pergunta. */
export type PubConhecer = Omit<ConhecerGame, 'fichas' | 'certa'> & { certa: number | null; prontos: string[]; q: number; total: number; answered: string[] }
/** Quem escreveu cada previsão só se sabe depois dos votos. */
export type PubPrevisoes = Omit<PrevisoesGame, 'volta' | 'atual'> & { sobre: string; texto: string; autor: string | null; voted: string[]; total: number; prontos: string[] }
/** O texto e quem mandou a missão só aparecem no fim. */
export type PubMissao = CenaMissao & { responderam: string[]; repararam: string[] }
export type PubDuelo = Duelo & { apostaram: string[] }
export type PubGame = PubCard | PubConhecer | PubFrases | PubQuiz | Omit<RaceGame, 'deck' | 'side'> & { side: RaceGame['side'] } | PubWords | PubImpostor | PubPremios | PubPrevisoes
/** Os votos só se sabem no fim. */
export type PubDesafio = Desafio & { votaram: string[] }
export type Pub = Omit<State, 'game' | 'used' | 'contas' | 'proxDuelo' | 'duelados' | 'ultimoDuelo' | 'desafio' | 'fila' | 'descanso' | 'caixa' | 'missoes' | 'previsoes' | 'previsoesDepois' | 'cena' | 'duelo'> & { /** por abrir */ previsoes: number; cena: Roda | PubMissao | null; duelo: PubDuelo | null; /** quem já não pode receber mais missões */ cheios: string[]; game: PubGame | null; online: string[]; desafio: PubDesafio | null; /** quem tem um desafio à espera */ fila: string[] }

/** O que pode aparecer na TV e em qualquer telemóvel: sem palavras nem impostores. */
export function publicView(s: State, online: string[] = []): Pub {
  const { used: _u, contas: _c, proxDuelo: _p, duelados: _d, ultimoDuelo: _ud, descanso: _de, previsoesDepois: _pd, missoes, previsoes, cena, duelo, caixa, desafio, fila, game: g, ...rest } = s
  let game: PubGame | null
  if (!g) game = null
  else if (g.kind === 'card') game = { ...g, votes: g.revealed ? g.votes : {}, voted: Object.keys(g.votes) }
  else if (g.kind === 'frases') {
    const minhas = caixa.filter(f => decksDe(g.id).includes(f.deck))
    game = { ...g, total: minhas.length, pessoas: new Set(minhas.map(f => f.autor)).size }
  }
  else if (g.kind === 'previsoes') {
    const { volta: _v, atual: id, ...pub } = g
    const p = previsoes.find(x => x.id === id)
    const aberta = g.phase === 'quem'
    game = {
      ...pub, votos: aberta ? g.votos : {}, voted: Object.keys(g.votos), sobre: p?.sobre ?? '', texto: p?.texto ?? '', autor: aberta ? p?.autor ?? null : null,
      // depois de abertas, contam as que já saíram
      total: previsoes.length + Math.max(0, g.n - 1), prontos: [...new Set(previsoes.map(x => x.autor))],
    }
  }
  else if (g.kind === 'conhecer') {
    const { fichas, certa, ...pub } = g
    const aberta = g.phase === 'resposta'
    game = {
      ...pub, prontos: Object.keys(fichas).filter(id => fichaCheia(g, id)), certa: aberta ? certa : null, answers: aberta ? g.answers : {}, answered: Object.keys(g.answers),
      // as opções só aparecem depois de lida a pergunta
      opcoes: g.phase === 'pergunta' || aberta ? g.opcoes : [], q: atual(g)?.q ?? 0, total: quantas(g),
    }
  }
  else if (g.kind === 'quiz') {
    const { ordem, ...pub } = g
    game = { ...pub, answers: g.phase === 'resposta' ? g.answers : {}, answered: Object.keys(g.answers), index: ordem[g.n], total: ordem.length }
  }
  else if (g.kind === 'cavalos') {
    const { deck: _d, ...pub } = g
    game = { ...pub, side: g.side.slice(0, g.flipped) }
  } else if (g.kind === 'palavras') {
    const { words, queue, got, ...pub } = g
    const acabou = g.phase !== 'turno'
    game = {
      ...pub, submitted: Object.keys(words).filter(id => words[id].length >= g.porPessoa),
      escritas: Object.values(words).reduce((n, w) => n + Math.min(w.length, g.porPessoa), 0), left: queue.length, got: got.length,
      gotWords: acabou ? got : [], performer: performer(s, g) ?? null,
    }
  } else if (g.kind === 'premios') game = { ...g, lista: g.lista.slice(0, g.n), total: g.lista.length }
  else {
    const { impostors, index, ...pub } = g
    game = {
      ...pub, tema: impostorCartas[index].tema, count: impostors.length,
      votes: g.phase === 'revelado' ? g.votes : {}, voted: Object.keys(g.votes).filter(id => g.votes[id].length === impostors.length),
      reveal: g.phase === 'revelado' ? { palavra: impostorCartas[index].palavra, impostors } : null,
    }
  }
  return {
    ...rest, game, online, fila: fila.map(d => d.autor), previsoes: previsoes.length,
    cheios: s.players.map(p => p.id).filter(id => missoes.filter(m => m.alvo === id).length >= MAX_POR_ALVO),
    duelo: duelo && { ...duelo, apostas: duelo.fase === 'apostas' ? {} : duelo.apostas, apostaram: Object.keys(duelo.apostas) },
    cena: cena?.kind === 'missao' ? { ...cena, ...(cena.fase === 'fim' ? {} : { autor: '', texto: '' }), respostas: {}, responderam: Object.keys(cena.respostas), repararam: cena.fase === 'reparou' ? [] : repararam(cena) } : cena,
    desafio: desafio && { ...desafio, votos: desafio.fase === 'fim' ? desafio.votos : {}, votaram: Object.keys(desafio.hip ? desafio.hip.nums : desafio.votos),
      ...(desafio.hip ? { hip: { ...desafio.hip, nums: desafio.fase === 'fim' ? desafio.hip.nums : {} } } : {}) },
  }
}

export interface Priv {
  id: string
  /** milissegundos até poder lançar outro desafio, e o meu voto no que está a decorrer */
  descanso: number
  votoDesafio: 0 | 1 | null
  /** o número que escolhi nas hipóteses */
  meuNumero: number | null
  /** missões que me mandaram e a que eu mandei, só para mim */
  missoes: { id: number; autor: string; texto: string; falta: number; feita: boolean }[]
  enviada: { id: number; alvo: string; texto: string; falta: number; feita: boolean } | null
  /** a missão que está na TV, para quem a mandou e para quem a fez; e se eu disse que reparei */
  missaoNaTv: { texto: string; souAutor: boolean } | null
  reparei: 0 | 1 | null
  /** em quem apostei no duelo */
  aposta: string | null
  previsoes: Omit<Previsao, 'autor'>[]
  /** a previsão que está na TV é minha */
  minhaPrevisao: boolean
  /** as minhas frases que ainda não saíram */
  frases: Omit<Frase, 'autor'>[]
  /** as minhas perguntas e respostas no Quem Me Conhece */
  ficha: Ficha[] | null
  words: string[] | null
  current: string | null
  /** o meu voto ou a minha resposta, enquanto ainda é segredo */
  vote: string | null
  impostor: { souImpostor: boolean; palavra: string | null; tema: string; suspeitos: string[] } | null
}

/** O que só uma pessoa pode ver. Ao impostor nunca se envia a palavra. */
export function privateView(s: State, id: string, now = 0): Priv {
  const g = s.game
  const c = s.cena?.kind === 'missao' ? s.cena : null
  const env = s.missoes.find(m => m.autor === id)
  const priv: Priv = {
    missoes: s.missoes.filter(m => m.alvo === id && m.fase !== 'recusada').map(m => ({ id: m.id, autor: m.autor, texto: m.texto, falta: Math.max(0, m.ate - now), feita: m.fase === 'feita' })),
    enviada: env ? { id: env.id, alvo: env.alvo, texto: env.texto, falta: Math.max(0, env.ate - now), feita: env.fase !== 'ativa' } : null,
    missaoNaTv: c && (c.autor === id || c.alvo === id) ? { texto: c.texto, souAutor: c.autor === id } : null, reparei: c?.respostas[id] ?? null,
    aposta: s.duelo?.apostas[id] ?? null, previsoes: s.previsoes.filter(p => p.autor === id).map(({ autor: _, ...p }) => p),
    minhaPrevisao: g?.kind === 'previsoes' && s.previsoes.some(p => p.id === g.atual && p.autor === id),
    id, descanso: Math.max(0, (s.descanso[id] ?? 0) - now), votoDesafio: s.desafio?.votos[id] ?? null, meuNumero: s.desafio?.hip?.nums[id] ?? null, frases: s.caixa.filter(f => f.autor === id).map(({ autor: _, ...f }) => f), ficha: null, words: null, current: null, vote: null, impostor: null }
  if (g?.kind === 'card') priv.vote = g.votes[id] ?? null
  if (g?.kind === 'previsoes') priv.vote = g.votos[id] ?? null
  if (g?.kind === 'conhecer' && g.phase === 'escrever') priv.ficha = g.fichas[id] ?? null
  if ((g?.kind === 'quiz' || g?.kind === 'conhecer') && g.answers[id]) priv.vote = String(g.answers[id].o)
  if (g?.kind === 'palavras') {
    priv.words = g.words[id] ?? null
    if (g.phase === 'turno' && performer(s, g)?.id === id) priv.current = g.queue[0] ?? null
  }
  if (g?.kind === 'impostor' && g.order.includes(id)) {
    const sou = g.impostors.includes(id)
    const { tema, palavra } = impostorCartas[g.index]
    priv.impostor = { souImpostor: sou, palavra: sou ? null : palavra, tema, suspeitos: g.votes[id] ?? [] }
  }
  return priv
}

/** Os relógios dos aparelhos diferem: para fora segue o tempo que falta. */
export const freezeTimer = (p: Pub, now: number): Pub =>
  p.timer ? { ...p, timer: { ...p.timer, left: timeLeft(p.timer, now) } } : p
export const thawTimer = (p: Pub, now: number): Pub =>
  p.timer && p.timer.endsAt !== null ? { ...p, timer: { ...p.timer, endsAt: now + p.timer.left } } : p
