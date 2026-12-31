import * as THREE from 'three'
import { Arena3D, FRENTE, type EstadoArena } from './arena3d'
import { clarao, degrade } from './cenario'
import { limita, malha, mat, mistura, tela, torno, type OpcoesPalco } from './palco'

export interface EstadoBomba extends EstadoArena { fase: 'pronto' | 'contagem' | 'jogo' | 'bum' | 'fim'; bombas: { com: string; de: string | null; v: number }[] }
interface Bola { g: THREE.Group; corpo: THREE.MeshStandardMaterial; aura: THREE.Sprite; faisca: THREE.Sprite; pavio: THREE.Mesh; com: string; v: number; voo: number; de: THREE.Vector3 }

const listas = (x: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number) => { x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip(); x.fillStyle = '#ffd400'; x.fillRect(x0, y0, w, h); x.fillStyle = '#1b1016'; for (let i = -h; i < w + h; i += 56) { x.beginPath(); x.moveTo(x0 + i, y0 + h); x.lineTo(x0 + i + 28, y0 + h); x.lineTo(x0 + i + 28 + h, y0); x.lineTo(x0 + i + h, y0); x.fill() } x.restore() }

/** Um semicírculo de gente nervosa a atirar bombas uns aos outros. */
export class Bomba3D extends Arena3D<EstadoBomba> {
  private bolas: Bola[] = []
  private aperto = 0
  private brilho!: THREE.PointLight
  private flash!: THREE.Sprite
  private sirenes: { g: THREE.Group; m: THREE.MeshStandardMaterial }[] = []
  constructor(o: OpcoesPalco, e: EstadoBomba) { super(o, e) }

  protected montar() {
    this.cena.background = degrade(['#120308', '#3a0a12', '#7a1c0c']); this.cena.fog = new THREE.Fog('#4a0f10', 20, 46); this.ambiente(0.65, '#2a0a10')
    const n = this.e.gente.length, rx = 3 + n * 0.19, rz = 2.3 + n * 0.12
    const topo = tela(1024, 1024, x => {
      x.fillStyle = '#3b2a33'; x.fillRect(0, 0, 1024, 1024); x.strokeStyle = '#2a1c24'; x.lineWidth = 4; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 1024); x.moveTo(0, i * 128); x.lineTo(1024, i * 128); x.stroke() }
      x.fillStyle = '#58434d'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (const [a, b] of [[14, 14], [114, 14], [14, 114], [114, 114]]) { x.beginPath(); x.arc(i * 128 + a, j * 128 + b, 4, 0, 7); x.fill() }
      x.save(); x.beginPath(); x.arc(512, 512, 505, 0, 7); x.arc(512, 512, 455, 0, 7, true); x.clip(); listas(x, 0, 0, 1024, 1024); x.restore()
      x.beginPath(); x.arc(512, 512, 210, 0, 7); x.fillStyle = '#e0301e'; x.fill(); x.lineWidth = 14; x.strokeStyle = '#ffd400'; x.stroke()
      x.fillStyle = '#ffd400'; x.font = '150px Shrikhand, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BUM', 512, 526)
    })
    this.chaoEscuro('#4a1a1a', -0.5); this.palco(rx + 0.8, rz + 0.7, topo, '#3a1c22', '#ff5a1f'); this.efeitos('#6a5560')
    this.sala({ larg: 17, z: -rz - 2.4, texto: 'Passa a bomba!', cores: ['#ff5a1f', '#ffd400', '#ff2f4d'] })
    for (const x of [-rx - 1.5, rx + 1.5]) {
      const g = new THREE.Group(), m = mat('#ff2a1a', 0.2, 0, { emissive: '#ff2a1a', emissiveIntensity: 1.5, transparent: true, opacity: 0.9 }), poste = malha(new THREE.CylinderGeometry(0.09, 0.13, 2.4, 16), mat('#ffd400', 0.4, 0.3)); poste.position.y = 0.7
      const cupula = new THREE.Mesh(torno([[0.24, 0], [0.24, 0.2], [0.18, 0.36], [0, 0.42]], 24), m); cupula.position.y = 1.9; const luz = clarao('#ff3a1a', 2.6, 0.8); luz.position.y = 2.1
      g.add(poste, cupula, luz); g.position.set(x, -0.5, -0.6); this.cena.add(g); this.sirenes.push({ g, m })
    }
    this.foco('#ffe2c2', 420, [0, 11, 7], [0, 0, 0], 0.72); this.cena.add(new THREE.HemisphereLight('#ffd9c2', '#5a1420', 0.75))
    this.brilho = new THREE.PointLight('#ff4a1a', 0, 7, 1.6); this.cena.add(this.brilho)
    this.flash = clarao('#fff0c0', 1, 0); this.flash.material.depthTest = false; this.cena.add(this.flash)
    this.chamar((i, k) => this.sitio(i, k)); this.mudouBombas()
  }
  /** Ferradura aberta para a câmara, que encolhe à medida que saem pessoas. */
  private sitio(i: number, n: number): [number, number, number] {
    if (n === 1) return [0, 0, 0.6]
    const rx = 1.15 + n * 0.235, rz = 0.9 + n * 0.15, a = n === 2 ? (i ? 0 : Math.PI) : -0.32 + (i / (n - 1)) * (Math.PI + 0.64)
    return [Math.cos(a) * rx, 0, -Math.sin(a) * rz + rz * 0.35]
  }
  private bola(): Bola {
    const g = new THREE.Group(), corpo = mat('#17141c', 0.18, 0.35, { emissive: '#ff2200', emissiveIntensity: 0 }), latao = mat('#e0a83a', 0.25, 0.9)
    const pavio = malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.34, 0], [0.02, 0.47, 0], [0.1, 0.55, 0], [0.2, 0.53, 0]].map(p => new THREE.Vector3(...p as [number, number, number]))), 14, 0.022, 7), mat('#e9d7b0', 0.9))
    const faisca = clarao('#ffc84a', 0.75, 1), aura = clarao('#ff3a1a', 2, 0.4), tampa = malha(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 20), latao); tampa.position.y = 0.32; faisca.position.set(0.21, 0.53, 0)
    g.add(malha(new THREE.SphereGeometry(0.32, 36, 24), corpo), tampa, pavio, faisca, aura); this.cena.add(g)
    return { g, corpo, aura, faisca, pavio, com: '', v: -1, voo: 1, de: new THREE.Vector3() }
  }
  private mudouBombas() {
    const { bombas, fase } = this.e, ha = fase === 'jogo'
    while (this.bolas.length < bombas.length) this.bolas.push(this.bola())
    this.bolas.forEach((b, i) => {
      const q = bombas[i]; b.g.visible = !!q && ha
      if (!q) { b.com = ''; return }
      if (q.com !== b.com || q.v !== b.v) { b.de.copy(b.g.position); if (!b.com || q.v === 0) b.de.set(0, 7, 0); b.voo = 0; b.com = q.com; b.v = q.v }
    })
  }
  protected mudou(a: EstadoBomba) {
    if (this.outros(a)) this.chamar((i, k) => this.sitio(i, k))
    if (this.e.fase === 'bum' && a.fase === 'jogo') for (const q of this.e.bombas) {
      const x = this.atores.get(q.com); if (!x) continue
      this.abana = 1.6; this.flash.position.set(x.p.x, 0.9, x.p.z + 0.4); this.flash.material.opacity = 1; this.flash.scale.setScalar(2)
      for (let k = 0; k < 22; k++) { this.fumo.solta(x.p.x, 0.6, x.p.z, [0, 1.2, 0], 2.6, 0.42, 1.5); this.fagulhas.solta(x.p.x, 0.7, x.p.z, [0, 4, 0], 5, 0.09, 1.2) }
      this.lanca(x, [(x.p.x || 0.4) * 0.5, 8.4, x.p.z * 0.3 - 0.6])
    }
    if (this.e.fase === 'jogo' && a.fase !== 'jogo') this.aperto = 0
    this.mudouBombas()
  }
  protected passo(dt: number) {
    const { e, tempo: T } = this, joga = e.fase === 'jogo', vivos = this.vivos(), com = new Set(joga ? e.bombas.map(b => b.com) : [])
    if (joga) this.aperto += dt
    // quanto mais tempo passa, mais aflita fica: mas o pisca não diz quando rebenta
    const q = limita(this.aperto / 12, 0, 1), pisca = Math.sin(this.aperto * (7 + this.aperto * 0.9)) > 0 ? 1 : 0
    vivos.forEach((a, i) => {
      if (a.voa >= 0) return
      const [x, , z] = this.sitio(i, vivos.length); if (this.vai(a, x, z, dt)) return
      if (com.has(a.b.g.id)) {
        const t = Math.sin(T * 30) * 0.05 * (0.4 + q); a.b.pose({ be: 1.35 + t, bd: 1.35 - t, abre: -0.12, ce: 0.35, cd: 0.35, je: 0.3 + Math.abs(t) * 3, jd: 0.3, inclina: -0.1, salta: Math.abs(Math.sin(T * 13)) * 0.04, gesto: 'segura' }); a.b.humor = 'susto'; a.b.gira = t; this.vira(a, FRENTE, dt)
      } else if (e.fase === 'fim') { a.b.festeja(T); this.vira(a, FRENTE, dt) }
      else if (joga) {
        // todos de olho na bomba, a encolher-se para o outro lado
        const b = this.bolas[0]?.g.position, d = b ? b.x - a.p.x : 0, perto = b ? Math.max(0, 1 - Math.abs(d) / 2.6) : 0, r = Math.sin(T * 6 + a.i * 2)
        a.b.pose({ be: 0.5 + perto * 1.4 + r * 0.1, bd: 0.5 + perto * 1.4 - r * 0.1, abre: 0.25, ce: 1.5, cd: 1.5, je: 0.25 + 0.1 * r, jd: 0.25 - 0.1 * r, salta: Math.max(0, r) * 0.05, inclina: -perto * 0.22, gesto: 'aflito' }); if (perto > 0.3) a.b.humor = 'susto'; this.vira(a, FRENTE - limita(d * 0.16, -0.7, 0.7), dt)
      } else { a.b.parado(T + a.i); this.vira(a, FRENTE, dt) }
    })
    for (const a of this.atores.values()) if (a.voa >= 0 && a.b.grupo.visible) this.voar(a, dt)
    this.brilho.intensity = 0
    for (const b of this.bolas) {
      if (!b.g.visible) continue
      const a = this.atores.get(b.com); if (!a) continue
      const mao = [a.p.x + Math.cos(a.vira) * 0.46, 0.74, a.p.z - Math.sin(a.vira) * 0.46]
      b.voo = Math.min(1, b.voo + dt / 0.42); const u = b.voo
      b.g.position.set(mistura(b.de.x, mao[0], u), mistura(b.de.y, mao[1], u) + Math.sin(u * Math.PI) * (b.v ? 1.7 : 0), mistura(b.de.z, mao[2], u)); b.g.rotation.set(u < 1 ? u * 9 : Math.sin(T * 24) * 0.06, 0, u < 1 ? u * 5 : Math.sin(T * 21) * 0.08)
      b.g.scale.setScalar((1.12 + 0.16 * q) * (1 + pisca * 0.09 * (0.3 + q))); b.corpo.emissiveIntensity = pisca * (0.08 + 0.5 * q); b.aura.material.opacity = 0.18 + pisca * (0.25 + 0.5 * q); b.aura.scale.setScalar(1.7 + q)
      b.faisca.scale.setScalar(0.5 + Math.random() * 0.5)
      if (Math.random() < 0.7) { const f = b.faisca.getWorldPosition(new THREE.Vector3()); this.fagulhas.solta(f.x, f.y, f.z, [0, 1.4, 0], 1, 0.03, 0.4) }
      this.brilho.position.copy(b.g.position); this.brilho.position.z += 0.7; this.brilho.intensity = 5 + pisca * 14 * q
    }
    const f = this.flash.material; f.opacity *= Math.exp(-dt * 4); this.flash.scale.multiplyScalar(1 + dt * 9 * f.opacity)
    this.sirenes.forEach(({ m }, i) => { m.emissiveIntensity = joga || e.fase === 'bum' ? 0.4 + 2 * Math.max(0, Math.sin(T * 6 + i * 3.1)) : 0.5 })
    if (e.fase === 'fim') this.festa(8, 5)
    const n = Math.max(3, vivos.length), fim = e.fase === 'fim'
    this.enquadrar(fim ? 7.5 : 5 + n * 0.52, fim ? 4.6 : 4 + n * 0.13, 15)
    this.puxa(this.olho, 0, 5.8, 13.6, dt); this.puxa(this.alvo, 0, fim ? 1.25 : 0.95, 0, dt)
    this.acaba(dt, e.fase === 'bum' ? 1 : joga ? 0.35 + q * 0.4 : 0.5, joga ? 0.5 : 1)
  }
}
