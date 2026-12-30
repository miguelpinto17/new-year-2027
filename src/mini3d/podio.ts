import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { confetes } from './cenario'
import { autocolante, Boneco, CORES, type Gente } from './boneco'
import { bokeh, malha, mat, Palco, type Pedacos, tela, type OpcoesPalco } from './palco'

/** votos por ordem de queda: quem votou e a coluna em que cai. n é quantos já caíram. */
export interface EstadoPodio { gente: Gente[]; votos: { avatar: string; em: number }[]; n: number; fim: boolean }
const LARGO = 1.35, QUEDA = 0.42, BASE = 1.35

/** Cada voto é uma ficha com a cara de quem votou. Cai na coluna da pessoa e fá-la subir. */
export class Podio3D extends Palco<EstadoPodio> {
  private cols: { b: Boneco; g: THREE.Group; topo: THREE.Mesh; num: THREE.Mesh; h: number; v: number; bate: number; total: number }[] = []
  private fichas: { m: THREE.Mesh; em: number; t: number }[] = []
  private degrau = 0.3
  private papel!: Pedacos
  private numeros: THREE.CanvasTexture[] = []
  constructor(o: OpcoesPalco, e: EstadoPodio) { super(o, e) }

  protected montar() {
    const { gente, votos } = this.e
    this.ambiente(0.6, '#2a0838')
    const conta = gente.map((_, i) => votos.filter(v => v.em === i).length), max = Math.max(1, ...conta)
    this.degrau = Math.min(0.42, 2.5 / max)
    this.numeros = Array.from({ length: max + 1 }, (_, n) => tela(256, 256, x => { x.fillStyle = '#2a0038'; x.font = '190px Shrikhand, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 128, 142) }))
    this.cena.add(bokeh(18, 16, 5, -5, 3))
    this.cols = gente.map((p, i) => {
      const g = new THREE.Group(), cor = CORES[i % CORES.length], b = new Boneco(p, cor, 0.34), x = (i - (gente.length - 1) / 2) * (LARGO + 0.18)
      const caixa = malha(new RoundedBoxGeometry(LARGO, 4, LARGO, 5, 0.09).translate(0, -2, 0), new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15 }))
      const friso = malha(new RoundedBoxGeometry(LARGO + 0.07, 0.1, LARGO + 0.07, 4, 0.045).translate(0, -0.09, 0), mat('#e8b64c', 0.25, 0.95)); caixa.add(friso)
      const num = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshBasicMaterial({ map: this.numeros[0], transparent: true, toneMapped: false })); num.position.set(0, -0.5, LARGO / 2 + 0.01)
      b.grupo.rotation.y = -Math.PI / 2; b.grupo.scale.setScalar(1.12); b.nome.position.y = -1.03 / 1.12; b.nome.position.x = 0.72
      g.add(caixa, num, b.grupo); g.position.set(x, BASE, 0); this.cena.add(g)
      return { b, g, topo: caixa, num, h: BASE, v: 0, bate: 0, total: 0 }
    })
    const ouro = mat('#e8b64c', 0.28, 0.9), disco = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 40)
    this.fichas = votos.map(v => {
      const t = autocolante(v.avatar), cara = mat('#ffffff', 0.5, 0, { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3, transparent: true })
      const m = malha(disco, ouro), f = new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), cara); f.rotation.x = -Math.PI / 2; f.position.y = 0.045; m.add(f); m.rotation.x = 1.15; m.visible = false; this.cena.add(m)
      return { m, em: v.em, t: -1 }
    })
    this.foco('#fff0dc', 190, [3, 8, 7], [0, 1, 0], 0.6); this.foco('#ff5fae', 120, [-6, 5, 3], [0, 1, 0], 0.6, false); this.cena.add(new THREE.HemisphereLight('#ffe3f1', '#5a1478', 0.8))
    this.papel = confetes(120, -9); this.cena.add(this.papel.malha)
    // aberto já com votos contados: não se repetem
    this.fichas.forEach((f, i) => { if (i < this.e.n) { f.t = 9; this.cols[f.em].total++ } })
    this.cols.forEach(c => { c.h = BASE + c.total * this.degrau })
  }
  protected mudou(a: EstadoPodio) { for (let i = a.n; i < this.e.n; i++) if (this.fichas[i] && this.fichas[i].t < 0) this.fichas[i].t = 0 }
  protected passo(dt: number) {
    const { e, tempo: T } = this
    for (const f of this.fichas) {
      if (f.t < 0 || f.t > 2) { f.m.visible = false; continue }
      const antes = f.t, c = this.cols[f.em]; f.t += dt
      const u = Math.min(1, f.t / QUEDA), chao = c.h + 0.2
      f.m.visible = f.t < QUEDA + 0.06; f.m.position.set(c.g.position.x, chao + 4.2 * (1 - u * u), 0.75); f.m.rotation.set(1.15, 0, (1 - u) * 5)
      if (antes < QUEDA && f.t >= QUEDA) { c.total++; c.bate = 1; f.t = 9 }
    }
    const max = Math.max(...this.cols.map(c => c.total))
    this.cols.forEach((c, i) => {
      c.v += ((BASE + c.total * this.degrau - c.h) * 90 - c.v * 11) * dt; c.h += c.v * dt; c.bate *= Math.exp(-dt * 5)
      c.g.position.y = c.h; c.g.scale.set(1 + c.bate * 0.05, 1, 1 + c.bate * 0.05)
      ;(c.num.material as THREE.MeshBasicMaterial).map = this.numeros[c.total] ?? null
      const ganha = c.total === max
      c.b.gira = 0
      // o mais votado leva as mãos à cabeça; os outros respiram de alívio
      if (e.fim && ganha) { c.b.pose({ be: 2.75, bd: 2.75, abre: 0.25, inclina: Math.sin(T * 3) * 0.08 }); c.b.gira = Math.sin(T * 9) * 0.12; c.b.humor = 'susto' }
      else if (e.fim) c.b.festeja(T + i)
      else { c.b.parado(T + i); c.b.corpo.position.y = c.bate * 0.22; c.b.gira = c.bate * 0.3 * (i % 2 ? 1 : -1); if (c.bate > 0.15) c.b.humor = 'susto' }
    })
    if (e.fim && Math.random() < 0.6) { const c = this.cols.find(q => q.total === max)!; this.papel.solta(c.g.position.x + (Math.random() - 0.5), c.h + 2.6, 0.6, [0, 0, 0], 0.6, 0.1, 2.6) }
    this.papel.passo(dt)
    const larg = Math.max(5.4, this.cols.length * (LARGO + 0.18) + 0.6), alto = Math.max(3.4, BASE + max * this.degrau + 2.1)
    this.altura += (alto - this.altura) * (1 - Math.exp(-dt * 2.5))
    this.enquadrar(larg, this.altura, 11)
    this.cam.position.set(Math.sin(T * 0.4) * 0.5, this.altura / 2 + 1.1, 11); this.cam.lookAt(0, this.altura / 2 - 0.05, 0)
    this.cam.updateMatrixWorld(); for (const c of this.cols) c.b.encara(this.cam)
  }
  private altura = 3.4
}
