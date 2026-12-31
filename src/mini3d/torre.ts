import * as THREE from 'three'
import { balanco, torre } from '../engine/mini'
import type { EstadoMini, OpcoesMini } from './estado'
import { fundoBar } from './cenario'
import { Festejo, Torcida } from './torcida'
import { bokeh, madeira, malha, mat, mistura, Palco, torno } from './palco'

const H = 0.118, MM = 0.001
interface Copo { g: THREE.Group; x: number; y: number; t: number; v?: [number, number, number, number, number]; p: THREE.Vector3 }
interface Torre { i: number; x: number; copos: Copo[]; feitos: number; caiu: number; g: THREE.Group; ar: THREE.Group; t: number }

export class TorreCopos extends Palco<EstadoMini> {
  private torres: Torre[] = []
  private topo = 0.2
  private op: OpcoesMini
  private torcida: Torcida | null = null
  private festejo: Festejo | null = null
  private abana = 0
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  private copo(cor: string) {
    const g = new THREE.Group()
    const fora = malha(torno([[0, 0.004], [0.028, 0.004], [0.0295, 0], [0.031, 0.003], [0.0335, 0.03], [0.0345, 0.032], [0.037, 0.058], [0.0378, 0.06], [0.0445, 0.108], [0.0462, 0.1155], [0.048, 0.1165], [0.048, 0.1185], [0.0462, 0.1185]]), mat(cor, 0.32, 0, { envMapIntensity: 1.3 }))
    const dentro = malha(torno([[0.0462, 0.1185], [0.0425, 0.106], [0.0295, 0.006], [0, 0.006]]), mat('#f7f3ee', 0.45, 0, { side: THREE.DoubleSide }))
    g.add(fora, dentro)
    return g
  }
  /** Um de boca para baixo, o seguinte de boca para cima: assentam sempre base com base e boca com boca. */
  private vira(g: THREE.Group, n: number, x: number, y: number) { const inv = n % 2 === 0; g.position.set(x, y + (inv ? H : 0), 0); g.rotation.set(inv ? Math.PI : 0, 0, 0) }

  protected montar() {
    const { op } = this
    this.cena.background = new THREE.Color('#0c0510'); this.cena.fog = new THREE.Fog('#0c0510', 3, 8); this.ambiente(0.7)
    const t = madeira('#7d5334', '#24120a', 5); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.2)
    const mesa = malha(new THREE.BoxGeometry(5, 0.06, 1.6), mat('#ffffff', 0.3, 0, { map: t })); mesa.position.y = -0.03; this.cena.add(mesa)
    this.cena.add(bokeh(op.perto ? 10 : 16, 7, 6, -2.9, 1.6))
    const bar = fundoBar(9, 5); bar.position.set(0, 1.5, -3.4); this.cena.add(bar)
    if (op.meu === null) { this.torcida = new Torcida(this.cena, op, [[-0.96, -0.3, -1.15], [0.96, -0.3, -1.15]], 0.72); this.festejo = new Festejo(this.cena, 0.003, 0.022) }
    this.foco('#ffdcb0', 30, [0.9, 3.4, 2.2], [0, 0.4, 0], 0.6)
    this.foco('#ff4fa3', 5, [-2.4, 1.6, -1.4], [0, 0.5, 0], 0.8, false); this.foco('#4fd6ff', 5, [2.6, 1.2, -1.2], [0, 0.5, 0], 0.8, false)
    ;(op.meu === null ? [0, 1] : [op.meu]).forEach((i, k) => {
      const x = op.meu === null ? (k ? 0.34 : -0.34) : 0, g = new THREE.Group(); g.position.x = x
      const ar = this.copo(op.cores[i]); g.add(ar); this.cena.add(g)
      this.torres.push({ i, x, copos: [], feitos: 0, caiu: 0, g, ar, t: 0 })
    })
    this.mudou()
    for (const t of this.torres) for (const c of t.copos) c.t = 9
  }
  protected mudou() {
    for (const t of this.torres) {
      const js = this.e.jogadas[t.i]
      while (t.feitos < js.length) {
        const n = t.feitos++, g = this.copo(this.op.cores[t.i]); t.g.add(g)
        t.copos.push({ g, x: js[n] * MM, y: n * H, t: 0, p: new THREE.Vector3() }); t.t = 0
        this.vira(g, n, js[n] * MM, n * H + 0.09)
        if (torre(js.slice(0, n + 1)).caiu) t.caiu = 0.001
      }
    }
  }
  private derruba(t: Torre) {
    const n = t.copos.length - 1, lado = Math.sign(t.copos[n].x - t.copos[n - 1].x) || 1
    t.copos.forEach((c, k) => { const f = k / Math.max(1, n); c.p.copy(c.g.position); c.v = [lado * (0.15 + f * (0.7 + n * 0.05)) + Math.sin(k * 7) * 0.15, 0.3 + Math.sin(k * 3) * 0.3, 0.2 + Math.cos(k * 5) * 0.45, Math.sin(k * 9) * 6, -lado * (3 + f * 5)] })
  }
  protected passo(dt: number) {
    const { op, cam } = this
    let alto = 0
    for (const t of this.torres) {
      const n = t.copos.length; t.t += dt
      t.ar.visible = this.e.aJogar && !t.caiu && (op.meu === null ? this.e.valores[t.i] === undefined && t.t > 0.35 : op.vivo.mostra)
      if (t.ar.visible) this.vira(t.ar, n, (op.meu === null ? balanco(t.t - 0.35, n) : op.vivo.x) * MM, n * H + 0.09)
      if (t.caiu) { const a = t.caiu; t.caiu += dt; if (a < 0.24 && t.caiu >= 0.24) { this.derruba(t); this.abana = 1 } }
      t.copos.forEach((c, k) => {
        c.t += dt
        if (c.v) {
          c.v[1] -= 9.8 * dt; c.g.position.x += c.v[0] * dt; c.g.position.y += c.v[1] * dt; c.g.position.z += c.v[2] * dt
          c.g.rotation.x += c.v[3] * dt; c.g.rotation.z += c.v[4] * dt
          // o chão do copo depende de como está virado; depois de bater, deita-se e fica a rebolar
          const eixo = new THREE.Vector3(0, 1, 0).applyQuaternion(c.g.quaternion), baixo = eixo.y < 0 ? 0.048 * Math.sqrt(1 - eixo.y * eixo.y) - H * eixo.y : 0.032
          if (c.g.position.y < baixo) {
            const deitado = new THREE.Vector3(eixo.x, 0, eixo.z + 0.001).normalize().setY(0.145).normalize()
            c.g.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(eixo, deitado).multiply(c.g.quaternion), 1 - Math.exp(-dt * 14)); c.v[3] *= 0.8; c.v[4] *= 0.8
          }
          if (c.g.position.y < baixo && c.v[1] < 0) { c.g.position.y = baixo; c.v[1] *= -0.35; c.v[0] *= 0.7; c.v[2] *= 0.7; c.v[3] *= 0.5; c.v[4] *= 0.5 }
        } else {
          // cai, assenta e deixa a torre a tremer, tanto mais quanto mais torta está
          const y = c.y + Math.max(0, 0.09 - 4.9 * c.t * c.t * 1.6), ult = t.copos[n - 1].t
          this.vira(c.g, k, c.x + 0.0016 * k * Math.exp(-ult * 3.5) * Math.sin(ult * 24), y)
        }
      })
      if (!t.caiu || t.caiu < 0.4) alto = Math.max(alto, n * H)
    }
    this.topo = mistura(this.topo, alto, 1 - Math.exp(-dt * 3))
    if (op.meu !== null) {
      this.enquadrar(0.42, 0.52, 1.1); cam.position.set(0, this.topo + 0.17, 1.1); cam.lookAt(0, this.topo + 0.015, 0)
    } else {
      // afasta-se à medida que as torres crescem, para se verem inteiras
      const h = Math.max(0.62, this.topo + 0.32), s = Math.sin(this.tempo * 0.2) * 0.12, g = this.e.ganha
      this.abana *= Math.exp(-dt * 5)
      this.enquadrar(Math.max(1.3, h * 1.2), h * 1.5, 1.9); cam.position.set(s, h * 0.62 + 0.1 + this.abana * 0.012 * Math.sin(this.tempo * 55), 1.9); cam.lookAt(0, h * 0.42, 0)
      this.festejo?.passo(dt, g, g ? 0.55 : -0.55, h * 1.25, -0.3, 0.9)
    }
    this.torcida?.passo(this.tempo, cam, this.e.ganha, i => !!this.torres[i]?.caiu)
  }
}
