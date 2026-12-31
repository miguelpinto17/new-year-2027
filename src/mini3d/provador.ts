import * as THREE from 'three'
import { Boneco, CORES, type Gente } from './boneco'
import { malha, Palco, type OpcoesPalco } from './palco'

/** O espelho do telemóvel: o boneco de quem está a escolher, a festejar cada mudança. */
export class Provador extends Palco<Gente> {
  private b!: Boneco
  private festa = 0
  constructor(o: OpcoesPalco, e: Gente) { super(o, e) }
  private por() {
    if (this.b) { this.cena.remove(this.b.grupo); this.b.fechar() }
    this.b = new Boneco(this.e, CORES[0]); this.b.nome.visible = false; this.b.grupo.position.y = 0.06; this.cena.add(this.b.grupo)
  }
  protected montar() {
    this.ambiente(0.6, '#2a0838')
    this.cena.add(malha(new THREE.CylinderGeometry(0.62, 0.68, 0.12, 48), new THREE.MeshStandardMaterial({ color: '#ff2f8d', roughness: 0.4 })))
    this.foco('#fff0dc', 95, [2, 5, 5], [0, 0.8, 0], 0.4); this.foco('#ff5fae', 40, [-4, 3, 1], [0, 0.8, 0], 0.5, false); this.cena.add(new THREE.HemisphereLight('#ffe3f1', '#5a1478', 0.9))
    this.por()
  }
  festejar() { this.festa = 2.5 }
  protected mudou(a: Gente) { if (a.avatar !== this.e.avatar) this.por(); else if (this.e.aspeto) this.b.vestir(this.e.aspeto); this.festa = 1.3 }
  protected passo(dt: number) {
    const { b, tempo: T } = this
    this.festa = Math.max(0, this.festa - dt)
    if (this.festa) b.festeja(T); else b.parado(T)
    // vai rodando para os dois lados, para se ver também de perfil
    b.grupo.rotation.y = -Math.PI / 2 + Math.sin(T * 0.8) * 0.85
    this.enquadrar(1.2, 1.5, 5); this.cam.position.set(0, 1.2, 5); this.cam.lookAt(0, 0.96, 0); this.cam.updateMatrixWorld()
    b.encara(this.cam)
  }
}
