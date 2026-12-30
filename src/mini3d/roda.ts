import * as THREE from 'three'
import { limita, malha, mat, Palco, tela, torno, type OpcoesPalco } from './palco'

export interface EstadoRoda { fase: 'espera' | 'gira' | 'fim'; fatia: number }
const DURA = 5.2, VOLTAS = 7, PINOS = 24

/** Roda da sorte de feira: pinos dourados, lingueta de couro que vai batendo e lâmpadas à volta. */
export class Roda3D extends Palco<EstadoRoda> {
  private disco = new THREE.Group()
  private lingua = new THREE.Group()
  private lampadas: THREE.MeshStandardMaterial[] = []
  private t = 0
  private ang = 0
  private dobra = 0
  private pino = 0
  constructor(o: OpcoesPalco, e: EstadoRoda, private nomes: string[], private cores: string[], private tique: () => void) { super(o, e) }

  protected montar() {
    const n = this.nomes.length, passo = (Math.PI * 2) / n
    this.ambiente(0.8, '#2a0838')
    const face = tela(1536, 1536, x => {
      x.translate(768, 768)
      this.nomes.forEach((nome, i) => {
        const a = i * passo - Math.PI / 2
        x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 768, a, a + passo); x.closePath(); x.fillStyle = this.cores[i]; x.fill()
        const g = x.createRadialGradient(0, 0, 120, 0, 0, 768); g.addColorStop(0, 'rgba(42,0,56,.32)'); g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(42,0,56,.2)'); x.fillStyle = g; x.fill()
        x.lineWidth = 9; x.strokeStyle = '#2a0038'; x.stroke()
        x.save(); x.rotate(a + passo / 2); x.fillStyle = '#2a0038'; x.textAlign = 'right'; x.textBaseline = 'middle'
        let f = 98; do x.font = `${f}px Shrikhand, serif`; while (x.measureText(nome).width > 470 && (f -= 3))
        x.fillText(nome, 668, 6); x.restore()
      })
    })
    const ouro = mat('#e8b64c', 0.22, 1), roxo = mat('#4a0f66', 0.35, 0.25)
    this.disco.add(malha(new THREE.CylinderGeometry(1, 1, 0.09, 96, 1, true).rotateX(Math.PI / 2), roxo))
    const f = malha(new THREE.CircleGeometry(1, 96), new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.3 })); f.position.z = 0.045; this.disco.add(f)
    const aro = malha(new THREE.TorusGeometry(1, 0.026, 16, 96), ouro); aro.position.z = 0.045; this.disco.add(aro)
    for (let i = 0; i < PINOS; i++) { const a = (i / PINOS) * Math.PI * 2 + Math.PI / 2, p = malha(torno([[0.013, 0], [0.013, 0.05], [0.02, 0.056], [0.018, 0.072], [0, 0.078]], 14).rotateX(Math.PI / 2), ouro); p.position.set(Math.cos(a) * 0.945, Math.sin(a) * 0.945, 0.045); this.disco.add(p) }
    const cubo = malha(torno([[0.15, 0], [0.15, 0.03], [0.12, 0.055], [0.085, 0.06], [0.07, 0.095], [0, 0.115]], 40).rotateX(Math.PI / 2), ouro); cubo.position.z = 0.045; this.disco.add(cubo)
    // a moldura fica quieta, com as lâmpadas
    const fixa = malha(new THREE.TorusGeometry(1.1, 0.07, 20, 96), roxo); fixa.scale.z = 0.8; this.cena.add(fixa)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + 0.11, m = mat('#7a5410', 0.3, 0, { emissive: '#ffcf5a', emissiveIntensity: 1 }), l = malha(new THREE.SphereGeometry(0.027, 14, 10), m, false)
      l.position.set(Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.055); this.lampadas.push(m); this.cena.add(l)
    }
    const s = new THREE.Shape(); s.moveTo(-0.07, 0.05); s.quadraticCurveTo(0, 0.12, 0.07, 0.05); s.lineTo(0.016, -0.2); s.quadraticCurveTo(0, -0.225, -0.016, -0.2); s.closePath()
    const couro = malha(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }), mat('#f6f2ff', 0.4))
    this.lingua.add(couro); const parafuso = malha(new THREE.SphereGeometry(0.03, 16, 12), ouro); parafuso.position.set(0, 0.035, 0.03); this.lingua.add(parafuso)
    this.lingua.position.set(0, 1.12, 0.125); this.cena.add(this.lingua, this.disco)
    const l = new THREE.DirectionalLight('#fff0dc', 2.5); l.position.set(1.6, 2.6, 3.2); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.01
    Object.assign(l.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 9 }); this.cena.add(l, new THREE.HemisphereLight('#ffd9f0', '#4a0f66', 0.45))
    if (this.e.fase !== 'espera') { this.t = this.e.fase === 'fim' ? DURA : 0; this.ang = this.alvo(this.t) }
  }
  protected mudou(a: EstadoRoda) { if (this.e.fase === 'gira' && a.fase === 'espera') this.t = 0 }
  private alvo(t: number) { const u = limita(t / DURA, 0, 1); return (1 - (1 - u) ** 3.4) * (VOLTAS - (this.e.fatia + 0.5) / this.nomes.length) * Math.PI * 2 }
  protected passo(dt: number) {
    const { e, tempo: T } = this, antes = this.ang
    if (e.fase === 'espera') this.ang = Math.sin(T * 0.7) * 0.035
    else { this.t += dt; this.ang = this.alvo(this.t) }
    this.disco.rotation.z = -this.ang
    // a lingueta é empurrada por cada pino e volta com uma mola
    const passo = (Math.PI * 2) / PINOS, k = this.ang / passo, vel = dt ? (this.ang - antes) / dt : 0, f = k - Math.floor(k)
    const empurra = e.fase === 'espera' ? 0 : f > 0.62 ? (f - 0.62) / 0.38 : 0
    this.dobra += (Math.max(empurra * 0.42, Math.min(0.5, vel * 0.055)) - this.dobra) * (1 - Math.exp(-dt * 38))
    this.lingua.rotation.z = -this.dobra
    if (Math.floor(k) !== this.pino) { this.pino = Math.floor(k); if (e.fase === 'gira') this.tique() }
    this.lampadas.forEach((m, i) => { m.emissiveIntensity = e.fase === 'fim' ? (Math.sin(T * 9) > 0 ? 3 : 0.3) : e.fase === 'gira' ? ((i + Math.floor(T * 14)) % 4 ? 0.25 : 3.2) : (i + Math.floor(T * 2)) % 2 ? 0.4 : 2 })
    this.enquadrar(2.5, 2.52, 4.4)
    this.cam.position.set(-0.75 + Math.sin(T * 0.5) * 0.12, 0.3, 4.4); this.cam.lookAt(0, 0.03, 0)
  }
}
