/** O que se ouve por trás de cada jogo 3D, de 0 a 1. passos são as passadas por segundo. */
export interface Ambiente { publico: number; vento: number; suspense: number; coracao: number; passos: number }

/** Público, vento, passos e batidas de coração, tudo feito aqui, sem ficheiros. */
export class Arena {
  private ruido: AudioBuffer
  private publico: GainNode
  private vento: GainNode
  private suspense: GainNode
  private saida: GainNode
  private fontes: AudioScheduledSourceNode[] = []
  private relogio: ReturnType<typeof setInterval> | undefined
  private x: Ambiente = { publico: 0, vento: 0, suspense: 0, coracao: 0, passos: 0 }
  private bate = 0
  private pisa = 0
  constructor(private c: AudioContext, private destino: AudioNode) {
    const n = c.sampleRate * 3
    this.ruido = c.createBuffer(1, n, c.sampleRate)
    const d = this.ruido.getChannelData(0)
    for (let i = 0, r = 0; i < n; i++) { r = 0.94 * r + 0.06 * (Math.random() * 2 - 1); d[i] = r * 3 }
    this.saida = c.createGain(); this.saida.connect(destino)
    const via = () => { const g = c.createGain(); g.gain.value = 0; g.connect(this.saida); return g }
    this.publico = via(); this.vento = via(); this.suspense = via()
  }
  get ativo() { return this.relogio !== undefined }

  private ligar() {
    const c = this.c, t = c.currentTime
    const guarda = <T extends AudioScheduledSourceNode>(f: T) => { this.fontes.push(f); f.start(t); return f }
    const chiado = (freq: number, q: number, v: number, para: AudioNode) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter()
      s.buffer = this.ruido; s.loop = true; s.playbackRate.value = v; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
      guarda(s).connect(f).connect(para); return f
    }
    const ondula = (hz: number, quanto: number, alvo: AudioParam) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = quanto; guarda(o).connect(g).connect(alvo) }
    chiado(620, 0.7, 1, this.publico); chiado(950, 0.9, 1.27, this.publico)
    const v = chiado(330, 2.2, 0.8, this.vento), w = chiado(560, 5, 1.13, this.vento)
    ondula(0.13, 150, v.frequency); ondula(0.21, 210, w.frequency)
    for (const f of [55, 58.3, 82.4]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; guarda(o).connect(this.suspense) }
    this.bate = this.pisa = 0
    this.relogio = setInterval(() => this.marcar(), 100)
  }
  private sopro(em: number, dura: number, v: number, freq: number, tipo: BiquadFilterType = 'bandpass', ate = freq, q = 1) {
    const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain()
    s.buffer = this.ruido; s.loop = true; f.type = tipo; f.Q.value = q
    f.frequency.setValueAtTime(freq, em); f.frequency.exponentialRampToValueAtTime(ate, em + dura)
    g.gain.setValueAtTime(0.0001, em); g.gain.exponentialRampToValueAtTime(v, em + Math.min(0.06, dura * 0.15)); g.gain.exponentialRampToValueAtTime(0.0001, em + dura)
    s.connect(f).connect(g).connect(this.destino); s.start(em, Math.random() * 2); s.stop(em + dura + 0.02)
  }
  private baque(em: number, freq: number, v: number, dura: number) {
    const o = this.c.createOscillator(), g = this.c.createGain()
    o.frequency.setValueAtTime(freq, em); o.frequency.exponentialRampToValueAtTime(freq * 0.55, em + dura)
    g.gain.setValueAtTime(0.0001, em); g.gain.exponentialRampToValueAtTime(v, em + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, em + dura)
    o.connect(g).connect(this.saida); o.start(em); o.stop(em + dura + 0.02)
  }
  private marcar() {
    const t = this.c.currentTime, { coracao, passos } = this.x
    if (coracao > 0) {
      if (this.bate < t) this.bate = t + 0.03
      for (; this.bate < t + 0.2; this.bate += 1.05 - 0.5 * coracao) { const v = 0.2 + 0.25 * coracao; this.baque(this.bate, 72, v, 0.13); this.baque(this.bate + 0.2, 60, v * 0.7, 0.15) }
    }
    if (passos > 0) {
      if (this.pisa < t) this.pisa = t + 0.02
      for (; this.pisa < t + 0.2; this.pisa += (0.6 + Math.random() * 0.8) / passos) this.sopro(this.pisa, 0.07, 0.12 + Math.random() * 0.12, 260 + Math.random() * 260, 'lowpass')
    }
  }
  por(x: Ambiente | null) {
    if (!x) return this.parar()
    const t = this.c.currentTime
    if (!this.ativo) { this.saida.gain.cancelScheduledValues(t); this.saida.gain.setValueAtTime(1, t); this.ligar() }
    this.x = x
    this.publico.gain.setTargetAtTime(0.4 * x.publico, t, 0.3)
    this.vento.gain.setTargetAtTime(0.5 * x.vento, t, 0.5)
    this.suspense.gain.setTargetAtTime(0.07 * x.suspense, t, 0.15)
  }
  parar() {
    if (!this.ativo) return
    clearInterval(this.relogio); this.relogio = undefined
    const t = this.c.currentTime
    this.saida.gain.setTargetAtTime(0, t, 0.12)
    for (const g of [this.publico, this.vento, this.suspense]) g.gain.setTargetAtTime(0, t, 0.12)
    for (const f of this.fontes) f.stop(t + 0.7)
    this.fontes = []
  }
  /** Toda a gente a puxar ao mesmo tempo, e a corda a ranger. */
  esforco() {
    const t = this.c.currentTime + 0.05
    for (const [f, v] of [[98, 0.05], [117, 0.045], [139, 0.035], [165, 0.025]]) {
      const o = this.c.createOscillator(), b = this.c.createBiquadFilter(), g = this.c.createGain(), k = f * (0.96 + Math.random() * 0.08)
      o.type = 'sawtooth'; o.frequency.setValueAtTime(k * 1.12, t); o.frequency.exponentialRampToValueAtTime(k * 0.85, t + 0.26)
      b.type = 'bandpass'; b.frequency.value = 520; b.Q.value = 1.6
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 2.2, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
      o.connect(b).connect(g).connect(this.destino); o.start(t); o.stop(t + 0.3)
    }
    this.sopro(t + 0.08, 0.2, 0.07, 1500, 'bandpass', 2100, 9)
  }
  /** O vidro a rachar: estalidos cada vez mais juntos durante uns segundos. */
  estalar(dura: number) {
    const t = this.c.currentTime
    for (let i = 0; i < 16; i++) this.sopro(t + dura * (i / 16) ** 0.6, 0.035, 0.1 + 0.02 * i, 2600 + Math.random() * 2600, 'bandpass', 1800, 4)
  }
  /** O espanto do público quando alguém cai, ou a vitória. */
  espanto() { const t = this.c.currentTime; this.sopro(t + 0.15, 1.3, 0.5, 1050, 'bandpass', 420, 1.4) }
  aplauso() { const t = this.c.currentTime; this.sopro(t, 3.2, 0.5, 1000, 'bandpass', 1300, 0.6); for (let i = 0; i < 90; i++) this.sopro(t + Math.random() * 2.8, 0.03, 0.12, 1500 + Math.random() * 1500, 'bandpass', 1400, 1) }
}
