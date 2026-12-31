import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Boneco, CORES, type Gente } from './boneco'
import { clarao, degrade, Feixes, Led, trelica } from './cenario'
import { malha, mat, Palco, suave } from './palco'

export interface EstadoCombate { /** quem se enfrenta, à esquerda e à direita */ lutam: Gente[]; povo: Gente[]; /** em quem cada pessoa votou; vazio enquanto é segredo */ votos: Record<string, string> }
interface Pessoa { b: Boneco; id: string; x: number; y: number; z: number; tx: number; ty: number; tz: number; lado: number; torce: boolean }

const FILAS = 3, DEGRAU = 0.64, FRENTE = -Math.PI / 2
/** A entrada em combate: os dois frente a frente e o público atrás de quem apoia. */
export class Combate extends Palco<EstadoCombate> {
  private lutam: Boneco[] = []
  private povo: Pessoa[] = []
  private feixes!: Feixes
  private led!: Led

  protected montar() {
    const { lutam, povo } = this.e
    this.ambiente(0.6, '#2a0838'); this.cena.background = degrade(['#1c0430', '#54107a', '#c0127f']); this.cena.fog = new THREE.Fog('#54107a', 14, 34)
    this.cena.add(malha(new THREE.PlaneGeometry(40, 26).rotateX(-Math.PI / 2), mat('#5a1580', 0.32, 0.1), false))
    for (const [i, cor] of ['#ff6a00', '#00d5ff'].entries()) {
      const s = i ? 1 : -1, d = new THREE.Mesh(new THREE.RingGeometry(0.82, 0.96, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: cor })); d.position.set(s * 1.25, 0.012, 0.9); this.cena.add(d)
      if (povo.length) for (let f = 1; f < FILAS; f++) { const c = malha(new RoundedBoxGeometry(5.6, DEGRAU * f, 1.05, 3, 0.05), mat('#7a1fa6', 0.35)); c.position.set(s * 5.2, (DEGRAU * f) / 2, -0.5 - f * 1.05); this.cena.add(c) }
    }
    lutam.forEach((g, i) => { const b = new Boneco(g, CORES[i], 0.3); b.grupo.scale.setScalar(1.5); /* o nome já vem no cartão */ b.nome.visible = false; this.cena.add(b.grupo); this.lutam.push(b) })
    povo.forEach((g, i) => { const b = new Boneco(g, CORES[(i + 2) % CORES.length], 0.2); this.cena.add(b.grupo); this.povo.push({ b, id: g.id, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, lado: 0, torce: false }) })
    this.arrumar(); for (const p of this.povo) { p.x = p.tx; p.y = p.ty; p.z = p.tz }
    this.led = new Led(9, 2.6, ''); this.led.grupo.position.set(0, 4, -5.4); this.cena.add(this.led.grupo)
    const tr = trelica(19); tr.position.set(0, 5.7, -4.6); this.cena.add(tr)
    this.feixes = new Feixes([-7, -3.5, 3.5, 7].map(x => [x, 5.5, -4.6]), 8, 1.5, undefined, 0.2); this.cena.add(this.feixes.grupo)
    const luz = clarao('#ffd9a8', 4, 0.4); luz.position.set(0, 1.5, -1); this.cena.add(luz)
    this.foco('#fff0dc', 420, [0, 9, 8], [0, 0.8, 0], 0.75); this.foco('#ff6a00', 190, [-8, 6, 5], [-2, 1, 0], 0.7, false); this.foco('#36c9ff', 190, [8, 6, 5], [2, 1, 0], 0.7, false)
    this.cena.add(new THREE.HemisphereLight('#ffe3f1', '#5a1478', 0.8))
  }
  /** Quem votou fica do lado de quem apoia; os outros repartem-se pelos dois lados. */
  private arrumar() {
    const lados: Pessoa[][] = [[], []], antes = new Map(this.povo.map(p => [p, p.lado])), ids = this.e.lutam.map(g => g.id)
    for (const p of this.povo) { const v = ids.indexOf(this.e.votos[p.id] ?? ''); p.torce = v >= 0; if (v >= 0) lados[v].push(p) }
    for (const p of this.povo) if (!p.torce) lados[lados[1].length < lados[0].length ? 1 : 0].push(p)
    lados.forEach((l, i) => {
      // quem já lá estava fica no lugar; quem muda de lado ocupa os que sobram
      const s = i ? 1 : -1; l.sort((a, b) => Number(antes.get(b) === s) - Number(antes.get(a) === s))
      const colunas = Math.ceil(l.length / FILAS), passo = Math.min(1.12, 3.7 / Math.max(1, colunas - 0.5))
      l.forEach((p, k) => { const f = k % FILAS, c = Math.floor(k / FILAS); p.lado = s; p.tx = s * (3.2 + (c + (f % 2) * 0.5) * passo); p.ty = f * DEGRAU; p.tz = -0.4 - f * 1.05 })
    })
  }
  protected mudou(a: EstadoCombate) { if (JSON.stringify(a.votos) !== JSON.stringify(this.e.votos)) this.arrumar() }

  protected passo(dt: number) {
    const T = this.tempo
    this.lutam.forEach((b, i) => {
      const s = i ? 1 : -1, u = Math.min(1, T / 0.9), x = s * (1.25 + (1 - u) ** 1.5 * 6)
      b.gira = 0; b.grupo.position.set(x, 0, 0.9)
      // de lado um para o outro, mas sem esconder a cara
      b.grupo.rotation.y = i ? -Math.PI + 0.55 : -0.55
      if (u < 1) b.corre(T * 15, 1)
      else { const k = Math.sin(T * 7 + i * 1.6), soco = suave(0.82, 1, Math.sin(T * 1.7 + i * Math.PI)); b.pose({ be: 1.15 + soco * 0.4, bd: 1.2 + k * 0.12, ce: 1.6 - soco * 1.4, cd: 1.6, pe: 0.25, pd: -0.25, je: 0.25, jd: 0.25, salta: Math.max(0, k) * 0.07, inclina: 0.1, gesto: 'guarda' }) }
    })
    for (const p of this.povo) {
      const dx = p.tx - p.x, longe = Math.abs(dx) > 0.12, k = 1 - Math.exp(-dt * 6)
      p.x += longe ? Math.sign(dx) * Math.min(Math.abs(dx), dt * 7) : dx * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k
      p.b.gira = 0
      if (longe) { p.b.grupo.rotation.y = dx > 0 ? 0 : -Math.PI; p.b.corre(T * 15, 1) }
      else { p.b.grupo.rotation.y = FRENTE + p.lado * -0.35; if (p.torce) p.b.festeja(T + p.tx); else p.b.parado(T + p.tx) }
      p.b.grupo.position.set(p.x, p.y, p.z)
    }
    this.led.passo(T, 0.8); this.feixes.passo(T)
    const cheio = this.povo.length > 0, dist = 11
    // o texto e os cartões ocupam o terço de baixo: a cena sobe para se ver o corpo todo
    this.enquadrar(cheio ? 14.4 : 9, cheio ? 8.1 : 6.4, dist)
    this.cam.position.set(Math.sin(T * 0.35) * 0.7, 2.2, dist); this.cam.lookAt(0, cheio ? 0.35 : 0.1, 0); this.cam.updateMatrixWorld()
    for (const b of this.lutam) b.encara(this.cam)
    for (const p of this.povo) p.b.encara(this.cam)
  }
}
