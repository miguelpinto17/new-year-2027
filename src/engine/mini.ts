import type { Penaltis, TipoDuelo } from './types'

/**
 * As contas dos minijogos. São as mesmas no telemóvel de quem joga, na TV e na versão sem 3D:
 * quem desenha só mostra o que daqui sai.
 */
export const JOGOS: TipoDuelo[] = ['penaltis', 'shot', 'braco', 'torre', 'setas', 'rolha', 'relogio', 'reflexos', 'toques']
export const TEM_3D: TipoDuelo[] = ['penaltis', 'shot', 'braco', 'torre', 'setas', 'rolha']
const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** Um número entre 0 e 1, sempre o mesmo para a mesma semente. */
const acaso = (s: number) => { const x = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x) }

// ---------------------------------------------------------------- shot à beira da mesa (milímetros)
export const LANCES = 3
/** A mesa muda de tamanho em cada duelo: a força certa de ontem já não serve. */
export const mesaDe = (semente: number) => 1500 + Math.round(acaso(semente) * 900)
/** f: alturas da zona de lançamento por segundo, à velocidade a que o dedo a deixou */
export const deslize = (f: number) => Math.round(limita(f, 0.15, 6.4) * 540)
/** Quanto faltou para a borda; null se caiu. */
export const folga = (d: number, mesa: number) => (d > mesa ? null : mesa - d)

// ---------------------------------------------------------------- setas (milímetros a partir do centro do alvo)
export const SETORES = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
/** A mão treme cada vez mais. */
export function mira(t: number, n: number, semente: number): [number, number] {
  const a = acaso(semente + n) * 6.28, b = acaso(semente + n + 9) * 6.28, m = 1 + n * 0.14
  return [
    m * (92 * Math.sin(1.55 * m * t + a) + 34 * Math.sin(3.7 * t + b)),
    m * (92 * Math.sin(1.93 * m * t + b) + 34 * Math.cos(3.1 * t + a)),
  ]
}
export function pontosSeta(x: number, y: number): { pontos: number; nome: string } {
  const r = Math.hypot(x, y)
  if (r <= 7.5) return { pontos: 50, nome: 'Na mouche!' }
  if (r <= 17) return { pontos: 25, nome: 'Quase na mouche' }
  if (r > 170) return { pontos: 0, nome: 'Fora' }
  const s = SETORES[Math.floor(((Math.atan2(x, y) * 180) / Math.PI + 369) / 18) % 20]
  if (r >= 99 && r <= 107) return { pontos: 3 * s, nome: `Triplo ${s}` }
  return r >= 162 ? { pontos: 2 * s, nome: `Duplo ${s}` } : { pontos: s, nome: String(s) }
}
/** Duas coordenadas numa só jogada. */
export const juntaXY = (x: number, y: number) => (Math.round(limita(x, -400, 400)) + 400) * 1000 + Math.round(limita(y, -400, 400)) + 400
export const separaXY = (v: number): [number, number] => [Math.floor(v / 1000) - 400, (v % 1000) - 400]

// ---------------------------------------------------------------- torre de copos (milímetros)
export const TORRE_MS = 25_000
export const MAX_COPOS = 30
/** Desvio a partir do qual o copo não se aguenta no de baixo. */
export const TOMBA = 42
export const balanco = (t: number, n: number) => Math.round(135 * Math.sin(t * (2.1 + n * 0.16) + (n % 2 ? Math.PI : 0) - Math.PI / 2))
export function torre(js: number[]): { copos: number; erro: number; caiu: boolean } {
  let copos = 0, erro = 0
  for (let i = 0; i < js.length; i++) {
    const d = Math.abs(js[i] - (i ? js[i - 1] : 0))
    // o primeiro assenta na mesa, onde quer que caia
    if (i && d > TOMBA) return { copos, erro, caiu: true }
    copos++; erro += i ? d : 0
  }
  return { copos, erro, caiu: false }
}

// ---------------------------------------------------------------- rolha de champanhe (0 a 100 de pressão)
/** Segundos com o dedo no ecrã. Sobe devagar e depois dispara. */
export const pressao = (t: number) => limita(100 * (t / 6.5) ** 1.35, 0, 100)
/** Igual para os dois, para ser justo; ninguém o sabe antes de rebentar. */
export const limiteRolha = (semente: number) => 38 + acaso(semente + 3) * 60

// ---------------------------------------------------------------- braço de ferro
export const BRACO_MS = 15_000
/** Vantagem que chega para deitar o braço do outro na mesa. */
export const DEITA = 70
/** Onde está o ponteiro, de -1 a 1; a força faz-se ao meio. */
export const ponteiro = (t: number) => Math.sin(t * (3.4 + t * 0.09))
export const forca = (p: number) => (Math.abs(p) < 0.17 ? 12 : Math.abs(p) < 0.42 ? 5 : -5)

// ---------------------------------------------------------------- penáltis
export const REMATES = 3
const MAX_REMATES = 10
export const novosPenaltis = (): Penaltis => ({ n: 0, fase: 'escolha', escolhas: {}, golos: [0, 0], lances: [] })
/** Só acaba antes do fim quando o outro já não consegue apanhar. */
export function penaltisAcabados({ n, golos: [a, b] }: Penaltis) {
  if (n >= 2 * REMATES) return n % 2 === 0 && (a !== b || n >= MAX_REMATES)
  const faltaA = REMATES - Math.ceil(n / 2), faltaB = REMATES - Math.floor(n / 2)
  return a > b + faltaB || b > a + faltaA
}

/** O valor que fica no marcador, a partir das jogadas; undefined para quem não chegou a jogar. */
export function valorDe(tipo: TipoDuelo, js: number[] | undefined, semente: number): number | undefined {
  if (!js?.length) return undefined
  if (tipo === 'shot') { const f = js.map(d => folga(d, mesaDe(semente))).filter(x => x !== null); return f.length ? Math.min(...f) : -1 }
  if (tipo === 'setas') return js.reduce((s, v) => s + pontosSeta(...separaXY(v)).pontos, 0)
  if (tipo === 'torre') { const { copos, erro } = torre(js); return copos * 10_000 - Math.min(9999, erro) }
  return undefined
}
export const coposDe = (v: number) => Math.ceil(v / 10_000)
/** Já não tem mais jogadas para fazer. */
export function esgotou(tipo: TipoDuelo, js: number[] | undefined): boolean {
  if (tipo === 'shot' || tipo === 'setas') return (js?.length ?? 0) >= LANCES
  return tipo === 'torre' && !!js && (torre(js).caiu || js.length >= MAX_COPOS)
}
