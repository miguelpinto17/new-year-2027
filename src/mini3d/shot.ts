import * as THREE from 'three'
import { mesaDe } from '../engine/mini'
import type { EstadoMini, OpcoesMini } from './estado'
import { fundoBar } from './cenario'
import { Festejo, Torcida } from './torcida'
import { bokeh, limita, madeira, malha, mat, mistura, Palco, Pedacos, suave, tela, torno } from './palco'

const TRAVA = 2.3, ALTO = 0.95
interface Copo { g: THREE.Group; fila: number[]; feitos: number; d: number; t: number; fase: 'pronto' | 'desliza' | 'cai' | 'parado' | 'partido'; v: number; giro: number; melhor: number; linha: THREE.Mesh }

export class Shot extends Palco<EstadoMini> {
  private L = 2
  private copos: Copo[] = []
  private vidros!: Pedacos
  private gotas!: Pedacos
  private olho = new THREE.Vector3()
  private op: OpcoesMini
  private torcida: Torcida | null = null
  private festejo: Festejo | null = null
  private abana = 0
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  private copo(cor: string) {
    const g = new THREE.Group()
    const vidro = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.2, envMapIntensity: 3.4, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false })
    const fora = malha(torno([[0, 0], [0.021, 0], [0.0225, 0.003], [0.0295, 0.072], [0.0288, 0.0735], [0.0278, 0.072], [0.0215, 0.016], [0, 0.0145]]), vidro)
    const base = malha(torno([[0, 0.0015], [0.0212, 0.0015], [0.0218, 0.013], [0, 0.0142]]), new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0.02, transparent: true, opacity: 0.45, envMapIntensity: 3 }), false)
    const licor = malha(torno([[0, 0.0148], [0.0211, 0.0163], [0.0263, 0.06], [0, 0.0602]]), new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.08, transparent: true, opacity: 0.88, emissive: cor, emissiveIntensity: 0.22, envMapIntensity: 1.4 }))
    fora.renderOrder = 3; licor.renderOrder = 1; base.renderOrder = 2
    g.add(base, licor, fora)
    return g
  }
  protected montar() {
    const { op } = this, L = (this.L = mesaDe(op.semente) / 1000), larg = op.perto ? 0.62 : 0.9
    this.cena.background = new THREE.Color('#0c0510'); this.cena.fog = new THREE.Fog('#0c0510', 3.5, 9)
    this.ambiente(0.75)
    const t = madeira('#7d5334', '#24120a', 3); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.rotation = Math.PI / 2; t.repeat.set(1.4, 1)
    const tampo = malha(new THREE.BoxGeometry(larg, 0.05, L + 0.7), mat('#ffffff', 0.28, 0, { map: t }))
    tampo.position.set(0, -0.025, -L / 2 + 0.35); this.cena.add(tampo)
    // risca vermelha, réguas aos 10 e 20 cm e rebordo de latão
    const marcas = tela(512, 512, x => {
      x.clearRect(0, 0, 512, 512); const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(255,30,60,.85)'); g.addColorStop(0.32, 'rgba(255,140,0,.42)'); g.addColorStop(1, 'rgba(255,230,0,0)')
      x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.fillStyle = '#fff'; x.globalAlpha = 0.9
      for (const [m, n] of [[0.1, '10'], [0.2, '20'], [0.3, '30']] as const) { const y = (m / 0.4) * 512; x.fillRect(0, y - 2, 512, 4); x.font = '34px Shrikhand, serif'; x.save(); if (op.perto) x.translate(112, y - 10); else { x.translate(250, y - 14); x.rotate(-Math.PI / 2) } x.fillText(op.perto ? `${n} cm` : n, 0, 0); x.restore() }
    })
    const risca = new THREE.Mesh(new THREE.PlaneGeometry(larg, 0.4).rotateX(-Math.PI / 2), mat('#ffffff', 0.4, 0, { map: marcas, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }))
    risca.position.set(0, 0.0008, -L + 0.2); risca.receiveShadow = true; this.cena.add(risca)
    const latao = mat('#c99a45', 0.25, 1)
    const rebordo = malha(new THREE.BoxGeometry(larg + 0.012, 0.042, 0.012), latao); rebordo.position.set(0, -0.028, -L); this.cena.add(rebordo)
    for (const s of [-1, 1]) { const r = malha(new THREE.BoxGeometry(0.012, 0.042, L + 0.7), latao); r.position.set(s * larg / 2, -0.028, -L / 2 + 0.35); this.cena.add(r) }
    const chao = malha(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), mat('#1d1022', 0.35)); chao.position.set(0, -ALTO, -L); this.cena.add(chao)
    this.cena.add(bokeh(op.perto ? 12 : 44, 9, 3.2, -L - 4.2, 0.7))
    const bar = fundoBar(op.perto ? 9 : 8, op.perto ? 4.4 : 3.8)
    if (op.perto) bar.position.set(0, 0.7, -L - 4.6); else { bar.position.set(-4.6, 0.35, -L + 2.9); bar.lookAt(0.92, 0.35, -L - 0.46) }
    this.cena.add(bar)
    if (!op.perto) { this.torcida = new Torcida(this.cena, op, [[-0.85, -0.27, -L + 1], [-0.95, -0.5, -L + 0.2]], 0.44, 0.3); this.festejo = new Festejo(this.cena, -ALTO + 0.004, 0.016) }
    if (!op.perto) for (const [x, y, z] of [[-0.95, 0.5, -L + 0.2], [-0.85, 0.27, -L + 1]]) { const b = malha(new THREE.CylinderGeometry(0.2, 0.24, ALTO - y, 28), mat('#2a1236', 0.45, 0.3)); b.position.set(x, -(ALTO + y) / 2, z); const a = malha(new THREE.TorusGeometry(0.2, 0.012, 8, 36).rotateX(Math.PI / 2), mat('#c99a45', 0.25, 1)); a.position.set(x, -y - 0.005, z); this.cena.add(b, a) }
    if (!op.perto) { const b = bokeh(16, 11, 2.6, 0, 0.35); b.rotation.y = Math.PI / 2; b.position.set(-4.4, 0, -L + 2.4); this.cena.add(b) }
    this.foco('#ffd2a0', 26, [0.7, 2.3, -L * 0.55], [0, 0, -L * 0.7], 0.75)
    this.foco('#ff4fa3', 5, [-2, 1.2, -L - 1.4], [0, 0, -L * 0.6], 0.7, false); this.foco('#4fd6ff', 7, [2.2, 1, 0.4], [0, 0, -L * 0.6], 0.7, false)
    const quem = op.meu === null ? [0, 1] : [op.meu]
    quem.forEach((i, k) => {
      const x = op.meu === null ? (k ? 0.2 : -0.2) : 0
      const g = this.copo(op.cores[i]); g.position.x = x; this.cena.add(g)
      const linha = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.007).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: op.cores[i] })); linha.position.set(x, 0.0018, 9); this.cena.add(linha)
      this.copos[i] = { g, fila: [], feitos: this.e.jogadas[i].length, d: 0, t: 9, fase: 'pronto', v: 0, giro: 0, melhor: -1, linha }
    })
    this.vidros = new Pedacos(120, new THREE.TetrahedronGeometry(1), new THREE.MeshPhysicalMaterial({ color: '#eaf6ff', roughness: 0.05, transparent: true, opacity: 0.6, envMapIntensity: 3 }), -ALTO + 0.004)
    this.gotas = new Pedacos(120, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#ffb84a', roughness: 0.05, envMapIntensity: 2 }), -ALTO + 0.003, 9.8, 0.05)
    this.cena.add(this.vidros.malha, this.gotas.malha)
  }
  protected mudou() {
    this.copos.forEach((c, i) => { const js = this.e.jogadas[i]; while (c.feitos < js.length) c.fila.push(js[c.feitos++] / 1000) })
  }
  private mexe(c: Copo, dt: number) {
    const { L } = this, p = c.g.position
    c.t += dt
    if ((c.fase === 'parado' && c.t > 1.1) || (c.fase === 'partido' && c.t > 0.9)) {
      // o último fica onde parou, para se ver o resultado
      if (c.feitos < 3 || c.fila.length) { c.fase = 'pronto'; c.t = 0; c.g.visible = true; c.g.rotation.set(0, 0, 0) }
    }
    if (c.fase === 'pronto') {
      p.y = 0.12 * (1 - suave(0, 0.35, c.t)); p.z = 0
      if (c.fila.length && c.t > 0.3) { c.d = c.fila.shift()!; c.fase = 'desliza'; c.t = 0; p.y = 0 }
    } else if (c.fase === 'desliza') {
      const v0 = Math.sqrt(2 * TRAVA * c.d), T = v0 / TRAVA, t = Math.min(c.t, T), z = v0 * t - (TRAVA * t * t) / 2
      c.v = v0 - TRAVA * t; p.z = -z; c.g.rotation.y += c.v * dt * 1.6
      if (z >= L && c.d > L) { c.fase = 'cai'; c.t = 0 }
      else if (c.t >= T) { c.fase = 'parado'; c.t = 0; if (c.d > c.melhor) { c.melhor = c.d; c.linha.position.z = -c.d } }
    } else if (c.fase === 'cai') {
      const v = Math.max(0.12, c.v); p.z = -L - 0.024 - v * c.t; p.y = -4.9 * c.t * c.t; c.g.rotation.x = -c.t * (5 + v * 2)
      if (p.y < -ALTO + 0.03) {
        for (let k = 0; k < 46; k++) this.vidros.solta(p.x, -ALTO + 0.03, p.z, [0, 1.5, -v * 0.6], 1.3, 0.011, 2.4)
        for (let k = 0; k < 50; k++) this.gotas.solta(p.x, -ALTO + 0.03, p.z, [0, 1.8, -v * 0.6], 1.1, 0.008, 1.4)
        c.fase = 'partido'; c.t = 0; c.g.visible = false; this.abana = 1
      }
    }
  }
  protected passo(dt: number) {
    const { L, op, cam } = this
    for (const c of this.copos) if (c) this.mexe(c, dt)
    this.vidros.passo(dt); this.gotas.passo(dt)
    if (op.meu !== null) {
      const c = this.copos[op.meu], segue = c.fase === 'desliza' || c.fase === 'parado' ? -c.g.position.z : c.fase === 'pronto' ? 0 : L
      this.olho.z = mistura(this.olho.z, segue, 1 - Math.exp(-dt * (c.fase === 'pronto' ? 5 : 3.2)))
      const k = limita(this.olho.z / L, 0, 1)
      this.enquadrar(0.4, 0.62, 0.95)
      cam.position.set(0, mistura(0.5, 0.34, k), mistura(0.62, 0.55, k) - this.olho.z * 0.92)
      cam.lookAt(0, c.fase === 'cai' ? -0.12 : 0, mistura(-0.55, -L - 0.02, k))
    } else {
      const s = Math.sin(this.tempo * 0.25)
      this.enquadrar(0.85, 0.56, 1.15)
      this.abana *= Math.exp(-dt * 7)
      cam.position.set(0.92 + s * 0.05, 0.3 + this.abana * 0.01 * Math.sin(this.tempo * 60), -L - 0.46 + s * 0.05); cam.lookAt(-0.04, 0.02, -L + 0.24)
      const g = this.e.ganha; this.festejo?.passo(dt, g, -0.75, 0.62, g ? -L + 0.2 : -L + 0.9, 0.7)
    }
    this.torcida?.passo(this.tempo, cam, this.e.ganha, i => this.copos[i]?.fase === 'cai' || this.copos[i]?.fase === 'partido')
  }
}
