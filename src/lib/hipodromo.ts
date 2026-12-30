/** O som da corrida: o sino da partida, o galope e o público, que cresce até à meta. Tudo feito aqui, sem ficheiros. */
export class Hipodromo {
  private saida: GainNode
  private publico: GainNode
  private filtro: BiquadFilterNode
  private ruido: AudioBuffer
  private fontes: AudioScheduledSourceNode[] = []
  private relogio: ReturnType<typeof setInterval> | undefined
  private proxima = 0
  private emocao = 0
  constructor(private c: AudioContext, destino: AudioNode = c.destination) {
    const n = c.sampleRate * 3
    this.ruido = c.createBuffer(1, n, c.sampleRate)
    const d = this.ruido.getChannelData(0)
    for (let i = 0, r = 0; i < n; i++) { r = 0.94 * r + 0.06 * (Math.random() * 2 - 1); d[i] = r * 3 }
    this.saida = c.createGain(); this.saida.connect(destino)
    this.publico = c.createGain(); this.publico.gain.value = 0
    this.filtro = c.createBiquadFilter(); this.filtro.type = 'bandpass'; this.filtro.Q.value = 0.7; this.filtro.frequency.value = 500
    this.filtro.connect(this.publico).connect(this.saida)
  }
  get ativo() { return this.relogio !== undefined }

  private sino() {
    const t = this.c.currentTime
    for (let b = 0; b < 7; b++) for (const [f, v] of [[1180, 0.12], [2790, 0.05], [4310, 0.025]]) {
      const o = this.c.createOscillator(), g = this.c.createGain(), em = t + b * 0.11
      o.frequency.value = f
      g.gain.setValueAtTime(0, em); g.gain.linearRampToValueAtTime(v, em + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, em + (b === 6 ? 1.3 : 0.3))
      o.connect(g).connect(this.saida); o.start(em); o.stop(em + 1.4)
    }
  }
  /** Uma pancada de casco na relva: grave e curta. */
  private casco(em: number, v: number, tom: number) {
    const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain()
    s.buffer = this.ruido; f.type = 'lowpass'; f.frequency.value = tom * 5
    g.gain.setValueAtTime(v, em); g.gain.exponentialRampToValueAtTime(0.0001, em + 0.09)
    s.connect(f).connect(g).connect(this.saida); s.start(em, Math.random() * 2.5, 0.1)
    const o = this.c.createOscillator(), h = this.c.createGain()
    o.frequency.setValueAtTime(tom, em); o.frequency.exponentialRampToValueAtTime(tom * 0.5, em + 0.08)
    h.gain.setValueAtTime(v * 0.7, em); h.gain.exponentialRampToValueAtTime(0.0001, em + 0.1)
    o.connect(h).connect(this.saida); o.start(em); o.stop(em + 0.11)
  }
  /** Quatro cavalos, cada um com a sua passada, para não soar a relógio. */
  private galope() {
    const t = this.c.currentTime
    if (this.proxima < t) this.proxima = t + 0.05
    while (this.proxima < t + 0.4) {
      for (let k = 0; k < 4; k++) {
        const atraso = k * 0.1 + Math.random() * 0.03, v = (k ? 0.13 : 0.26) * (0.8 + Math.random() * 0.4)
        ;[0, 0.09, 0.17].forEach((d, i) => this.casco(this.proxima + atraso + d, v * (i === 2 ? 1.2 : 0.8), 95 + k * 14 - i * 8))
      }
      this.proxima += 0.44 - 0.06 * this.emocao
    }
  }
  /** emocao de 0 (partida) a 1 (em cima da meta). */
  correr(emocao: number, partida: boolean) {
    this.emocao = emocao
    const t = this.c.currentTime
    if (!this.ativo) {
      this.saida.gain.cancelScheduledValues(t); this.saida.gain.setValueAtTime(1, t)
      this.publico.gain.cancelScheduledValues(t)
      for (const v of [1, 1.31]) {
        const s = this.c.createBufferSource(); s.buffer = this.ruido; s.loop = true; s.playbackRate.value = v
        s.connect(this.filtro); s.start(t, v); this.fontes.push(s)
      }
      // o público não é constante: ondula
      const o = this.c.createOscillator(), g = this.c.createGain()
      o.frequency.value = 0.37; g.gain.value = 0.025; o.connect(g).connect(this.publico.gain); o.start(t); this.fontes.push(o)
      if (partida) this.sino()
      this.proxima = 0
      this.relogio = setInterval(() => this.galope(), 120)
    }
    this.publico.gain.setTargetAtTime(0.07 + 0.33 * emocao ** 1.5, t, 0.5)
    this.filtro.frequency.setTargetAtTime(480 + 620 * emocao, t, 0.6)
  }
  /** Na meta: o galope acaba, o público explode e vai-se calando. */
  meta() {
    if (!this.ativo) return
    clearInterval(this.relogio); this.relogio = undefined
    const t = this.c.currentTime, g = this.publico.gain
    g.cancelScheduledValues(t); g.setTargetAtTime(0.65, t, 0.12); g.setTargetAtTime(0, t + 1.3, 0.7)
    this.filtro.frequency.setTargetAtTime(1300, t, 0.15)
    this.largar(t + 5)
  }
  parar() {
    if (this.ativo) { clearInterval(this.relogio); this.relogio = undefined }
    const t = this.c.currentTime
    this.saida.gain.setTargetAtTime(0, t, 0.08); this.publico.gain.cancelScheduledValues(t); this.publico.gain.setTargetAtTime(0, t, 0.08)
    this.largar(t + 0.5)
  }
  private largar(em: number) { for (const f of this.fontes) f.stop(em); this.fontes = [] }
}
