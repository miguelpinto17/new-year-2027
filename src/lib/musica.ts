import { FAIXAS } from './faixas'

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
  private falhas = 0
  private pausa: ReturnType<typeof setTimeout> | undefined
  private aTocar = false
  private v = 0
  constructor(private c: AudioContext, destino: AudioNode = c.destination) {
    this.ganho = c.createGain(); this.ganho.gain.value = 0
    c.createMediaElementSource(this.som).connect(this.ganho).connect(destino)
    this.som.addEventListener('ended', () => this.seguinte())
    this.som.addEventListener('playing', () => { this.falhas = 0 })
    // uma música que não carregue salta-se; se falharem todas, não se insiste mais
    this.som.addEventListener('error', () => { if (++this.falhas < this.fila.length) this.seguinte() })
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
  seguinte() {
    if (++this.i >= this.fila.length) { this.fila = baralhar(FAIXAS, this.fila.at(-1)); this.i = 0 }
    this.som.src = `${import.meta.env.BASE_URL}musica/${this.faixa!.ficheiro}.mp3`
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
