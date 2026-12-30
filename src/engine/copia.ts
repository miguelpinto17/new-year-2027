import { lerAspeto } from './aspeto'
import { initial } from './reducer'
import type { Player, State } from './types'

const TIPO = 'nye-party-hub'
/** O que só faz sentido no momento, ou que é segredo do computador, fica de fora. */
export interface Copia { tipo: typeof TIPO; quando: string; room: string; state: State }

/** Um jogo a meio não se guarda: do outro lado começa-se pelo grupo, com tudo o que já se ganhou. */
const parar = (s: State): State => ({ ...s, screen: 'lobby', game: null, timer: null, vote: null, cena: null, duelo: null, desafio: null, aviso: null, fora: [], torneio: s.torneio && { ...s.torneio, aDecorrer: false } })
export const fazerCopia = (room: string, s: State, quando: string): string => JSON.stringify({ tipo: TIPO, quando, room, state: parar(s) } satisfies Copia)

const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const texto = (x: unknown, max: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= max
const feitio = (x: unknown) => (Array.isArray(x) ? 'lista' : x === null ? 'nada' : typeof x)

/** null se o ficheiro não for uma cópia desta aplicação. O que vier estragado volta ao valor inicial. */
export function lerCopia(t: string): { room: string; state: State } | null {
  let x: unknown
  try { x = JSON.parse(t) } catch { return null }
  if (!obj(x) || x.tipo !== TIPO || !texto(x.room, 4) || !/^[A-Z0-9]{4}$/.test(x.room) || !obj(x.state)) return null
  const veio = x.state, base = initial()
  if (!Array.isArray(veio.players) || veio.players.length > 20) return null
  const players: Player[] = []
  for (const p of veio.players as unknown[]) {
    if (!obj(p) || !texto(p.id, 60) || !texto(p.name, 16) || !texto(p.avatar, 16)) return null
    const aspeto = lerAspeto(p.aspeto)
    players.push({ id: p.id, name: p.name, avatar: p.avatar, ...(aspeto ? { aspeto } : {}) })
  }
  const s = { ...base } as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(base)) if (v !== null && feitio(veio[k]) === feitio(v)) s[k] = veio[k]
  const tor = veio.torneio
  if (obj(tor) && obj(tor.vitorias) && Number.isInteger(tor.alvo) && Array.isArray(tor.feitos)) s.torneio = tor
  return { room: x.room, state: parar({ ...(s as unknown as State), players }) }
}
