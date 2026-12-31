import * as THREE from 'three'
import { Boneco, CORES, type Gente } from './boneco'
import { FESTA } from './cenario'
import { malha, mat, mistura, Palco, suave, torno, type OpcoesPalco } from './palco'

export interface EstadoFila {
  gente: Gente[]
  modo: 'copos' | 'danca' | 'pensa' | 'aponta' | 'desconfia'
  /** muda a cada carta ou pergunta: dão todos um salto */
  marca: string
  /** quem já respondeu */
  prontos?: string[]
  /** quem acertou e quem bebe */
  bem?: string[]
  mal?: string[]
  /** 0 fica à esquerda e 1 à direita */
  lado?: Record<string, number>
  /** quem está a jogar, um passo à frente dos outros */
  vez?: string | null
  /** apanhados: os outros apontam para eles */
  culpados?: string[]
  /** noite sem álcool: quem perde lamenta-se, não bebe */
  seco?: boolean
}
interface Lugar { b: Boneco; x: number; y: number; z: number; vira: number; copo: THREE.Group; desde: number }

const FRENTE = -Math.PI / 2, ALTO = 2.45, DIST = 16
const acaso = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

/** O grupo da sala, de pé na pista, a viver o que se passa nos jogos de cartas e de perguntas. */
export class Fila<E extends EstadoFila & { mostra?: boolean } = EstadoFila> extends Palco<E> {
  private gente: Lugar[] = []
  private salto = 9
  protected dt = 0
  constructor(o: OpcoesPalco, e: E) { super(o, e) }

  protected montar() {
    this.ambiente(0.65, '#2a0838')
    this.cenario()
    this.cena.add(new THREE.HemisphereLight('#ffffff', '#7a2b8a', 1.1))
    const l = new THREE.DirectionalLight('#fff0dc', 2.6); l.position.set(3, 8, 7); l.castShadow = true; l.shadow.mapSize.set(2048, 1024); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.01
    Object.assign(l.shadow.camera, { left: -10, right: 10, top: 4, bottom: -4, near: 1, far: 20 }); this.cena.add(l)
    this.por()
  }
  protected cenario() { const chao = new THREE.Mesh(new THREE.PlaneGeometry(60, 6).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.38 })); chao.receiveShadow = true; this.cena.add(chao) }
  /** largura do que se vê, à distância do grupo */
  protected largura() { return ALTO * this.aspeto }
  protected filmar() {
    this.enquadrar(1, ALTO, DIST); const y = ALTO * 0.45
    this.cam.position.set(0, y + 0.9, DIST); this.cam.lookAt(0, y, 0); this.cam.updateMatrixWorld()
  }
  private copo(i: number) {
    const g = new THREE.Group(), cor = FESTA[i % FESTA.length]
    g.add(new THREE.Mesh(torno([[0, 0], [0.045, 0], [0.062, 0.15]], 16), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, roughness: 0.05, side: THREE.DoubleSide })), malha(torno([[0, 0.012], [0.042, 0.012], [0.054, 0.115], [0, 0.115]], 16), mat(cor, 0.2, 0, { emissive: cor, emissiveIntensity: 0.35 }), false))
    g.position.set(0.06, -0.17, 0); g.rotation.z = Math.PI / 2 - 0.35
    return g
  }
  private por() {
    for (const p of this.gente) { this.cena.remove(p.b.grupo); p.b.fechar() }
    const n = this.e.gente.length
    this.gente = this.e.gente.map((g, i) => {
      const b = new Boneco(g, CORES[i % CORES.length], 0.23), copo = this.copo(i); b.bracoD.children[1].add(copo); copo.visible = false
      b.grupo.scale.setScalar(1.08); b.nome.position.y += i % 2 ? 0.25 : 0; this.cena.add(b.grupo)
      return { b, x: (i < n / 2 ? -1 : 1) * (9 + i * 0.4), y: 0, z: 0, vira: FRENTE, copo, desde: 0 }
    })
  }
  protected mudou(a: E) {
    const quem = (e: EstadoFila) => JSON.stringify(e.gente)
    if (quem(a) !== quem(this.e)) this.por()
    if (a.marca !== this.e.marca) this.salto = 0
  }
  /** Onde cada um deve estar agora: x, z e a largura disponível. */
  private sitio(i: number, larg: number): [number, number, number] {
    const { e } = this, id = e.gente[i].id, n = e.gente.length
    if (e.lado && Object.keys(e.lado).length) {
      const meu = e.lado[id], grupo = e.gente.filter(g => e.lado![g.id] === meu), k = grupo.findIndex(g => g.id === id), centro = meu === undefined ? 0 : (meu ? 1 : -1) * larg * 0.25
      const passo = Math.min(1.1, (larg * 0.44) / Math.max(1, grupo.length))
      return meu === undefined ? [(k - (grupo.length - 1) / 2) * 0.5, 0, -1.4] : [centro + (k - (grupo.length - 1) / 2) * passo, 0, passo < 0.75 && k % 2 ? -0.7 : 0]
    }
    const passo = Math.min(1.35, (larg - 1.3) / Math.max(1, n - 1)), aperta = passo < 0.72 && i % 2 === 1
    return [(i - (n - 1) / 2) * passo, aperta ? 0.32 : 0, aperta ? -0.8 : 0]
  }
  protected passo(dt: number) {
    const { e, tempo: T } = this, larg = this.largura(); this.salto += dt; this.dt = dt
    const alvoDe = (ids?: string[]) => { const c = this.gente.filter(p => ids?.includes(p.b.g.id)); return c.length ? c.reduce((s, p) => s + p.x, 0) / c.length : null }
    const culpa = alvoDe(e.culpados), n = this.gente.length
    this.gente.forEach((p, i) => {
      const { b } = p, id = b.g.id, [ax, ay, az] = this.sitio(i, larg), vez = e.vez === id, bebe = e.mal?.includes(id), certo = e.bem?.includes(id), culpado = e.culpados?.includes(id)
      const dx = ax - p.x, anda = Math.abs(dx) > 0.06, f = T + i * 1.7
      p.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * (3.4 + Math.abs(dx) * 1.1)); p.y += (ay - p.y) * (1 - Math.exp(-dt * 6)); p.z += (az + (vez || culpado ? 0.9 : 0) - p.z) * (1 - Math.exp(-dt * 6))
      let vira = FRENTE, sobe = 0
      p.copo.visible = !anda && (e.modo === 'copos' || (!!bebe && !e.seco)) && !culpado
      if (anda) { vira = dx > 0 ? -0.25 : Math.PI + 0.25; b.corre(T * 13 + i, 0.9) }
      else if (culpado) { b.pose({ be: 2.6, bd: 2.6, ce: 0.3, cd: 0.3, abre: -0.15, gesto: 'rende' }); b.humor = 'susto'; b.gira = Math.sin(T * 7) * 0.08 }
      else if (culpa !== null) { const d = Math.sign(culpa - p.x) || 1; vira = FRENTE + d * 0.8; b.pose({ bd: 1.5, cd: 0.05, be: 0.15, salta: Math.abs(Math.sin(f * 5)) * 0.05, gesto: 'aponta' }); b.humor = 'riso' }
      else if (bebe && e.seco) { b.pose({ be: 2.6, bd: 2.6, abre: 0.3, inclina: 0.14, gesto: 'lamenta' }); b.humor = 'triste'; b.gira = Math.sin(T * 5 + i) * 0.08 }
      else if (bebe) { const u = (f % 2.6) / 2.6, q = suave(0.05, 0.3, u) * (1 - suave(0.75, 0.95, u)); b.pose({ bd: 0.7 + q * 1.25, cd: 0.9 + q * 1.1, be: 0.1, inclina: -0.2 * q, gesto: 'bebe' }) }
      else if (certo) b.festeja(f)
      else if (vez) { const k = Math.abs(Math.sin(T * 6)); b.pose({ bd: 2.7, be: 0.9, ce: 1.2, cd: 0.1, abre: 0.2, salta: k * 0.14, je: 0.2 + k * 0.3, jd: 0.2 + k * 0.3, gesto: 'grita' }); b.humor = 'riso' }
      else if (e.vez) { const d = Math.sign((alvoDe([e.vez]) ?? 0) - p.x); vira = FRENTE + d * 0.5; b.parado(f) }
      else if (e.prontos?.includes(id)) { const k = Math.abs(Math.sin(f * 3)); b.pose({ bd: 2.75, cd: 0.1, be: 0.25, salta: k * 0.05, gesto: 'pronto' }); b.humor = 'riso' }
      else if (e.modo === 'pensa') { b.pose({ bd: 1.3, cd: 1.75, be: 0.25, ce: 0.9, gesto: 'pensa' }); b.gira = Math.sin(f * 1.3) * 0.16; if (Math.floor(f / 3) % 3 === 0) b.humor = 'serio' }
      else if (e.modo === 'aponta') { const d = acaso(i * 3 + Math.floor(f / 1.6)) > 0.5 ? 1 : -1; vira = FRENTE + (n > 1 ? d * 0.75 : 0); b.pose({ bd: 1.55, cd: 0.04, be: 0.2, salta: Math.abs(Math.sin(f * 6)) * 0.07, gesto: 'aponta' }); b.humor = 'riso' }
      else if (e.modo === 'desconfia') { const d = [-1, 0, 1][Math.floor(acaso(i * 5 + Math.floor(f / 2.2)) * 3)]; vira = FRENTE + d * 0.7; b.pose({ be: 1.15, bd: 1.15, ce: 1.85, cd: 1.85, abre: -0.1, gesto: 'cruza' }); b.humor = 'serio'; b.gira = d * 0.12 }
      else if (e.modo === 'copos') {
        // de vez em quando alguém dá um gole; os outros brindam
        const u = (f % 5.2) / 2.2, q = u < 1 && acaso(i + Math.floor(f / 5.2) * 9) > 0.55 ? suave(0.05, 0.3, u) * (1 - suave(0.75, 0.95, u)) : 0
        if (q > 0.01) b.pose({ bd: 0.7 + q * 1.25, cd: 0.9 + q * 1.1, be: 0.1, inclina: -0.2 * q, gesto: 'bebe' })
        else { const k = Math.abs(Math.sin(f * 2.4)); b.pose({ bd: 1.5 + 0.3 * k, cd: 0.6, be: 0.3, abre: 0.1, salta: k * 0.04, gesto: 'brinda' }); b.gira = Math.sin(f * 1.8) * 0.1; if (i % 3 === Math.floor(T / 3) % 3) b.humor = 'riso' }
      } else b.festeja(f)
      // carta nova: uma onda da esquerda para a direita
      if (!anda) { const w = this.salto * 2.4 - (n > 1 ? i / (n - 1) : 0) * 0.9; if (w > 0 && w < 1) sobe = Math.sin(w * Math.PI) * 0.22 }
      p.vira = mistura(p.vira, vira, 1 - Math.exp(-dt * 9)); b.grupo.rotation.y = p.vira; b.grupo.position.set(p.x, p.y + sobe, p.z); b.grupo.visible = e.mostra !== false
    })
    this.filmar()
    for (const p of this.gente) p.b.encara(this.cam)
  }
}
