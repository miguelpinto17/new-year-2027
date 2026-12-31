import * as THREE from 'three'
import { Boneco, CORES, type Gente } from './boneco'
import { clarao, confetes, Feixes, Led, Plateia, trelica } from './cenario'
import { malha, mat, Palco, Pedacos, suave, tela } from './palco'

export interface EstadoArena { fase: string; gente: Gente[]; vivos: string[]; /** quando acaba esta fase */ fim: number | null }
export interface Ator { b: Boneco; i: number; p: THREE.Vector3; v: THREE.Vector3; rola: number; vira: number; fase: number; /** segundos desde que foi pelo ar, ou -1 */ voa: number; fora: boolean }
/** De frente para a câmara. */
export const FRENTE = -Math.PI / 2
export const acaso = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

/** O que os jogos de eliminação têm em comum: bonecos que correm, voam e desaparecem, fumo, confetes e público. */
export abstract class Arena3D<E extends EstadoArena> extends Palco<E> {
  protected atores = new Map<string, Ator>()
  protected fumo!: Pedacos
  protected fagulhas!: Pedacos
  protected papel!: Pedacos
  protected povo?: Plateia
  protected led?: Led
  protected feixes?: Feixes
  protected abana = 0
  protected escala = 1.2
  protected olho = new THREE.Vector3(0, 6, 14)
  protected alvo = new THREE.Vector3(0, 1, 0)

  protected efeitos(fumo = '#d9c6e6', chao = 0.02) {
    this.fumo = new Pedacos(170, new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial({ color: fumo, transparent: true, opacity: 0.5, depthWrite: false }), chao, -0.7, 0)
    this.fagulhas = new Pedacos(150, new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false }), chao, 9, 0.4)
    this.papel = confetes(260, chao); this.cena.add(this.fumo.malha, this.fagulhas.malha, this.papel.malha)
  }
  /** Sala de espetáculos por trás do palco: público, ecrã, treliça e projetores. */
  protected sala(o: { larg: number; z: number; texto: string; cores?: string[]; tom?: number; y?: number }) {
    const { larg, z, y = 0 } = o, g = new THREE.Group()
    this.povo = new Plateia(96, (i, a, b) => { const l = i % 3; return [((Math.floor(i / 3) + 0.5) / 32 - 0.5) * larg + (a - 0.5) * 0.4, y - 0.75 + l * 0.32, z - 0.7 - l * 0.95 - b * 0.3] }, o.tom ?? 0.17)
    this.led = new Led(larg * 0.62, larg * 0.17, o.texto); this.led.grupo.position.set(0, y + 1.75 + larg * 0.085, z - 4.2)
    const tr = trelica(larg + 3); tr.position.set(0, y + 4.7 + larg * 0.06, z - 3.6)
    this.feixes = new Feixes([-2, -1, 0, 1, 2].map(k => [(k * larg) / 4.4, y + 4.5 + larg * 0.06, z - 3.6]), 10, 2, o.cores, 0.26)
    g.add(this.povo.malha, this.led.grupo, tr, this.feixes.grupo); this.cena.add(g)
  }
  /** Palco oval, com o rebordo em néon. */
  protected palco(rx: number, rz: number, topo: THREE.Texture, lado: string, neon: string, alto = 0.45) {
    const g = new THREE.Group(), c = malha(new THREE.CylinderGeometry(1, 1.03, alto, 96).rotateY(Math.PI / 2), [mat(lado, 0.35, 0.5), mat('#ffffff', 0.28, 0.05, { map: topo }), mat(lado)] as unknown as THREE.Material)
    c.scale.set(rx, 1, rz); c.position.y = -alto / 2
    for (const [r, e, k] of [[1.012, 0.035, 2.4], [1.03, 0.022, 1.3]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(1, e, 8, 128).rotateX(Math.PI / 2), mat(neon, 0.4, 0, { emissive: neon, emissiveIntensity: k })); t.scale.set(rx * r, 1, rz * r); t.position.y = r > 1.02 ? -alto * 0.8 : -0.03; g.add(t) }
    const luz = clarao(neon, 1, 0.5); luz.scale.set(rx * 3, rz * 1.6, 1); luz.position.set(0, -alto, 0.2); luz.material.depthTest = true
    g.add(c, luz); this.cena.add(g)
    return g
  }
  protected chaoEscuro(cor: string, y: number, brilho = 0.35) {
    const t = tela(512, 512, x => { const g = x.createRadialGradient(256, 256, 30, 256, 256, 256); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#20122a'); x.fillStyle = g; x.fillRect(0, 0, 512, 512) })
    const m = malha(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), mat(cor, brilho, 0.2, { map: t }), false); m.position.y = y; this.cena.add(m)
  }

  protected chamar(lugar: (i: number, n: number) => [number, number, number]) {
    for (const a of this.atores.values()) { this.cena.remove(a.b.grupo); a.b.fechar() }
    this.atores.clear()
    this.e.gente.forEach((g, i) => {
      const b = new Boneco(g, CORES[i % CORES.length]); b.grupo.scale.setScalar(this.escala); b.grupo.rotation.order = 'YXZ'; this.cena.add(b.grupo)
      const fora = this.e.fase !== 'pronto' && !this.e.vivos.includes(g.id); b.grupo.visible = !fora
      this.atores.set(g.id, { b, i, p: new THREE.Vector3(...lugar(i, this.e.gente.length)), v: new THREE.Vector3(), rola: 0, vira: FRENTE, fase: i * 1.7, voa: -1, fora })
    })
  }
  /** Mudou quem está na sala: é preciso chamar outra vez os bonecos. */
  protected outros(a: E) { return this.e.gente.map(g => g.id).join() !== a.gente.map(g => g.id).join() || (this.e.fase === 'pronto' && a.fase !== 'pronto') }
  protected vivos() { return this.e.vivos.flatMap(id => this.atores.get(id) ?? []) }
  /** Corre até ali. Devolve verdadeiro enquanto não chega. */
  protected vai(a: Ator, x: number, z: number, dt: number, vel = 4.6) {
    const dx = x - a.p.x, dz = z - a.p.z, d = Math.hypot(dx, dz)
    if (d < 0.05) { a.p.x = x; a.p.z = z; return false }
    const anda = Math.min(d, vel * dt * Math.min(1, 0.35 + d)); a.p.x += (dx / d) * anda; a.p.z += (dz / d) * anda
    a.fase += dt * 13; a.b.corre(a.fase, Math.min(1, 0.35 + d)); this.vira(a, Math.atan2(-dz, dx), dt)
    if (d > 0.6 && Math.random() < dt * 5) this.fumo.solta(a.p.x, a.p.y + 0.06, a.p.z, [0, 0.2, 0], 0.2, 0.09, 0.45)
    return true
  }
  protected vira(a: Ator, ang: number, dt: number, k = 10) { const d = Math.atan2(Math.sin(ang - a.vira), Math.cos(ang - a.vira)); a.vira += d * (1 - Math.exp(-dt * k)) }
  /** Vai pelo ar às cambalhotas e desaparece. */
  protected lanca(a: Ator, v: [number, number, number]) { a.voa = 0; a.v.set(...v); a.fora = true }
  protected voar(a: Ator, dt: number, g = 9, dura = 2.4) {
    a.voa += dt; a.v.y -= g * dt; a.p.addScaledVector(a.v, dt); a.rola += dt * (6 + (a.i % 3) * 2) * (a.i % 2 ? 1 : -1)
    const s = Math.sin(a.voa * 26)
    a.b.pose({ be: 2.4 + s * 0.5, bd: 2.4 - s * 0.5, abre: -0.6, pe: 0.8 + s * 0.4, pd: 0.4 - s * 0.4, gesto: 'voa' }); a.b.humor = 'susto'
    if (Math.random() < 0.4) this.fumo.solta(a.p.x, a.p.y + 0.5, a.p.z, [0, 0, 0], 0.15, 0.12, 0.6)
    if (a.voa > dura) a.b.grupo.visible = false
  }
  protected nuvem(x: number, y: number, z: number, n = 14, abre = 1.6, e = 0.3) { for (let k = 0; k < n; k++) this.fumo.solta(x, y, z, [0, 0.4, 0], abre, e, 0.9) }
  protected festa(largo: number, alto: number, z = 0) { if (Math.random() < 0.6) this.papel.solta((Math.random() - 0.5) * largo, alto, z + (Math.random() - 0.5) * 3, [0, 0, 0], 0.7, 0.14, 4.5) }
  /** No fim de cada fotograma: põe os bonecos no sítio, o cenário a mexer e a câmara. */
  protected acaba(dt: number, animo: number, luz = 1) {
    const T = this.tempo
    this.povo?.passo(T, animo); this.led?.passo(T, animo); this.feixes?.passo(T, luz)
    this.fumo.passo(dt); this.fagulhas.passo(dt); this.papel.passo(dt)
    this.abana *= Math.exp(-dt * 4.5)
    const q = this.abana * 0.22
    this.cam.position.set(this.olho.x + Math.sin(T * 0.23) * 0.35 + Math.sin(T * 61) * q, this.olho.y + Math.sin(T * 0.31) * 0.12 + Math.sin(T * 73) * q, this.olho.z); this.cam.lookAt(this.alvo); this.cam.updateMatrixWorld()
    for (const a of this.atores.values()) {
      if (!a.b.grupo.visible) continue
      // roda pela barriga, não pelos pés
      const h = 0.6 * this.escala, r = a.rola
      a.b.grupo.position.set(a.p.x, a.p.y + h * (1 - Math.cos(r)), a.p.z); a.b.grupo.rotation.set(r, a.vira, 0); a.b.encara(this.cam)
    }
  }
  /** Mistura suave para aproximar a câmara de um valor. */
  protected puxa(v: THREE.Vector3, x: number, y: number, z: number, dt: number, k = 2) { const q = 1 - Math.exp(-dt * k); v.x += (x - v.x) * q; v.y += (y - v.y) * q; v.z += (z - v.z) * q }
}
export { suave }
