import * as THREE from 'three'
import type { EstadoMini, OpcoesMini } from './estado'
import { fundoBar } from './cenario'
import { Festejo, Torcida } from './torcida'
import { bokeh, madeira, malha, mat, Palco, Pedacos, tela, torno } from './palco'

interface Garrafa { i: number; x: number; g: THREE.Group; rolha: THREE.Group; p: number; rebentou: number; v: THREE.Vector3; brilho: THREE.PointLight }

export class Rolha extends Palco<EstadoMini> {
  private garrafas: Garrafa[] = []
  private espuma!: Pedacos
  private op: OpcoesMini
  private torcida: Torcida | null = null
  private festejo: Festejo | null = null
  private abana = 0
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  private garrafa(cor: string) {
    const g = new THREE.Group()
    const vidro = new THREE.MeshPhysicalMaterial({ color: '#0f2a16', roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8 })
    g.add(malha(torno([[0, 0.012], [0.03, 0.002], [0.042, 0], [0.0445, 0.006], [0.0445, 0.15], [0.0435, 0.17], [0.036, 0.2], [0.025, 0.226], [0.0175, 0.25], [0.0155, 0.27], [0.015, 0.292], [0.0172, 0.293], [0.0172, 0.3], [0.0148, 0.301]], 64), vidro))
    const papel = mat(cor, 0.34, 0.85)
    g.add(malha(torno([[0.0312, 0.2135], [0.0258, 0.2255], [0.0183, 0.2502], [0.0163, 0.27], [0.0159, 0.2905], [0.0181, 0.2915], [0.0181, 0.2965]], 40), papel))
    const rot = tela(1024, 512, x => {
      x.fillStyle = '#f7ecd2'; x.fillRect(0, 0, 1024, 512); x.strokeStyle = '#a87a2a'; x.lineWidth = 8; x.strokeRect(20, 20, 984, 472); x.lineWidth = 2; x.strokeRect(36, 36, 952, 440)
      x.fillStyle = '#2a0038'; x.textAlign = 'center'; x.font = '190px Shrikhand, serif'; x.fillText('2027', 512, 262); x.font = '62px Shrikhand, serif'; x.fillStyle = '#a3203f'; x.fillText('Passagem de Ano', 512, 366); x.font = '600 30px Rubik, sans-serif'; x.fillStyle = '#5b4520'; x.fillText('Bruto, como o grupo', 512, 430)
    })
    g.add(malha(new THREE.CylinderGeometry(0.0449, 0.0449, 0.082, 48, 1, true, -1.25, 2.5).translate(0, 0.084, 0), mat('#ffffff', 0.55, 0, { map: rot }), false))
    const rolha = new THREE.Group()
    rolha.add(malha(torno([[0, -0.018], [0.0135, -0.018], [0.0138, 0.002], [0.0165, 0.005], [0.0178, 0.014], [0.016, 0.024], [0.009, 0.0285], [0, 0.029]], 32), mat('#c69a63', 0.9)))
    const arame = mat('#d8c68a', 0.3, 1)
    for (let i = 0; i < 4; i++) { const w = malha(new THREE.TorusGeometry(0.0182, 0.0006, 6, 20, Math.PI * 0.5), arame); w.rotation.y = (i * Math.PI) / 2; w.position.y = 0.009; rolha.add(w) }
    const tampa = malha(torno([[0, 0.0302], [0.0095, 0.0298], [0.0105, 0.0278]], 24), mat(cor, 0.3, 0.9)); rolha.add(tampa)
    rolha.position.y = 0.301; g.add(rolha)
    return { g, rolha }
  }
  protected montar() {
    const { op } = this
    this.cena.background = new THREE.Color('#0c0510'); this.ambiente(0.85)
    const t = madeira('#7d5334', '#24120a', 4); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.6, 1)
    const mesa = malha(new THREE.BoxGeometry(4, 0.05, 1.2), mat('#ffffff', 0.26, 0, { map: t })); mesa.position.y = -0.025; this.cena.add(mesa)
    this.cena.add(bokeh(op.perto ? 8 : 14, 5, 2.6, -1.9, 0.6))
    const bar = fundoBar(5.4, 2.8); bar.position.set(0, 0.75, -2.3); this.cena.add(bar)
    if (op.meu === null) { this.torcida = new Torcida(this.cena, op, [[-0.52, -0.22, -0.85], [0.52, -0.22, -0.85]], 0.5); this.festejo = new Festejo(this.cena, 0.003, 0.014) }
    this.foco('#ffe0b8', 14, [0.7, 1.9, 1.4], [0, 0.15, 0], 0.5)
    this.foco('#ff4fa3', 6, [-1.4, 0.8, -0.7], [0, 0.2, 0], 0.8, false); this.foco('#4fd6ff', 5, [1.4, 0.7, -0.7], [0, 0.2, 0], 0.8, false)
    ;(op.meu === null ? [0, 1] : [op.meu]).forEach((i, k) => {
      const x = op.meu === null ? (k ? 0.17 : -0.17) : 0, { g, rolha } = this.garrafa(op.cores[i]); g.position.x = x
      const brilho = new THREE.PointLight('#ffe9b0', 0, 1.5); brilho.position.set(x, 0.42, 0.1); this.cena.add(g, brilho)
      this.garrafas.push({ i, x, g, rolha, p: 0, rebentou: 0, v: new THREE.Vector3(), brilho })
    })
    this.espuma = new Pedacos(op.perto ? 800 : 2200, new THREE.SphereGeometry(1, 8, 6), mat('#fff8e6', 0.35, 0, { emissive: '#fff2cf', emissiveIntensity: 0.22 }), 0.003, 5.5, 0.08)
    this.cena.add(this.espuma.malha)
  }
  protected passo(dt: number) {
    const { op, cam, e } = this
    const bocal = new THREE.Vector3()
    for (const b of this.garrafas) {
      const alvo = op.meu === null ? e.vivos[b.i] : op.vivo.x, preso = e.valores[b.i] !== undefined
      b.p += (alvo - b.p) * (1 - Math.exp(-dt * 7))
      if (e.valores[b.i] === -1 && !b.rebentou) { b.rebentou = 0.0001; this.abana = 1; b.v.set((b.i ? 1 : -1) * 0.5, 5.2, 0.9) }
      // agita-se cada vez mais; quando a pessoa larga, sossega
      const q = b.rebentou ? 0.25 * Math.exp(-b.rebentou * 2) : preso || alvo <= 0 ? 0 : (0.12 + b.p / 100) * 0.9, t = this.tempo
      b.g.rotation.z = q * 0.11 * Math.sin(t * 34 + b.i); b.g.rotation.x = q * 0.05 * Math.sin(t * 41); b.g.position.x = b.x + q * 0.007 * Math.sin(t * 34 + b.i); b.g.position.y = q * 0.006 * Math.abs(Math.sin(t * 17))
      if (!b.rebentou) { b.rolha.position.y = 0.301 + 0.011 * (b.p / 100) + q * 0.0012 * Math.sin(t * 90); b.brilho.intensity = 0; continue }
      const r = (b.rebentou += dt)
      b.v.y -= 9.8 * dt * 0.6; b.rolha.position.addScaledVector(b.v, dt); b.rolha.rotation.x += dt * 22; b.rolha.rotation.z += dt * 15
      b.brilho.intensity = 3.2 * Math.exp(-r * 5)
      b.g.updateWorldMatrix(true, false); b.g.localToWorld(bocal.set(0, 0.305, 0))
      const jato = Math.exp(-r * 0.9), n = Math.ceil((op.perto ? 520 : 1300) * dt * jato)
      for (let k = 0; k < n; k++) this.espuma.solta(bocal.x, bocal.y, bocal.z, [0, 0.35 + 2.1 * jato, 0.05], 0.08 + 0.3 * jato, 0.0046, 1.5)
      // e a que escorre pelo gargalo
      for (let k = 0; k < 5; k++) { const a = Math.random() * 6.28; this.espuma.solta(bocal.x + Math.cos(a) * 0.018, bocal.y, bocal.z + Math.sin(a) * 0.018, [Math.cos(a) * 0.09, 0.1, Math.sin(a) * 0.09], 0.03, 0.0045, 1.2) }
    }
    this.espuma.passo(dt)
    const pior = Math.max(...this.garrafas.map(b => (b.rebentou || e.valores[b.i] !== undefined ? 0 : b.p))) / 100
    // a câmara treme com a pressão e leva um esticão quando a rolha salta
    this.abana *= Math.exp(-dt * 6)
    const treme = (Math.max(0, pior - 0.35) * 0.0022 + this.abana * 0.009) * Math.sin(this.tempo * 61)
    if (op.meu !== null) { this.enquadrar(0.25, 0.42, 1); cam.position.set(0.06, 0.32 - pior * 0.02, 1 - pior * 0.16) ; cam.lookAt(0, 0.19 + pior * 0.03, 0) }
    else { const s = Math.sin(this.tempo * 0.3) * 0.1; this.enquadrar(0.9, 0.62, 1.25); cam.position.set(s + treme, 0.38 + treme * 0.7, 1.25 - Math.max(0, pior) * 0.07); cam.lookAt(0, 0.215, 0); this.festejo?.passo(dt, e.ganha, e.ganha ? 0.4 : -0.4, 0.68, -0.3, 0.6) }
    this.torcida?.passo(this.tempo, cam, e.ganha, i => !!this.garrafas[i]?.rebentou)
  }
}
