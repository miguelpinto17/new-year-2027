let ctx: AudioContext | null = null
let ligado = true

export const setSom = (on: boolean) => { ligado = on }
export const somPronto = () => ctx?.state === 'running'

/** Os browsers só deixam tocar som depois de um toque ou tecla. */
export function acordarSom() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume()
  } catch { /* sem áudio neste aparelho */ }
}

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
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + dura + 0.02)
}

const sons = {
  clique: () => nota(700, 0, 0.05, 'triangle', 0.12),
  carta: () => { nota(320, 0, 0.09, 'triangle', 0.18, 620); nota(900, 0.07, 0.07, 'sine', 0.1) },
  tique: () => nota(1100, 0, 0.05, 'square', 0.06),
  certo: () => { nota(660, 0, 0.12, 'triangle', 0.22); nota(990, 0.1, 0.22, 'triangle', 0.22) },
  passa: () => nota(420, 0, 0.12, 'sine', 0.15, 260),
  alarme: () => [0, 0.32, 0.64, 0.96].forEach(t => { nota(520, t, 0.16, 'square', 0.12, 780); nota(780, t + 0.16, 0.16, 'square', 0.12, 520) }),
  errado: () => { nota(170, 0, 0.35, 'sawtooth', 0.16, 110) },
  // três passadas de galope, até à carta seguinte
  casco: () => [0, 0.37, 0.74].forEach(t => [0, 0.09, 0.18].forEach((d, i) => nota(200 - i * 25, t + d, 0.05, 'triangle', 0.2))),
  vitoria: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.13, i === 3 ? 0.6 : 0.18, 'triangle', 0.24)),
  badalada: () => [220, 440, 554, 660].forEach((f, i) => nota(f, 0, 2.2 - i * 0.35, 'sine', 0.26 / (i + 1))),
  meiaNoite: () => {
    ;[523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => nota(f, i * 0.16, 0.4, 'triangle', 0.24))
    for (let i = 0; i < 14; i++) nota(1600 + (i % 5) * 300, 1 + i * 0.14, 0.3, 'square', 0.04, 200)
  },
}
export type Som = keyof typeof sons
export function tocar(s: Som) { if (ligado && ctx) sons[s]() }
