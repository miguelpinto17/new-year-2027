import type * as THREE from 'three'
import { Boneco, type Gente } from './boneco'
import { confetes } from './cenario'
import type { OpcoesMini } from './estado'
import type { Pedacos } from './palco'

/** Papelinhos a chover quando se sabe quem ganhou: primeiro muitos, depois só alguns. */
export class Festejo {
  private p: Pedacos
  private t = 0
  constructor(cena: THREE.Scene, chao: number, private e: number, n = 160) { this.p = confetes(n, chao); this.p.malha.visible = false; cena.add(this.p.malha) }
  /** x, y e z são o sítio de onde caem; largo é a largura da chuva */
  passo(dt: number, ganha: 0 | 1 | null, x: number, y: number, z: number, largo: number) {
    if (ganha === null) { this.t = 0; this.p.malha.visible = false; return }
    const antes = this.t, ritmo = antes < 0.6 ? 90 : 22
    this.t += dt; this.p.malha.visible = true
    for (let k = Math.floor(this.t * ritmo) - Math.floor(antes * ritmo); k > 0; k--) this.p.solta(x + (Math.random() - 0.5) * largo, y, z + (Math.random() - 0.5) * largo * 0.4, [0, -0.1, 0], 0.14, this.e, 2.6)
    this.p.passo(dt)
  }
}

/** Os dois jogadores em ponto pequeno, atrás da mesa, a reagir ao que se passa. */
export class Torcida {
  private b: Boneco[]
  constructor(cena: THREE.Scene, op: OpcoesMini, sitios: [number, number, number][], escala: number, roda = -Math.PI / 2) {
    this.b = (op.gente ?? []).map((g: Gente, i) => {
      const b = new Boneco(g, op.cores[i]); b.nome.visible = false
      b.grupo.position.set(...sitios[i]); b.grupo.rotation.y = roda; b.grupo.scale.setScalar(escala); cena.add(b.grupo)
      return b
    })
  }
  passo(t: number, cam: THREE.Camera, ganha: 0 | 1 | null, aflito: (i: number) => boolean) {
    cam.updateMatrixWorld()
    this.b.forEach((b, i) => {
      if (ganha === i) b.festeja(t)
      else if (ganha !== null) { b.pose({ be: 0.1, bd: 0.1, inclina: 0.3 }); b.humor = 'triste'; b.gira = Math.sin(t * 1.5) * 0.06 + 0.15 }
      else if (aflito(i)) { b.pose({ be: 2.5, bd: 2.5, abre: 0.3, ce: 1.2, cd: 1.2 }); b.humor = 'susto'; b.gira = Math.sin(t * 13) * 0.1 }
      else b.parado(t + i * 2)
      b.encara(cam)
    })
  }
}
