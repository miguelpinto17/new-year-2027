/**
 * A música de fundo é composta aqui, nota a nota: não se descarrega nada e pode mudar com o jogo.
 * tensao vai de 0 a 1: quanto mais alta, mais depressa, mais brilho e mais instrumentos.
 */
export type Ambiente = 'festa' | 'tensao' | 'silencio'
export interface Clima { ambiente: Ambiente; tensao: number; /** 0 a 1; baixa quando é preciso ouvir as pessoas */ volume: number }

const PASSOS = 16
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12)
// quatro acordes por volta: alegres na festa, sempre por resolver na tensão
const ACORDES: Record<'festa' | 'tensao', { baixo: number; notas: number[] }[]> = {
  festa: [{ baixo: 41, notas: [60, 65, 69] }, { baixo: 43, notas: [59, 62, 67] }, { baixo: 45, notas: [60, 64, 69] }, { baixo: 36, notas: [60, 64, 67] }],
  tensao: [{ baixo: 45, notas: [57, 60, 64] }, { baixo: 45, notas: [57, 60, 65] }, { baixo: 46, notas: [58, 62, 65] }, { baixo: 44, notas: [56, 59, 64] }],
}
const BAIXO = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0]
const TOQUES = [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1]
const MELODIA = [2, -1, 1, 2, -1, 0, 2, -1, 1, -1, 2, 1, -1, 0, 1, -1]

export class Musica {
  private saida: GainNode
  private filtro: BiquadFilterNode
  private eco: DelayNode
  private ruido: AudioBuffer
  private passo = 0
  private quando = 0
  private relogio: ReturnType<typeof setInterval> | undefined
  private clima: Clima = { ambiente: 'silencio', tensao: 0, volume: 0 }
  /** a tensão que se ouve, sempre a caminho da pedida */
  private agora = 0
  private modo: 'festa' | 'tensao' = 'festa'

  constructor(private c: BaseAudioContext, destino: AudioNode = c.destination) {
    const aperta = c.createDynamicsCompressor()
    this.saida = c.createGain(); this.saida.gain.value = 0
    this.filtro = c.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 900
    this.eco = c.createDelay(1); this.eco.delayTime.value = 0.38
    const volta = c.createGain(); volta.gain.value = 0.32
    this.eco.connect(volta).connect(this.eco); this.eco.connect(this.filtro)
    this.filtro.connect(aperta).connect(this.saida).connect(destino)
    this.ruido = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate)
    const d = this.ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }

  por(x: Clima) {
    this.clima = x
    const t = this.c.currentTime
    this.saida.gain.cancelScheduledValues(t); this.saida.gain.setTargetAtTime(x.ambiente === 'silencio' ? 0 : x.volume, t, x.ambiente === 'silencio' ? 0.12 : 0.5)
  }
  /** Um som importante passa por cima da música. */
  baixar(s = 0.9) {
    if (this.clima.ambiente === 'silencio') return
    const g = this.saida.gain, t = this.c.currentTime
    g.cancelScheduledValues(t); g.setTargetAtTime(this.clima.volume * 0.3, t, 0.04); g.setTargetAtTime(this.clima.volume, t + s, 0.35)
  }
  tocar() { if (this.relogio === undefined) { this.quando = this.c.currentTime + 0.05; this.relogio = setInterval(() => this.encher(this.c.currentTime + 0.25), 60) } }
  parar() { clearInterval(this.relogio); this.relogio = undefined; this.saida.gain.setTargetAtTime(0, this.c.currentTime, 0.1) }

  /** Escreve as notas até este instante. */
  encher(ate: number) {
    // o separador esteve parado: não se tocam de uma vez as notas em atraso
    if (this.quando < this.c.currentTime - 0.3) this.quando = this.c.currentTime + 0.05
    while (this.quando < ate) {
      if (this.clima.ambiente !== 'silencio') {
        this.agora += (this.clima.tensao - this.agora) * 0.12
        // só muda de acordes no início do compasso
        if (this.passo % PASSOS === 0) this.modo = this.clima.ambiente
        this.nota(this.passo, this.quando)
      }
      this.quando += 60 / this.bpm() / 4
      this.passo = (this.passo + 1) % (PASSOS * 8)
    }
  }
  private bpm() { return 108 + this.agora * 26 }

  private nota(p: number, t: number) {
    const i = p % PASSOS, compasso = Math.floor(p / PASSOS), k = this.agora, a = ACORDES[this.modo][compasso % 4], tenso = this.modo === 'tensao'
    this.filtro.frequency.setTargetAtTime(900 + k * k * 5200 + (tenso ? 300 : 700), t, 0.2)
    // bateria: bombo certinho, palmas ao 2 e ao 4, pratos que entram com a tensão
    if (i % 4 === 0) this.bombo(t, 0.55 + k * 0.25)
    if (tenso && k > 0.55 && i % 4 === 3) this.bombo(t, 0.28)
    if (!tenso && (i === 4 || i === 12)) this.sopro(t, 0.13, 0.16, 1700)
    if (i % 2 === 0 && (i % 4 === 2 || k > 0.35)) this.sopro(t, 0.035, 0.05 + k * 0.05, 7000)
    // rufo a crescer no último compasso, só quando está mesmo quase
    if (k > 0.8 && compasso % 4 === 3) this.sopro(t, 0.06, 0.05 + 0.13 * (i / PASSOS), 2400)
    if (tenso ? i % 2 === 0 : BAIXO[i]) this.som(midi(a.baixo + (tenso && k > 0.6 && i % 8 === 6 ? 12 : 0)), t, tenso ? 0.13 : 0.2, 'sawtooth', 0.2)
    if (i === 0) for (const n of a.notas) this.manta(midi(n), t, (60 / this.bpm()) * 4)
    if (!tenso && TOQUES[i]) for (const n of a.notas) this.som(midi(n + 12), t, 0.11, 'square', 0.028)
    const m = MELODIA[(i + compasso * 3) % PASSOS]
    if (m >= 0 && (tenso ? k > 0.4 : compasso >= 4 || k > 0.3)) this.som(midi(a.notas[m] + (tenso ? 12 : 24)), t, 0.16, 'triangle', tenso ? 0.05 + k * 0.03 : 0.05, true)
  }
  private som(f: number, t: number, dura: number, tipo: OscillatorType, vol: number, eco = false) {
    const o = this.c.createOscillator(), g = this.c.createGain()
    o.type = tipo; o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
    o.connect(g).connect(this.filtro); if (eco) g.connect(this.eco)
    o.start(t); o.stop(t + dura + 0.02)
  }
  private manta(f: number, t: number, dura: number) {
    for (const d of [-7, 7]) {
      const o = this.c.createOscillator(), g = this.c.createGain()
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.024, t + 0.25); g.gain.setValueAtTime(0.024, t + dura * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dura + 0.1)
      o.connect(g).connect(this.filtro); o.start(t); o.stop(t + dura + 0.12)
    }
  }
  private bombo(t: number, vol: number) {
    const o = this.c.createOscillator(), g = this.c.createGain()
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11)
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    o.connect(g).connect(this.filtro); o.start(t); o.stop(t + 0.24)
  }
  private sopro(t: number, dura: number, vol: number, corte: number) {
    const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain()
    s.buffer = this.ruido; f.type = 'highpass'; f.frequency.value = corte
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
    // os pratos não passam pelo filtro, senão não se ouviam na parte calma
    s.connect(f).connect(g).connect(this.saida); s.start(t, Math.random() * 0.3); s.stop(t + dura + 0.02)
  }
}
