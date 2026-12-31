import * as THREE from 'three'
import { Arena3D, FRENTE, type Ator, type EstadoArena } from './arena3d'
import { clarao, degrade } from './cenario'
import { malha, mat, suave, tela, type OpcoesPalco } from './palco'
import { junta } from './pecas'

export interface EstadoCadeiras extends EstadoArena { fase: 'pronto' | 'jogo' | 'sentar' | 'ronda' | 'fim'; tempos: Record<string, number>; saem: string[]; /** quantas cadeiras há nesta ronda */ lugares: number }
interface Cadeira { g: THREE.Group; x: number; z: number; ang: number; de: string | null; y: number }

/** Salão de baile: dança-se à volta das cadeiras até a música parar. */
export class Cadeiras3D extends Arena3D<EstadoCadeiras> {
  private cadeiras: Cadeira[] = []
  private volta = 0
  private bola!: THREE.Mesh
  private pintas!: THREE.Mesh
  private buracos = new Map<string, THREE.Mesh>()
  private desde = 0
  private alerta!: THREE.SpotLight
  constructor(o: OpcoesPalco, e: EstadoCadeiras) { super(o, e) }
  private get rx() { return 1.1 + this.e.lugares * 0.17 }
  private get rz() { return 0.62 + this.e.lugares * 0.085 }

  protected montar() {
    this.cena.background = degrade(['#1c0530', '#5a0f58', '#c22a6e']); this.cena.fog = new THREE.Fog('#5a0f58', 20, 48); this.ambiente(0.85, '#3a0d3a')
    const topo = tela(1024, 1024, x => {
      x.fillStyle = '#7d2b1d'; x.fillRect(0, 0, 1024, 1024)
      // soalho em espinha
      for (let i = -2; i < 34; i++) for (let j = -2; j < 18; j++) { const k = (i * 7 + j * 13) % 5; x.fillStyle = ['#7a3020', '#8a3c26', '#6d2917', '#96472d', '#743021'][(k + 5) % 5]; x.save(); x.translate(i * 32, j * 64 + (i % 2 ? 0 : 32)); x.transform(1, i % 2 ? 0.8 : -0.8, 0, 1, 0, 0); x.fillRect(0, 0, 31, 62); x.restore() }
      x.strokeStyle = '#ffd98a'; x.lineWidth = 12; x.beginPath(); x.arc(512, 512, 484, 0, 7); x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(512, 512, 462, 0, 7); x.stroke()
    })
    this.chaoEscuro('#5a1450', -0.5); this.palco(6.7, 4.3, topo, '#4a1030', '#ffb84a'); this.efeitos('#ffd6ee')
    this.sala({ larg: 17, z: -5.6, texto: 'Quem fica de pé?', cores: ['#ff5fae', '#ffd400', '#b98aff', '#00d9ff'] })
    this.bola = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 5), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.08, metalness: 1, flatShading: true, envMapIntensity: 2.4 })); this.bola.position.set(0, 5.35, -2.4)
    const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3), mat('#ffd98a', 0.3, 0.9)); fio.position.set(0, 7.6, -2.4); const aura = clarao('#ffe9ff', 3.6, 0.35); aura.position.copy(this.bola.position); this.cena.add(this.bola, fio, aura)
    const luzes = tela(1024, 1024, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); for (let r = 60; r < 500; r += 46) for (let a = 0; a < 6.28; a += 40 / r) { x.fillStyle = ['#ff9ad0', '#ffffff', '#8adfff', '#ffe08a'][Math.floor(a * 7 + r) % 4]; x.beginPath(); x.ellipse(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, 6 + r * 0.012, 4 + r * 0.008, a, 0, 7); x.fill() } })
    this.pintas = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: luzes, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })); this.pintas.position.y = 0.012
    const oval = new THREE.Group(); oval.scale.set(1.5, 1, 0.98); oval.add(this.pintas); this.cena.add(oval)
    this.foco('#fff0dc', 400, [1, 11, 7], [0, 0, 0], 0.75); this.alerta = this.foco('#ff2f4d', 0, [0, 9, 5], [0, 0, 0], 0.8, false); this.cena.add(new THREE.HemisphereLight('#ffe6f4', '#7a2050', 0.85))
    this.arrumar(); this.chamar((i, n) => { const [x, z] = this.roda(i, n); return [x, 0, z] })
  }
  private roda(i: number, n: number): [number, number] { const a = (i / n) * Math.PI * 2 + this.volta; return [Math.cos(a) * (this.rx + 1.25), Math.sin(a) * (this.rz + 1.15)] }
  private cadeira() {
    const g = new THREE.Group(), perna = (x: number, z: number) => new THREE.CylinderGeometry(0.026, 0.02, 0.42, 10).translate(x, 0.21, z), gs: THREE.BufferGeometry[] = []
    for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) gs.push(perna(x, z))
    for (const z of [-0.2, 0.2]) gs.push(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 10).translate(-0.2, 0.72, z))
    for (const y of [0.62, 0.98]) gs.push(new THREE.CylinderGeometry(0.028, 0.028, 0.44, 10).rotateX(Math.PI / 2).translate(-0.2, y, 0)); for (const z of [-0.1, 0, 0.1]) gs.push(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8).translate(-0.2, 0.8, z))
    gs.push(new THREE.BoxGeometry(0.48, 0.045, 0.48).translate(0, 0.42, 0))
    g.add(malha(junta(gs), mat('#ffcf6a', 0.25, 0.75)), malha(new THREE.CylinderGeometry(0.225, 0.235, 0.09, 28).translate(0, 0.475, 0), mat('#d8124e', 0.65))); g.scale.setScalar(1.12); this.cena.add(g)
    return g
  }
  /** As cadeiras abrem em leque para a câmara, para se ver sempre quem lá está sentado. */
  private arrumar() {
    const n = this.e.fase === 'fim' ? 0 : this.e.lugares
    while (this.cadeiras.length < n) this.cadeiras.push({ g: this.cadeira(), x: 0, z: 0, ang: 0, de: null, y: 7 })
    this.cadeiras.forEach((c, i) => {
      c.g.visible = i < n; c.de = null; if (i >= n) { c.y = 7; return }
      const a = (i / n) * Math.PI * 2 + 0.3, k = n === 1 ? 0 : 1; c.x = Math.cos(a) * this.rx * k; c.z = Math.sin(a) * this.rz * k; c.ang = n === 1 ? FRENTE : Math.atan2(-Math.max(0.55, Math.abs(Math.sin(a))) * this.rx, Math.cos(a) * this.rz)
    })
  }
  protected mudou(a: EstadoCadeiras) {
    const { e } = this
    if (this.outros(a)) this.chamar((i, n) => { const [x, z] = this.roda(i, n); return [x, 0, z] })
    if (e.fase !== a.fase) { this.desde = 0; if (e.fase === 'jogo' || e.fase === 'fim' || e.fase === 'pronto') { this.arrumar(); for (const b of this.buracos.values()) this.cena.remove(b); this.buracos.clear() } if (e.fase === 'sentar') this.abana = 0.5 }
    // só se senta na TV quem já se sentou no telemóvel; na dúvida, espera-se pelas contas
    const senta = e.fase === 'sentar' ? e.vivos.filter(id => e.tempos[id] !== undefined && e.tempos[id] < 90_000) : e.fase === 'ronda' ? e.vivos.filter(id => !e.saem.includes(id)) : []
    if (e.fase === 'ronda') for (const c of this.cadeiras) if (c.de && e.saem.includes(c.de)) c.de = null
    for (const id of senta) {
      if (this.cadeiras.some(c => c.de === id)) continue
      const q = this.atores.get(id), livres = this.cadeiras.filter(c => c.g.visible && !c.de); if (!q || !livres.length) continue
      livres.sort((x, y) => Math.hypot(x.x - q.p.x, x.z - q.p.z) - Math.hypot(y.x - q.p.x, y.z - q.p.z))[0].de = id
    }
  }
  private sentado(a: Ator, c: Cadeira, dt: number) {
    const fx = Math.cos(c.ang), fz = -Math.sin(c.ang)
    if (Math.hypot(a.p.x - c.x, a.p.z - c.z) > 0.42 && a.p.y < 0.02) { if (this.vai(a, c.x + fx * 0.36, c.z + fz * 0.36, dt, 8.5)) return }
    const k = 1 - Math.exp(-dt * 12); a.p.x += (c.x + fx * 0.05 - a.p.x) * k; a.p.z += (c.z + fz * 0.05 - a.p.z) * k; a.p.y += (0.16 - a.p.y) * k; this.vira(a, c.ang, dt, 16)
    const s = Math.sin(this.tempo * 5 + a.i); a.b.pose({ be: 0.7, bd: 0.7, ce: 0.5, cd: 0.5, abre: 0.2, pe: 1.5 + s * 0.05, pd: 1.5 - s * 0.05, je: 1.35 + s * 0.2, jd: 1.35 - s * 0.2, gesto: 'senta' }); a.b.humor = 'riso'
  }
  protected passo(dt: number) {
    const { e, tempo: T } = this, dança = e.fase === 'jogo', vivos = this.vivos(); this.desde += dt
    if (dança) this.volta -= dt * (0.55 + 0.25 * Math.sin(T * 0.8))
    this.bola.rotation.y = T * 0.5; this.pintas.rotation.y = T * (dança ? 0.4 : 0.08); (this.pintas.material as THREE.MeshBasicMaterial).opacity = e.fase === 'sentar' ? 0.06 : 0.3
    this.alerta.intensity += ((e.fase === 'sentar' ? 420 : 0) - this.alerta.intensity) * (1 - Math.exp(-dt * 12))
    for (const c of this.cadeiras) { if (c.y > 0) { c.y = Math.max(0, c.y - dt * 14); if (!c.y && c.g.visible) this.nuvem(c.x, 0.05, c.z, 4, 0.8, 0.13) } c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.ang }
    vivos.forEach((a, i) => {
      if (a.voa >= 0) return
      const id = a.b.g.id, c = this.cadeiras.find(q => q.de === id)
      if (c && (e.fase === 'sentar' || e.fase === 'ronda')) return this.sentado(a, c, dt)
      if (a.p.y > 0) a.p.y = Math.max(0, a.p.y - dt * 2)
      if (e.fase === 'ronda' && e.saem.includes(id)) {
        // vem para a frente, para toda a gente ver quem é
        const s = Math.sin(T * 5), k = e.saem.indexOf(id)
        if (this.desde < 1.7) { if (this.vai(a, (k - (e.saem.length - 1) / 2) * 1.35, this.rz + 1.2, dt, 6.5)) return; this.vira(a, FRENTE, dt); a.b.pose({ be: 0.5 + s * 0.1, bd: 0.5 - s * 0.1, abre: 0.9, ce: 1.2, cd: 1.2, gesto: 'triste' }); a.b.humor = 'triste'; a.b.gira = s * 0.1; return }
        // abre-se um alçapão
        this.vira(a, FRENTE, dt)
        let b = this.buracos.get(id); if (!b) { b = new THREE.Mesh(new THREE.CircleGeometry(0.52, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#12020c' })); b.position.set(a.p.x, 0.02, a.p.z); this.cena.add(b); this.buracos.set(id, b) }
        const u = this.desde - 1.7; b.scale.setScalar(Math.max(0.01, suave(0, 0.18, u) * (1 - suave(1, 1.25, u))))
        if (u > 0.3) { a.p.y = -4.5 * (u - 0.3) ** 2 * 2; a.b.grupo.visible = a.p.y > -2; a.fora = true } a.b.pose({ be: 2.7 + s * 0.3, bd: 2.7 - s * 0.3, abre: -0.3, gesto: 'cai' }); a.b.humor = 'susto'; return
      }
      if (e.fase === 'fim') { if (!this.vai(a, (i - (vivos.length - 1) / 2) * 1.1, 0.8, dt)) { a.b.festeja(T); this.vira(a, FRENTE, dt) } return }
      if (dança || e.fase === 'pronto') {
        const [x, z] = this.roda(i, vivos.length)
        if (Math.hypot(x - a.p.x, z - a.p.z) > 0.7) { this.vai(a, x, z, dt, 5); return }
        a.p.x += (x - a.p.x) * (1 - Math.exp(-dt * 7)); a.p.z += (z - a.p.z) * (1 - Math.exp(-dt * 7))
        if (dança) { a.b.festeja(T + a.i * 0.4); this.vira(a, FRENTE + 0.7 * Math.sin(T * 0.9 + a.i), dt, 5) } else { a.b.parado(T + a.i); this.vira(a, FRENTE, dt) }
      } else { const s = Math.sin(T * 16 + a.i); a.b.pose({ be: 1.2 + s * 0.3, bd: 1.2 - s * 0.3, abre: 0.5, je: 0.4, jd: 0.4, salta: Math.abs(s) * 0.05, gesto: 'procura' }); a.b.humor = 'susto'; a.b.cabeca.vira = s * 0.5; this.vira(a, FRENTE, dt) }
    })
    const fim = e.fase === 'fim'; if (fim) this.festa(8, 5.5)
    const l = Math.max(4, e.lugares); this.enquadrar(fim ? 7 : 6.6 + l * 0.42, fim ? 4.6 : 4.6 + l * 0.17, 15)
    this.puxa(this.olho, 0, fim ? 4.6 : 7.4, 13, dt); this.puxa(this.alvo, 0, fim ? 1.3 : 0.75, 0, dt)
    this.acaba(dt, dança ? 1 : fim ? 1 : 0.15, dança || fim ? 1 : 0.4)
  }
}
