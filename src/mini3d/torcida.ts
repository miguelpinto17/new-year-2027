import type * as THREE from 'three'
import { Boneco, type Gente } from './boneco'
import type { OpcoesMini } from './estado'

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
