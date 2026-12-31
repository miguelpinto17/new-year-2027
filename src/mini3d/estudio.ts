import * as THREE from 'three'
import { clarao, Feixes, rasto, trelica } from './cenario'
import { Fila, type EstadoFila } from './fila'
import { algarismo } from './letras'
import { mistura, tela, type OpcoesPalco } from './palco'

export interface EstadoEstudio extends EstadoFila {
  /** cor da parede, cor das luzes e as letras em relevo de cada jogo */
  cenario: { fundo: string; luz: string; letras: string[] }
  /** altura do ecrã ocupada pela barra de baixo, de 0 a 1 */
  base: number
  /** com o ecrã cheio de texto, ficam só o cenário e as luzes */
  mostra: boolean
}

/** Parte do ecrã que cabe ao grupo. */
export const ALTURA = 0.27
const ALTO = 2.45, DIST = 16, H = ALTO / ALTURA, FUNDO = -7, ARCO = -3, COLUNAS = 11, LINHAS = 5

/** Estúdio de concurso: parede com as letras do jogo em relevo, moldura de lâmpadas, projetores, e o grupo na pista. */
export class Estudio extends Fila<EstadoEstudio> {
  private relevo: THREE.InstancedMesh[] = []
  private lampadas!: THREE.InstancedMesh
  private feixes!: Feixes
  private varre!: THREE.SpotLight
  private o3 = new THREE.Object3D()
  private tom = new THREE.Color()
  private onda = 9
  constructor(o: OpcoesPalco, e: EstadoEstudio) { super(o, e) }

  protected largura() { return H * this.aspeto }
  private get meio() { return H * (0.5 - this.e.base - ALTURA * 0.05) }

  protected cenario() {
    const { fundo, luz, letras } = this.e.cenario, cor = new THREE.Color(fundo), relevo = cor.clone().lerp(new THREE.Color(luz), 0.05).multiplyScalar(0.62)
    const escuro = `#${cor.clone().multiplyScalar(0.2).getHexString()}`, css = `#${cor.clone().multiplyScalar(0.9).getHexString()}`
    const parede = new THREE.Mesh(new THREE.PlaneGeometry(44, 24), new THREE.MeshBasicMaterial({ toneMapped: false, map: tela(512, 280, x => { const g = x.createRadialGradient(256, 150, 20, 256, 150, 290); g.addColorStop(0, css); g.addColorStop(0.55, css); g.addColorStop(1, escuro); x.fillStyle = g; x.fillRect(0, 0, 512, 280) }) }))
    parede.position.set(0, 4, FUNDO - 0.9); this.cena.add(parede)
    const m = new THREE.MeshStandardMaterial({ color: relevo, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.35 })
    this.relevo = letras.map(l => { const { geo } = algarismo(l, 0.3); geo.translate(0, -0.36, 0); const r = new THREE.InstancedMesh(geo, m, COLUNAS * LINHAS); r.frustumCulled = false; r.receiveShadow = false; this.cena.add(r); return r })
    // pista: quadrados da cor do jogo, com brilho
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(44, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.15, map: tela(1408, 448, x => { for (let i = 0; i < 44; i++) for (let j = 0; j < 14; j++) { const v = 0.32 + 0.5 * Math.abs(Math.sin(i * 12.9 + j * 78.2)) ; x.fillStyle = `#${this.tom.copy(cor).lerp(new THREE.Color(luz), 0.16 * v).multiplyScalar(0.45 + v * 0.6).getHexString()}`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30) } }) }))
    chao.position.set(0, -0.005, FUNDO - 0.9 + 7); chao.receiveShadow = true; this.cena.add(chao)
    const fio = new THREE.Mesh(new THREE.BoxGeometry(44, 0.09, 0.05), new THREE.MeshBasicMaterial({ color: luz, toneMapped: false })); fio.position.set(0, 0.06, FUNDO - 0.5); this.cena.add(fio)
    const reflexo = rasto(luz, 44, 3.4, 0.35); reflexo.position.set(0, 0.01, FUNDO + 0.3); this.cena.add(reflexo)
    this.lampadas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), 170); this.lampadas.frustumCulled = false; this.cena.add(this.lampadas)
    const tr = trelica(30); tr.position.set(0, this.meio + 6.1, FUNDO + 1.6); this.cena.add(tr)
    this.feixes = new Feixes([-9.5, -5.7, 5.7, 9.5].map(x => [x, this.meio + 5.9, FUNDO + 1.6]), 11, 1.7, [luz, '#ffffff'], 0.13); this.cena.add(this.feixes.grupo)
    for (const s of [-1, 1]) { const b = clarao(luz, 9, 0.16); b.position.set(s * 9.5, 1.2, FUNDO + 1); this.cena.add(b) }
    this.varre = this.foco('#ffffff', 170, [0, 9, 3], [0, 4, FUNDO], 0.42, false)
  }
  protected mudou(a: EstadoEstudio) { super.mudou(a); if (a.marca !== this.e.marca) this.onda = 0 }

  protected filmar() {
    const T = this.tempo, y = this.meio, o = this.o3, dt = this.dt; this.onda += dt
    this.enquadrar(1, H, DIST); this.cam.position.set(0, y, DIST); this.cam.lookAt(0, y, 0); this.cam.updateMatrixWorld()
    // as letras ondulam devagar; a cada carta nova passa por elas uma vaga
    const larg = this.largura() * 1.5
    this.relevo.forEach((r, q) => {
      let n = 0
      for (let l = 0; l < LINHAS; l++) for (let c = 0; c < COLUNAS; c++) {
        const i = l * COLUNAS + c; if (i % this.relevo.length !== q) continue
        const u = (c + (l % 2 ? 0.5 : 0)) / COLUNAS, vaga = Math.max(0, 1 - Math.abs(this.onda * 1.5 - u - l * 0.08) * 4)
        o.position.set((u - 0.5) * larg, y - 4.6 + l * 2.7, FUNDO + vaga * 0.9); o.rotation.set(0.12 * Math.sin(T * 0.6 + l), 0.3 * Math.sin(T * 0.45 + c * 0.7 + l) + vaga * 1.2, -0.12); o.scale.setScalar(2.3 + vaga * 0.35); o.updateMatrix(); r.setMatrixAt(n++, o.matrix)
      }
      r.count = n; r.instanceMatrix.needsUpdate = true
    })
    // moldura de lâmpadas, sempre rente às margens do ecrã
    const k = (DIST - ARCO) / DIST, mx = (this.largura() / 2) * k - 0.2, cima = y + (H / 2) * k - 0.2, baixo = 0.1, alt = cima - baixo, total = alt * 2 + mx * 2, N = this.lampadas.count, luz = this.tom.set(this.e.cenario.luz), acende = Math.max(0, 1 - this.onda * 1.2)
    for (let i = 0; i < N; i++) {
      const d = ((i + 0.5) / N) * total
      if (d < alt) o.position.set(-mx, baixo + d, ARCO); else if (d < alt + mx * 2) o.position.set(-mx + d - alt, cima, ARCO); else o.position.set(mx, cima - (d - alt - mx * 2), ARCO)
      o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.lampadas.setMatrixAt(i, o.matrix)
      const v = Math.max(acende, (i - Math.floor(T * 7)) % 4 === 0 || (i - Math.floor(T * 7)) % 4 === -0 ? 1 : 0.22); this.lampadas.setColorAt(i, this.cor2.copy(luz).lerp(BRANCO, 0.35 * v).multiplyScalar(0.25 + v * 1.1))
    }
    this.lampadas.instanceMatrix.needsUpdate = true; this.lampadas.instanceColor!.needsUpdate = true
    this.varre.target.position.x = mistura(-8, 8, 0.5 + 0.5 * Math.sin(T * 0.5)); this.feixes.passo(T)
  }
  private cor2 = new THREE.Color()
}
const BRANCO = new THREE.Color('#ffffff')
