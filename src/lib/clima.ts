import { META_LUZ } from '../engine/grupo'
import { paused, PISTA, timeLeft } from '../engine/reducer'
import type { Pub } from '../engine/views'
import type { Clima } from './musica'

const VOLUME = [0, 0.13, 0.3]
/** Quanto já se percorreu do troço entre a e b, de 0 a 1. */
const entre = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)))

/** Que música pede o que está na TV. falta são os milissegundos até à meia-noite. */
export function climaDe(p: Pub, agora: number, falta: number): Clima {
  const silencio: Clima = { ambiente: 'silencio', tensao: 0, volume: 0 }
  // a meia-noite tem as suas badaladas
  if (!p.som || !p.musica || (falta < 60_000 && falta > -20_000)) return silencio
  const v = VOLUME[p.musica], g = p.game
  const festa = (tensao = 0, x = 1): Clima => ({ ambiente: 'festa', tensao, volume: v * x })
  const tenso = (tensao: number, x = 1): Clima => ({ ambiente: 'tensao', tensao, volume: v * x })
  if (paused(p)) return festa(0, 0.45)
  /** os últimos dez segundos de qualquer relógio */
  const fim = p.timer ? entre(10_000 - timeLeft(p.timer, agora), 0, 9000) : 0

  if (p.cena) return p.cena.kind === 'roda' ? (p.cena.fase === 'gira' ? tenso(0.9) : festa(0.4)) : p.cena.kind === 'tabela' ? festa(0.7) : p.cena.fase === 'fim' ? festa(0.4) : tenso(0.5, 0.7)
  if (p.desafio) return p.desafio.fase === 'contagem' ? tenso(1) : p.desafio.fase === 'fim' ? festa(0.6) : tenso(0.35, 0.7)
  if (p.duelo) {
    const d = p.duelo
    if (d.fase === 'fim') return festa(1)
    // nos reflexos e no relógio, concentração
    if (d.fase === 'jogo') return d.tipo === 'relogio' || d.tipo === 'reflexos' ? tenso(0.15, 0.5) : tenso(d.pen ? 0.55 + entre(d.pen.n, 2, 6) * 0.45 : 0.6 + fim * 0.4)
    return tenso(d.fase === 'contagem' ? 0.7 : 0.35)
  }
  if (!g) return festa(p.screen === 'lobby' ? 0.15 : 0.3)
  // no torneio, a tensão sobe quando alguém está a uma vitória do fim
  const t = p.torneio, quase = t && Math.max(0, ...Object.values(t.vitorias)) >= t.alvo - 1 && t.n > 0
  const mais = (c: Clima): Clima => (quase && t.aDecorrer ? { ...c, tensao: Math.min(1, c.tensao + 0.2) } : c)
  switch (g.kind) {
    case 'cavalos': return g.phase === 'corrida' ? mais(tenso(0.35 + 0.65 * entre(Math.max(...g.pos), PISTA * 0.35, PISTA - 2))) : festa(g.phase === 'fim' ? 1 : 0.4)
    // o ritmo da corda é o próprio jogo: outra música por cima baralhava toda a gente
    case 'corda': return g.phase === 'jogo' || g.phase === 'contagem' ? silencio : festa(g.phase === 'fim' ? 1 : 0.4)
    // na luz vermelha cala-se tudo
    case 'luz': return g.phase === 'jogo' ? (g.luz === 'vermelha' ? silencio : mais(festa(0.35 + 0.65 * entre(Math.max(0, ...Object.values(g.pos)), META_LUZ * 0.4, META_LUZ * 0.9)))) : festa(g.phase === 'fim' ? 1 : 0.4)
    case 'ponte': return g.phase === 'escolha' || g.phase === 'salto' ? mais(tenso(0.35 + 0.5 * (1 - entre(g.vivos.length, 2, Math.max(3, g.ids.length))) + (g.phase === 'salto' ? 0.15 : fim * 0.15))) : festa(g.phase === 'fim' ? 1 : 0.4)
    case 'quiz': return g.phase === 'pergunta' || g.phase === 'ler' ? mais(tenso(0.25 + 0.35 * entre(g.n, 0, g.total - 1) + fim * 0.4, 0.8)) : festa(g.phase === 'fim' ? 1 : 0.35, 0.8)
    case 'conhecer': return g.phase === 'pergunta' ? tenso(0.3 + fim * 0.4, 0.7) : festa(g.phase === 'fim' || g.phase === 'ronda' ? 0.8 : 0.25, 0.7)
    case 'impostor': return g.phase === 'revelado' ? festa(0.6, 0.6) : tenso(g.phase === 'apontar' ? 0.6 : 0.2 + fim * 0.5, 0.45)
    // aqui é preciso ouvir quem fala
    case 'palavras': return g.phase === 'turno' ? tenso(0.2 + fim * 0.7, 0.4) : festa(g.phase === 'fim' ? 1 : 0.3, 0.7)
    case 'premios': return g.n > g.total ? festa(0.6) : g.n === g.total ? festa(1) : festa(0.4, 0.6)
    case 'torneio': return g.phase === 'fim' ? festa(1) : quase ? tenso(0.6) : festa(0.5)
    case 'previsoes': return festa(0.1, 0.5)
    default: return g.kind === 'card' && g.deck === 'maisProvavel' && !g.revealed && p.timer ? tenso(0.8) : festa(0.15, 0.55)
  }
}
