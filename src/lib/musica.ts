import { FAIXAS } from './faixas'
import { enderecoDe, pronta } from './guardadas'

export interface Clima { toca: boolean; /** 0 a 1 */ volume: number }

export function baralhar<T>(xs: T[], ultima?: T): T[] {
  const o = [...xs]
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]] }
  // a primeira de uma volta nunca é a última da anterior
  if (o.length > 1 && o[0] === ultima) o.push(o.shift()!)
  return o
}

/** Toca a playlist por ordem à sorte e, no fim, baralha e recomeça. Quando se cala, fica em pausa onde ia. */
export class Musica {
  private som = new Audio()
  private ganho: GainNode
  private fila: typeof FAIXAS = []
  private i = -1
  private url = ''
  private repetir: ReturnType<typeof setTimeout> | undefined
  private visto = { t: -1, n: 0 }
  private pausa: ReturnType<typeof setTimeout> | undefined
  private aTocar = false
  private v = 0
  constructor(private c: AudioContext, destino: AudioNode = c.destination) {
    this.ganho = c.createGain(); this.ganho.gain.value = 0
    c.createMediaElementSource(this.som).connect(this.ganho).connect(destino)
    this.som.addEventListener('ended', () => this.seguinte())
    this.som.addEventListener('error', () => this.socorro())
    // sem rede, uma música pode ficar parada a meio sem dar erro nenhum
    setInterval(() => {
      if (!this.aTocar || this.i < 0 || this.repetir !== undefined) { this.visto.n = 0; return }
      this.visto = { t: this.som.currentTime, n: this.som.currentTime === this.visto.t ? this.visto.n + 1 : 0 }
      if (this.visto.n >= 4) { this.visto.n = 0; this.socorro() }
    }, 2000)
  }
  private get faixa() { return this.fila[this.i] as typeof FAIXAS[number] | undefined }
  private arrancar() { void this.som.play().catch(() => { /* fica para a próxima vez que se pedir */ }) }
  private volume(s: number, x = 1) {
    const g = this.ganho.gain, t = this.c.currentTime
    g.cancelScheduledValues(t); g.setTargetAtTime(this.v * x * (this.faixa?.ganho ?? 1), t, s)
  }
  private avisar() { dispatchEvent(new CustomEvent('nye-musica', { detail: this.aTocar ? this.faixa?.titulo ?? '' : '' })) }

  por(x: Clima) {
    if (!x.toca) return this.parar()
    clearTimeout(this.pausa); this.pausa = undefined
    this.aTocar = true; this.v = x.volume
    if (this.i < 0) this.seguinte()
    else if (this.som.paused) this.arrancar()
    this.volume(0.35); this.avisar()
  }
  /** As que vêm a seguir, para se guardarem primeiro. */
  proximas() { return this.fila.slice(this.i + 1).map(f => f.ficheiro) }
  /** A música falhou: passa a uma que já esteja guardada ou, se não houver, tenta daqui a pouco. */
  private socorro() {
    if (this.repetir !== undefined) return
    const k = this.fila.findIndex((f, i) => i > this.i && pronta(f.ficheiro)), outra = this.fila.findIndex((f, i) => i < this.i && pronta(f.ficheiro))
    if (k > 0) { const [f] = this.fila.splice(k, 1); this.fila.splice(this.i + 1, 0, f); return this.seguinte() }
    if (outra >= 0) { this.i = outra - 1; return this.seguinte() }
    this.repetir = setTimeout(() => { this.repetir = undefined; this.seguinte() }, 8000)
  }
  seguinte() {
    clearTimeout(this.repetir); this.repetir = undefined; this.visto.n = 0
    if (++this.i >= this.fila.length) { this.fila = baralhar(FAIXAS, this.fila.at(-1)); this.i = 0 }
    if (this.url) { URL.revokeObjectURL(this.url); this.url = '' }
    const b = pronta(this.faixa!.ficheiro)
    this.som.src = b ? (this.url = URL.createObjectURL(b)) : enderecoDe(this.faixa!.ficheiro)
    if (this.aTocar) { this.arrancar(); this.volume(0.2) }
    this.avisar()
  }
  /** Um som importante passa por cima da música, que volta a subir a seguir. */
  baixar(s = 0.9) {
    if (!this.aTocar) return
    this.volume(0.04, 0.3); this.ganho.gain.setTargetAtTime(this.v * (this.faixa?.ganho ?? 1), this.c.currentTime + s, 0.35)
  }
  parar() {
    if (!this.aTocar) return
    this.aTocar = false; this.v = 0
    this.volume(0.12); this.pausa = setTimeout(() => this.som.pause(), 700); this.avisar()
  }
}
