import type { Penaltis, Ronda, TipoDuelo } from './types'

/**
 * As contas dos minijogos. São as mesmas no telemóvel de quem joga, na TV e na versão sem 3D:
 * quem desenha só mostra o que daqui sai.
 */
export const JOGOS: TipoDuelo[] = ['penaltis', 'pistola', 'sumo', 'shot', 'braco', 'torre', 'setas', 'rolha', 'relogio', 'reflexos', 'toques']
/** Os que também são em 3D no telemóvel de quem joga. Na TV são todos. */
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

// ---------------------------------------------------------------- pistola e sumo, às rondas
export const RONDAS: Partial<Record<TipoDuelo, number>> = { pistola: 10, sumo: 8 }
export const CARREGA = 0, DISPARA = 1, DEFENDE = 2, MAX_BALAS = 3
/** No sumo a jogada é a força, de 1 a 100, ou uma destas duas. */
export const PARADO = 0, DESVIA = 101
/** Até aqui o empurrão é curto e apanha quem se desvia; a partir de CAI, quem falha vai parar ao chão. */
export const CURTO = 45, CAI = 85
export const novaRonda = (): Ronda => ({ n: 0, fase: 'escolha', escolhas: {}, balas: [0, 0], pos: 0, lances: [], ganha: null })
export const jogadaValida = (tipo: TipoDuelo, v: number, balas: number) => Number.isInteger(v) && v >= 0 && (tipo === 'pistola' ? v <= DEFENDE && (v !== DISPARA || balas > 0) : v <= DESVIA)
/** Quem não escolheu a tempo carrega a arma, ou fica parado. */
export function resolver(tipo: TipoDuelo, r: Ronda, a: number, b: number): Ronda {
  const n: Ronda = { ...r, fase: 'mostra', lances: [...r.lances, [a, b]] }
  if (tipo === 'pistola') {
    // com as três balas dispara-as todas, e nem o escudo as para
    const tiro = [a, b].map((v, i) => (v === DISPARA && r.balas[i] > 0 ? (r.balas[i] >= MAX_BALAS ? MAX_BALAS : 1) : 0)), acerta = (i: number) => tiro[i] > tiro[1 - i] && ([a, b][1 - i] !== DEFENDE || tiro[i] === MAX_BALAS)
    n.balas = [a, b].map((v, i) => (v === CARREGA ? Math.min(MAX_BALAS, r.balas[i] + 1) : r.balas[i] - tiro[i])) as [number, number]
    n.ganha = acerta(0) ? 0 : acerta(1) ? 1 : null
    return n
  }
  const empurra = (v: number) => v > PARADO && v < DESVIA
  // quanto ganha quem empurra contra quem se desviou
  const falha = (f: number) => (f < CURTO ? 35 : -Math.round(f * 0.7))
  let pos = r.pos
  if (a === DESVIA || b === DESVIA) {
    if (empurra(a)) pos += falha(a)
    if (empurra(b)) pos -= falha(b)
    if (empurra(a) && a >= CAI) n.ganha = 1
    if (empurra(b) && b >= CAI) n.ganha = 0
  } else pos += Math.round((a - b) * 0.6)
  n.pos = limita(pos, -100, 100)
  if (n.ganha === null && Math.abs(n.pos) === 100) n.ganha = n.pos > 0 ? 0 : 1
  return n
}
/** No fim das rondas do sumo ganha quem tiver mais terreno; na pistola, se ninguém acertou, é empate. */
export function fimDasRondas(tipo: TipoDuelo, r: Ronda): 0 | 1 | null | undefined {
  if (r.ganha !== null) return r.ganha
  if (r.n + 1 < RONDAS[tipo]!) return undefined
  return tipo === 'sumo' && Math.abs(r.pos) > 5 ? (r.pos > 0 ? 0 : 1) : null
}
/** O que aconteceu na última ronda, para se ler na TV e nos telemóveis. */
export function contaRonda(tipo: TipoDuelo, r: Ronda, nomes: string[]): string {
  const [a, b] = r.lances[r.lances.length - 1]
  if (tipo === 'pistola') {
    if (r.ganha !== null) return [a, b][1 - r.ganha] === DEFENDE ? `O tiro de ${nomes[r.ganha]} furou o escudo!` : `${nomes[r.ganha]} acertou!`
    if (a === DISPARA && b === DISPARA) return 'As balas chocaram!'
    if (a === DISPARA || b === DISPARA) return `${nomes[a === DISPARA ? 1 : 0]} defendeu o tiro!`
    return a === CARREGA && b === CARREGA ? 'Carregaram os dois!' : a === DEFENDE && b === DEFENDE ? 'Defenderam-se os dois!' : 'Ninguém disparou!'
  }
  if (a === DESVIA && b === DESVIA) return 'Desviaram-se os dois!'
  if (a === DESVIA || b === DESVIA) {
    const i = a === DESVIA ? 1 : 0, f = [a, b][i]
    return f === PARADO ? `${nomes[1 - i]} desviou-se para nada!` : f < CURTO ? `${nomes[i]} apanhou ${nomes[1 - i]} a desviar-se!` : f >= CAI ? `${nomes[i]} foi parar ao chão!` : `${nomes[1 - i]} desviou-se a tempo!`
  }
  return a === b ? (a ? 'Ninguém cedeu!' : 'Ninguém se mexeu!') : `${nomes[a > b ? 0 : 1]} empurrou com mais força!`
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
