import { lerAspeto } from '../engine/aspeto'
import { JOGOS } from '../engine/mini'
import { TODOS } from '../engine/reducer'
import type { Action } from '../engine/types'
import type { Priv, Pub } from '../engine/views'

/** Reações que voam na TV. Viajam como número: nenhum telemóvel escreve texto no ecrã. */
export const REACOES = ['😂', '🔥', '😱', '👏', '🍻', '🤡'] as const
export interface Reacao { id: number; emoji: string; nome: string }

/**
 * Sobe sempre que muda o que a TV envia aos telemóveis ou a ordem das perguntas do Quem Me Conhece, que viajam pelo número. Uma TV aberta desde antes de uma publicação
 * fala outra língua: em vez de rebentar, o telemóvel diz qual dos dois tem de ser atualizado.
 */
export const VERSAO = 10

export type Papel = 'comando' | 'jogador'
export type ParaTv =
  | { t: 'hello'; papel: Papel; token: string }
  | { t: 'join'; name: string }
  | { t: 'act'; action: unknown }
  | { t: 'peek'; id: string | null }
  /** quem joga pede também o comando, com a passe escolhida no PC */
  | { t: 'comandar'; passe: string }
  | { t: 'ping'; n?: number }
  | { t: 'reagir'; e: number }
  /** quantos toques já vão, só para a TV ir mostrando */
  | { t: 'toques'; v: number }
  /** o telemóvel ficou com outro canal; este já não é preciso */
  | { t: 'tchau' }
export type ParaTelemovel =
  | { t: 'view'; v?: number; n: number; pub: Pub; priv: Priv | null; peek: Priv | null; autorizado: boolean; manda: boolean; temPasse: boolean }
  | { t: 'erro'; msg: string }
  | { t: 'passe'; msg: string }
  | { t: 'pong' }

export const idDaSala = (room: string) => `nye-party-hub-27-${room}`
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const novaSala = () => Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')

const str = (x: unknown): x is string => typeof x === 'string' && x.length < 200

/** O que chega de um telemóvel não é de confiança: só passam ações bem formadas. */
export function lerAcao(x: unknown): Action | null {
  if (typeof x !== 'object' || x === null) return null
  const a = x as Record<string, unknown>
  const ok = (() => {
    switch (a.type) {
      case 'next': case 'skip': case 'reveal': case 'pause': case 'vote': case 'groups.shuffle': case 'defend': case 'premios': case 'tabela': case 'duelo': case 'duelo.sair': case 'desafio.sair': case 'zerar': case 'ficha.acabar': case 'roda': case 'cena.sair': case 'previsoes': case 'desafio.chamar': return true
      case 'word.got': return a.n === undefined || Number.isInteger(a.n)
      case 'ponte.escolher': return str(a.playerId) && (a.v === 0 || a.v === 1)
      case 'luz.apanhado': return str(a.playerId) && Number.isInteger(a.n) && Number.isInteger(a.v)
      case 'bomba.passar': return str(a.playerId) && str(a.para) && Number.isInteger(a.v)
      case 'cadeira.sentar': return str(a.playerId) && Number.isInteger(a.ms)
      case 'laser.toque': return str(a.playerId) && Number.isInteger(a.i)
      case 'chao.escolher': return str(a.playerId) && Number.isInteger(a.v)
      case 'player.add': return str(a.name)
      case 'player.avatar': return str(a.playerId) && str(a.avatar)
      case 'player.aspeto': return str(a.playerId) && !!lerAspeto(a.aspeto)
      case 'player.remove': return str(a.id)
      case 'player.fora': return str(a.playerId) && typeof a.fora === 'boolean'
      case 'musica': case 'efeitos': return a.v === 0 || a.v === 1 || a.v === 2
      case 'torneio.sair': return true
      case 'torneio.config': return Number.isInteger(a.alvo) && (a.tipo === 'rapidos' || a.tipo === 'todos')
      case 'set': return ['seco', 'som', 'relogio', 'simples', 'duelos', 'desafiar', 'rodas'].includes(a.key as string) && typeof a.value === 'boolean'
      case 'espera': return Number.isInteger(a.min)
      case 'nivel': return ['leve', 'atrevido', 'semFiltro', 'tudo'].includes(a.value as string)
      case 'go': return a.screen === 'lobby' || a.screen === 'menu'
      case 'start': return (TODOS as unknown[]).includes(a.id)
      case 'card.vote': case 'imp.vote': return str(a.playerId) && str(a.to)
      case 'quiz.answer': return str(a.playerId) && Number.isInteger(a.o)
      case 'ficha.responder': return str(a.playerId) && Number.isInteger(a.i) && str(a.r)
      case 'ficha.trocar': return str(a.playerId) && Number.isInteger(a.i)
      case 'bet': {
        const b = a.bet as { suit?: unknown; sips?: unknown } | null
        return str(a.playerId) && (b === null || (typeof b === 'object' && [0, 1, 2, 3].includes(b.suit as number) && Number.isInteger(b.sips)))
      }
      case 'words.submit': return str(a.playerId) && Array.isArray(a.words) && a.words.length <= 10 && a.words.every(str)
      case 'words.config': return Number.isInteger(a.porPessoa) && Number.isInteger(a.tamanho)
      case 'duelo.jogada': return str(a.playerId) && Number.isInteger(a.v)
      case 'duelo.valor': return str(a.playerId) && Number.isFinite(a.v)
      case 'desafio.novo': return str(a.playerId) && str(a.texto) && str(a.preco) && Array.isArray(a.quem) && a.quem.length <= 2 && a.quem.every(str) && (a.hip === undefined || typeof a.hip === 'boolean') && (a.mini === undefined || (JOGOS as unknown[]).includes(a.mini))
      case 'desafio.limite': case 'desafio.numero': return str(a.playerId) && Number.isInteger(a.n)
      case 'frase.nova': return str(a.playerId) && str(a.texto) && (a.deck === 'euNunca' || a.deck === 'maisProvavel')
      case 'frase.tirar': return str(a.playerId) && Number.isInteger(a.id)
      case 'desafio.voto': return str(a.playerId) && (a.v === 0 || a.v === 1)
      case 'desafio.decidir': return a.v === 0 || a.v === 1
      case 'duelo.aposta': case 'previsao.votar': return str(a.playerId) && str(a.em)
      case 'missao.nova': return str(a.playerId) && str(a.alvo) && str(a.texto) && (a.par === undefined || str(a.par)) && (a.relampago === undefined || typeof a.relampago === 'boolean')
      case 'missao.acusar': return str(a.playerId) && str(a.alvo)
      case 'missao.escolher': return str(a.playerId) && Number.isInteger(a.o)
      case 'missao.feita': case 'missao.recusar': case 'missao.tirar': case 'previsao.tirar': return str(a.playerId) && Number.isInteger(a.id)
      case 'missao.reparei': return str(a.playerId) && (a.v === 0 || a.v === 1)
      case 'missao.decidir': return a.v === 0 || a.v === 1
      case 'missao.julgar': return str(a.playerId) && (a.quem === null || str(a.quem))
      case 'previsao.nova': return str(a.playerId) && str(a.sobre) && str(a.texto)
      case 'roda.girar': case 'desafio.votar': case 'desafio.recusar': case 'duelo.pronto': case 'duelo.recusar': case 'imp.seen': return str(a.playerId)
      default: return false
    }
  })()
  return ok ? (x as Action) : null
}
