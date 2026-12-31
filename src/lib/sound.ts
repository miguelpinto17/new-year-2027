import { Arena, type Ambiente } from './ambiente'
import { Hipodromo } from './hipodromo'
import { Musica, type Clima } from './musica'

let ctx: AudioContext | null = null
let musica: Musica | null = null
let hipodromo: Hipodromo | null = null
let arena: Arena | null = null
let efeitos: GainNode | null = null
let volume: 0 | 1 | 2 = 1
let ligado = true

export const setSom = (on: boolean) => { ligado = on }
const VOLUME_EFEITOS = [0.4, 1, 1.9]
export const setEfeitos = (v: 0 | 1 | 2) => { volume = v; if (ctx && efeitos) efeitos.gain.setTargetAtTime(VOLUME_EFEITOS[v], ctx.currentTime, 0.03) }
/** Todos os efeitos passam por aqui: um volume só deles e um limite, para o mais alto não distorcer. */
function mesa(c: AudioContext) {
  if (!efeitos) {
    const l = c.createDynamicsCompressor()
    l.threshold.value = -8; l.knee.value = 6; l.ratio.value = 14; l.attack.value = 0.002; l.release.value = 0.15
    efeitos = c.createGain(); efeitos.gain.value = VOLUME_EFEITOS[volume]
    efeitos.connect(l).connect(c.destination)
  }
  return efeitos
}
export const somPronto = () => ctx?.state === 'running'

/** Os browsers só deixam tocar som depois de um toque ou tecla. */
export function acordarSom() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume()
  } catch { /* sem áudio neste aparelho */ }
}

/** Sem toque nenhum ainda não há som: fica para a próxima vez que se pedir. */
export function porMusica(c: Clima) {
  if (!ctx || ctx.state !== 'running') return
  musica ??= new Musica(ctx)
  musica.por(c)
}
export const calarMusica = () => musica?.parar()
export const outraMusica = () => musica?.seguinte()

/** O ambiente da corrida; emocao vai de 0 a 1 e null cala tudo. */
export function porCorrida(emocao: number | null, partida = false) {
  if (emocao === null || !ligado) { if (hipodromo?.ativo) hipodromo.parar(); return }
  if (!ctx || ctx.state !== 'running') return
  hipodromo ??= new Hipodromo(ctx, mesa(ctx))
  hipodromo.correr(emocao, partida)
}
export const cortarMeta = () => hipodromo?.meta()
export const proximasMusicas = () => musica?.proximas() ?? []

const naArena = () => (ctx && ctx.state === 'running' && ligado ? (arena ??= new Arena(ctx, mesa(ctx))) : null)
/** O ambiente da corda, da ponte e da luz; null cala tudo. */
export function porAmbiente(x: Ambiente | null) { if (x && ligado) naArena()?.por(x); else arena?.parar() }
export const estalar = (ms: number) => naArena()?.estalar(ms / 1000)
/** Sons que têm de se ouvir por cima da música. */
const FORTES: Partial<Record<string, number>> = { bum: 1.4, trava: 0.6, queda: 0.8, alarme: 1.3, vitoria: 1.2, errado: 0.5, certo: 0.4, vitoriaRonda: 0.7, vitoriaDuelo: 1.2, vitoriaTorneio: 3.4, vidro: 0.6, entrada: 0.8, badalada: 2 }

function nota(freq: number, em: number, dura: number, tipo: OscillatorType = 'sine', vol = 0.2, ate?: number) {
  if (!ctx) return
  const t = ctx.currentTime + em
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = tipo
  o.frequency.setValueAtTime(freq, t)
  if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dura)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  o.connect(g).connect(mesa(ctx))
  o.start(t)
  o.stop(t + dura + 0.02)
}

/** Sopro de ruído que vai de uma frequência a outra: explosões, travagens, coisas a passar. */
function sopro(de: number, ate: number, dura: number, vol: number, tipo: BiquadFilterType = 'lowpass', em = 0) {
  if (!ctx) return
  const t = ctx.currentTime + em, n = Math.ceil(ctx.sampleRate * dura), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = b; f.type = tipo; f.Q.value = tipo === 'bandpass' ? 3 : 0.7
  f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(ate, t + dura)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  s.connect(f).connect(g).connect(mesa(ctx)); s.start(t)
}

let rufar: { s: AudioBufferSourceNode; g: GainNode } | null = null
/** Rufo de tambor que cresce até ao resultado. Se o resultado chegar antes, cala-se logo. */
export function rufo(dura: number) {
  if (!ligado || !ctx || ctx.state !== 'running') return
  calarRufo()
  const n = Math.ceil(ctx.sampleRate * dura), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), passo = ctx.sampleRate / 24
  for (let i = 0; i < n; i++) { const k = (i % passo) / passo; d[i] = ((Math.random() * 2 - 1) * 0.6 + Math.sin((i / ctx.sampleRate) * 1130) * 0.5) * Math.exp(-k * 4) * (0.25 + 0.75 * (i / n) ** 1.5) }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = 2400; g.gain.value = 0.5
  s.connect(f).connect(g).connect(mesa(ctx)); s.start()
  musica?.baixar(dura)
  const este = { s, g }; rufar = este; s.onended = () => { if (rufar === este) rufar = null }
}
export function calarRufo() {
  if (!rufar || !ctx) return
  rufar.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); rufar.s.stop(ctx.currentTime + 0.12); rufar = null
}
const prato = (em: number, vol = 0.22) => sopro(9000, 3500, 1.1, vol, 'highpass', em)

const sons = {
  bum: () => { sopro(2600, 60, 1.5, 0.9); sopro(6000, 900, 0.16, 0.4, 'highpass'); nota(110, 0, 0.9, 'sine', 0.6, 28); nota(62, 0.05, 1.1, 'triangle', 0.35, 30) },
  atira: () => { sopro(500, 2200, 0.24, 0.3, 'bandpass'); nota(300, 0, 0.16, 'triangle', 0.14, 760) },
  trava: () => { sopro(3200, 280, 0.42, 0.55, 'bandpass'); nota(620, 0, 0.36, 'sawtooth', 0.12, 90); nota(880, 0.42, 0.3, 'square', 0.1) },
  zum: () => { sopro(420, 1700, 0.17, 0.26, 'bandpass'); sopro(1700, 360, 0.2, 0.26, 'bandpass', 0.17); nota(140, 0.05, 0.24, 'sawtooth', 0.05, 90) },
  choque: () => { for (let i = 0; i < 7; i++) nota(90 + ((i * 397) % 900), i * 0.035, 0.05, 'square', 0.12, 60); sopro(5000, 1500, 0.28, 0.2, 'highpass') },
  queda: () => { sopro(900, 70, 0.7, 0.6); nota(1100, 0.1, 1.1, 'sine', 0.12, 170); nota(90, 0, 0.4, 'sine', 0.4, 36) },
  clique: () => nota(700, 0, 0.05, 'triangle', 0.12),
  carta: () => { nota(320, 0, 0.09, 'triangle', 0.18, 620); nota(900, 0.07, 0.07, 'sine', 0.1) },
  tique: () => nota(1100, 0, 0.05, 'square', 0.06),
  certo: () => { nota(660, 0, 0.12, 'triangle', 0.22); nota(990, 0.1, 0.22, 'triangle', 0.22) },
  passa: () => nota(420, 0, 0.12, 'sine', 0.15, 260),
  alarme: () => [0, 0.32, 0.64, 0.96].forEach(t => { nota(520, t, 0.16, 'square', 0.12, 780); nota(780, t + 0.16, 0.16, 'square', 0.12, 520) }),
  errado: () => { nota(170, 0, 0.35, 'sawtooth', 0.16, 110) },
  batida: () => { nota(150, 0, 0.16, 'sine', 0.5, 45); nota(1800, 0, 0.03, 'square', 0.03); naArena()?.esforco() },
  espanto: () => naArena()?.espanto(),
  aplauso: () => naArena()?.aplauso(),
  vidro: () => { nota(90, 0, 0.4, 'sawtooth', 0.2, 40); for (let i = 0; i < 16; i++) nota(2200 + ((i * 737) % 3100), i * 0.035, 0.12, 'triangle', 0.09, 1200 + ((i * 311) % 900)) },
  verde: () => { nota(523, 0, 0.09, 'square', 0.1); nota(784, 0.09, 0.16, 'square', 0.1) },
  vermelha: () => { nota(220, 0, 0.45, 'sawtooth', 0.2, 180); nota(233, 0, 0.45, 'square', 0.1, 190) },
  ficha: () => { nota(1200, 0, 0.05, 'triangle', 0.16, 700); nota(180, 0.02, 0.08, 'sine', 0.25, 90) },
  vitoria: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.13, i === 3 ? 0.6 : 0.18, 'triangle', 0.24)),
  vitoriaRonda: () => { [659, 880].forEach((f, i) => nota(f, i * 0.12, i ? 0.4 : 0.14, 'triangle', 0.24)) },
  // dois socos e um golpe de metais
  vitoriaDuelo: () => {
    for (const t of [0, 0.17]) { sopro(1800, 90, 0.2, 0.5, 'lowpass', t); nota(120, t, 0.22, 'sine', 0.5, 45) }
    ;[392, 494, 587, 784].forEach(f => nota(f, 0.38, 0.75, 'sawtooth', 0.07)); nota(196, 0.38, 0.75, 'triangle', 0.25); prato(0.38)
  },
  // a fanfarra é só para quem ganha o torneio
  vitoriaTorneio: () => {
    ;[[392, 0, 0.14], [392, 0.17, 0.14], [392, 0.34, 0.14], [523, 0.51, 0.5], [466, 1.05, 0.2], [523, 1.3, 0.2], [659, 1.55, 0.25], [784, 1.85, 1.5]].forEach(([f, t, d]) => { nota(f, t, d, 'sawtooth', 0.08); nota(f / 2, t, d, 'triangle', 0.2); nota(f * 1.26, t, d, 'triangle', 0.1) })
    for (const t of [0.51, 1.85]) { nota(80, t, 0.7, 'sine', 0.5, 42); prato(t, 0.28) }
    for (let i = 0; i < 10; i++) nota(1568 + (i % 4) * 262, 2 + i * 0.11, 0.25, 'square', 0.03)
  },
  entrada: () => { [392, 523, 659].forEach((f, i) => nota(f, i * 0.09, 0.14, 'square', 0.08)); nota(784, 0.3, 0.5, 'triangle', 0.24); nota(1568, 0.3, 0.4, 'sine', 0.08) },
  badalada: () => [220, 440, 554, 660].forEach((f, i) => nota(f, 0, 2.2 - i * 0.35, 'sine', 0.26 / (i + 1))),
  meiaNoite: () => {
    ;[523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => nota(f, i * 0.16, 0.4, 'triangle', 0.24))
    for (let i = 0; i < 14; i++) nota(1600 + (i % 5) * 300, 1 + i * 0.14, 0.3, 'square', 0.04, 200)
  },
}
export type Som = keyof typeof sons
export function tocar(s: Som) { if (!ligado || !ctx) return; if (FORTES[s]) musica?.baixar(FORTES[s]); sons[s]() }
