import * as THREE from 'three'
import { separaXY, SETORES } from '../engine/mini'
import type { EstadoMini, OpcoesMini } from './estado'
import { bokeh, malha, mat, Palco, Pedacos, suave, tela, torno } from './palco'
import { Festejo } from './torcida'

const R = 0.2255, ALTURA = 1.73, MM = 0.001
const face = () => tela(1024, 1024, x => {
  const k = 512 / 225.5, c = 512, anel = (r0: number, r1: number, i: number, cor: string) => {
    const a = ((i * 18 - 9 - 90) * Math.PI) / 180, b = a + Math.PI / 10
    x.beginPath(); x.arc(c, c, r1 * k, a, b); x.arc(c, c, r0 * k, b, a, true); x.closePath(); x.fillStyle = cor; x.fill()
  }
  x.fillStyle = '#0d0c0d'; x.fillRect(0, 0, 1024, 1024)
  SETORES.forEach((_, i) => { const p = i % 2 === 0; anel(16, 170, i, p ? '#161414' : '#e4d3a8'); anel(99, 107, i, p ? '#b3141c' : '#0a7a3b'); anel(162, 170, i, p ? '#b3141c' : '#0a7a3b') })
  for (const [r, cor] of [[15.9, '#0a7a3b'], [6.35, '#b3141c']] as const) { x.beginPath(); x.arc(c, c, r * k, 0, 7); x.fillStyle = cor; x.fill() }
  // fibra do sisal
  x.globalAlpha = 0.09
  for (let i = 0; i < 26000; i++) { x.fillStyle = i % 2 ? '#fff' : '#000'; x.fillRect((i * 7919) % 1024, (i * 104729) % 1021, 2, 2) }
  x.globalAlpha = 1; x.fillStyle = '#f2efe6'; x.font = '700 62px Rubik, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
  SETORES.forEach((n, i) => { const a = (i * Math.PI) / 10; x.save(); x.translate(c + Math.sin(a) * 197 * k, c - Math.cos(a) * 197 * k); x.fillText(String(n), 0, 4); x.restore() })
})

function seta(cor: string) {
  const g = new THREE.Group(), eixo = (m: THREE.Mesh) => { m.rotation.x = Math.PI / 2; g.add(m) }
  // a ponta fica em z = 0 e o corpo sai para +z
  eixo(malha(torno([[0, -0.004], [0.0011, 0.004], [0.0012, 0.03]], 12), mat('#d9dde2', 0.2, 1)))
  eixo(malha(torno([[0.0012, 0.03], [0.0034, 0.034], ...Array.from({ length: 11 }, (_, i) => [i % 2 ? 0.0037 : 0.0032, 0.037 + i * 0.0036] as [number, number]), [0.0024, 0.08]], 20), mat('#b9a06a', 0.28, 1)))
  eixo(malha(torno([[0.0022, 0.08], [0.0018, 0.124]], 12), mat('#151515', 0.4)))
  const s = new THREE.Shape([[0, 0.1], [0.019, 0.112], [0.019, 0.134], [0.013, 0.145], [0, 0.145]].map(([a, b]) => new THREE.Vector2(a, b)))
  for (let i = 0; i < 4; i++) { const f = malha(new THREE.ShapeGeometry(s), mat(cor, 0.45, 0, { side: THREE.DoubleSide, emissive: cor, emissiveIntensity: 0.18 })); f.rotation.x = Math.PI / 2; const h = new THREE.Group(); h.add(f); h.rotation.z = (i * Math.PI) / 2 + 0.78; g.add(h) }
  return g
}

export class Setas extends Palco<EstadoMini> {
  private alvos: { x: number; i: number; setas: { g: THREE.Group; x: number; y: number; t: number }[]; treme: number; g: THREE.Group }[] = []
  private miraG = new THREE.Group()
  private po!: Pedacos
  private festejo: Festejo | null = null
  private aros: THREE.MeshStandardMaterial[] = []
  private ondas: { m: THREE.Mesh; t: number }[] = []
  private abana = 0
  private op: OpcoesMini
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  protected montar() {
    const { op } = this
    this.cena.background = new THREE.Color('#0b0610'); this.ambiente(0.5)
    const tijolo = (relevo: boolean) => tela(1024, 1024, x => {
      x.fillStyle = relevo ? '#222' : '#1c1013'; x.fillRect(0, 0, 1024, 1024)
      for (let l = 0; l < 16; l++) for (let c = -1; c < 8; c++) {
        const a = Math.abs(Math.sin(l * 12.9 + c * 78.2) * 43758.5) % 1
        x.fillStyle = relevo ? `rgb(${150 + a * 70},${150 + a * 70},${150 + a * 70})` : `hsl(${8 + a * 10},${38 + a * 14}%,${15 + a * 11}%)`
        x.beginPath(); x.roundRect(c * 146 + (l % 2) * 73 + 4, l * 64 + 4, 138, 56, 5); x.fill()
      }
      x.globalAlpha = 0.12; for (let i = 0; i < 22000; i++) { x.fillStyle = i % 2 ? '#fff' : '#000'; x.fillRect((i * 7919) % 1024, (i * 104729) % 1021, 3, 2) }
    })
    const t = tijolo(false), b = tijolo(true); b.colorSpace = THREE.NoColorSpace
    for (const q of [t, b]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(3.2, 2.4) }
    const parede = malha(new THREE.PlaneGeometry(5, 3.75), mat('#ffffff', 0.85, 0, { map: t, bumpMap: b, bumpScale: 2.2 }), false); parede.position.set(0, ALTURA, -0.05); this.cena.add(parede)
    const tex = face(), arame = mat('#cfd3d8', 0.25, 1), borracha = mat('#0c0b0d', 0.75)
    ;(op.meu === null ? [0, 1] : [op.meu]).forEach((i, k) => {
      const x = op.meu === null ? (k ? 0.35 : -0.35) : 0, g = new THREE.Group(); g.position.set(x, ALTURA, 0)
      const f = malha(new THREE.CircleGeometry(R, 72), mat('#ffffff', 0.9, 0, { map: tex })); g.add(f)
      const lado = malha(new THREE.CylinderGeometry(R, R, 0.038, 72, 1, true).rotateX(Math.PI / 2), mat('#111', 0.6)); lado.position.z = -0.019; g.add(lado)
      const coroa = malha(new THREE.TorusGeometry(R + 0.04, 0.038, 20, 72), borracha); coroa.scale.z = 0.72; coroa.position.z = -0.022; g.add(coroa)
      const aro = mat(op.cores[i], 0.4, 0, { emissive: op.cores[i], emissiveIntensity: 0.9 }); this.aros[i] = aro
      const cor = malha(new THREE.TorusGeometry(R + 0.04, 0.0045, 8, 72), aro); cor.position.z = 0.0055; g.add(cor)
      for (const r of [6.35, 15.9, 99, 107, 162, 170]) { const w = malha(new THREE.TorusGeometry(r * MM, 0.00055, 6, 72), arame); w.position.z = 0.0006; g.add(w) }
      for (let s = 0; s < 20; s++) { const w = malha(new THREE.BoxGeometry(0.0009, 0.154, 0.0011), arame), h = new THREE.Group(); w.position.set(0, 0.093, 0.0006); h.add(w); h.rotation.z = ((s * 18 + 9) * Math.PI) / 180; g.add(h) }
      this.cena.add(g)
      // onda da cor de quem lançou, no sítio onde a seta espetou
      const onda = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: op.cores[i], transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); onda.visible = false; this.cena.add(onda); this.ondas[i] = { m: onda, t: 9 }
      this.alvos.push({ x, i, setas: [], treme: 0, g })
      this.foco('#fff0d8', op.meu === null ? 9 : 8, [x + 0.25, ALTURA + 1.15, 1.3], [x, ALTURA, 0], 0.42)
    })
    this.cena.add(new THREE.HemisphereLight('#ff9ac8', '#2a1040', 0.5))
    const m = new THREE.MeshBasicMaterial({ color: '#ffe600', depthTest: false, transparent: true, toneMapped: false })
    const preto = new THREE.MeshBasicMaterial({ color: '#1a0024', depthTest: false, transparent: true, opacity: 0.7 })
    for (const [mm, e] of [[preto, 0.0032], [m, 0.0015]] as const) {
      this.miraG.add(new THREE.Mesh(new THREE.TorusGeometry(0.017, e, 8, 40), mm))
      for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(e * 1.7, 0.016 + e, 0.0001), mm), h = new THREE.Group(); l.position.y = 0.024; h.add(l); h.rotation.z = (i * Math.PI) / 2; this.miraG.add(h) }
      this.miraG.add(new THREE.Mesh(new THREE.CircleGeometry(e * 1.4, 16), mm))
    }
    this.miraG.renderOrder = 9; this.miraG.children.forEach((x, i) => x.traverse(y => { y.renderOrder = 9 + i }))
    this.miraG.visible = false; this.cena.add(this.miraG)
    this.po = new Pedacos(60, new THREE.TetrahedronGeometry(1), mat('#c9b88a', 0.9), 0, 3, 0); this.cena.add(this.po.malha)
    if (!op.perto) this.festejo = new Festejo(this.cena, 0, 0.016)
    if (!op.perto) { const g = bokeh(14, 4.4, 0.5, 0.15, ALTURA + 0.95); this.cena.add(g) }
    this.mudou()
    for (const a of this.alvos) for (const s of a.setas) s.t = 9
  }
  protected mudou() {
    for (const a of this.alvos) {
      const js = this.e.jogadas[a.i]
      while (a.setas.length < js.length) {
        const [x, y] = separaXY(js[a.setas.length]), g = seta(this.op.cores[a.i])
        this.cena.add(g); a.setas.push({ g, x: a.x + x * MM, y: ALTURA + y * MM, t: 0 })
      }
    }
  }
  protected passo(dt: number) {
    const { op, cam } = this, V = 0.24
    for (const a of this.alvos) for (const [n, s] of a.setas.entries()) {
      const antes = s.t; s.t += dt
      const k = Math.min(1, s.t / V), fora = Math.hypot(s.x - a.x, s.y - ALTURA) > R + 0.06
      s.g.position.set(s.x + (1 - k) * 0.12, s.y - (1 - k) * 0.2 + 0.18 * k * (1 - k), (1 - k) * 1.7 + (fora ? -0.05 : 0))
      const treme = s.t > V ? 0.1 * Math.exp(-(s.t - V) * 9) * Math.sin((s.t - V) * 70) : 0
      s.g.rotation.set(-0.12 * (1 - k) + 0.13 + n * 0.04 + treme, (n - 1) * 0.09, s.t < V ? s.t * 20 : n)
      if (antes < V && s.t >= V && s.t < V + 0.3) { a.treme = 1; this.abana = 1; if (!fora) { const o = this.ondas[a.i]; o.t = 0; o.m.position.set(s.x, s.y, 0.004); for (let k = 0; k < 9; k++) this.po.solta(s.x, s.y, 0.01, [0, 0.1, 0.35], 0.22, 0.0022, 0.6) } }
    }
    for (const a of this.alvos) { a.treme *= Math.exp(-dt * 12); a.g.position.z = -a.treme * 0.006 }
    this.po.passo(dt); this.abana *= Math.exp(-dt * 10)
    for (const o of this.ondas) if (o) { o.t += dt; const k = o.t / 0.55; o.m.visible = k < 1; if (k < 1) { o.m.scale.setScalar(0.012 + 0.07 * suave(0, 1, k)); (o.m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k) } }
    if (op.meu === null) this.aros.forEach((m, i) => { m.emissiveIntensity = this.e.ganha === null ? 0.9 : this.e.ganha === i ? 1.6 + 0.9 * Math.sin(this.tempo * 7) : 0.15 })
    this.miraG.visible = op.vivo.mostra
    if (op.meu !== null) {
      this.miraG.position.set(op.vivo.x * MM, ALTURA + op.vivo.y * MM, 0.02)
      this.enquadrar(0.6, 0.6, 1.2)
      cam.position.set(op.vivo.x * MM * 0.12, ALTURA + 0.02 + op.vivo.y * MM * 0.12, 1.2); cam.lookAt(0, ALTURA, 0)
    } else {
      const s = Math.sin(this.tempo * 0.3), f = 1 - suave(0, 1.4, this.tempo)
      // os alvos ficam abaixo dos cartões, e de lado veem-se melhor as setas espetadas
      this.enquadrar(1.42, 0.94, 1.7)
      cam.position.set(s * 0.32, ALTURA + 0.26 + f * 0.1, 1.68 + f * 0.6 - this.abana * 0.012); cam.lookAt(0, ALTURA + 0.055, 0)
      const g = this.e.ganha; this.festejo?.passo(dt, g, g ? 0.35 : -0.35, ALTURA + 0.55, 0.35, 0.7)
    }
  }
}
