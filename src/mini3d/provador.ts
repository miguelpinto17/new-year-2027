import * as THREE from 'three'
import type { Aspeto, Parte } from '../engine/aspeto'
import { Boneco, CORES, type Gente } from './boneco'
import { Cabeca } from './cabeca'
import { malha, mistura, Palco, type OpcoesPalco } from './palco'

/** O espelho do telemóvel: o boneco de quem está a escolher, a festejar cada mudança. */
export class Provador extends Palco<Gente> {
  private b!: Boneco
  private festa = 0
  /** de 0 (corpo inteiro) a 1 (só a cabeça) */
  private zoom = 0
  private alvo = 0
  private volta = 0
  private solto = 9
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
  /** Aproxima-se da cabeça ou mostra o corpo todo. */
  aproximar(perto: boolean) { this.alvo = perto ? 1 : 0 }
  /** O dedo roda o boneco; quando se larga, fica um pouco assim e depois volta a virar-se para a frente. */
  rodar(rad: number) { this.volta += rad; this.solto = 0 }
  protected mudou(a: Gente) { if (a.avatar !== this.e.avatar) this.por(); else if (this.e.aspeto) this.b.vestir(this.e.aspeto); this.festa = 1.3 }
  protected passo(dt: number) {
    const { b, tempo: T } = this
    this.festa = Math.max(0, this.festa - dt); this.solto += dt
    this.zoom = mistura(this.zoom, this.alvo, 1 - Math.exp(-dt * 6))
    // de perto não dança, senão a cabeça foge do espelho: só se ri
    if (this.festa && this.alvo < 0.5) b.festeja(T); else { b.parado(T); if (this.festa) b.humor = 'riso' }
    if (this.solto > 2.5) { this.volta = Math.atan2(Math.sin(this.volta), Math.cos(this.volta)); this.volta *= Math.exp(-dt * 3) }
    // vai rodando para os dois lados, para se ver também de perfil
    b.grupo.rotation.y = -Math.PI / 2 + this.volta + (this.solto > 2.5 ? Math.sin(T * 0.8) * mistura(0.85, 0.5, this.zoom) : 0)
    const z = this.zoom, y = mistura(0.8, 1.13, z)
    this.enquadrar(mistura(1.2, 0.8, z), mistura(1.72, 0.86, z), 5); this.cam.position.set(0, mistura(1.2, 1.25, z), 5); this.cam.lookAt(0, y, 0); this.cam.updateMatrixWorld()
    b.encara(this.cam)
  }
}

/** Tira retratos pequenos da cabeça, um para cada opção. Usa um só desenhador, para não gastar o telemóvel. */
export class Retratos {
  private r: THREE.WebGLRenderer
  private cena = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(17, 1, 0.1, 20)
  private c = new Cabeca(1)
  private quadro = 0
  constructor(private lado = 168) {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.r.setSize(lado, lado, false)
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.1
    const l = new THREE.DirectionalLight('#fff0dc', 2.6), p = new THREE.DirectionalLight('#ff5fae', 0.9), g = new THREE.Group()
    l.position.set(2, 3, 5); p.position.set(-4, 1, 1)
    g.add(this.c.malha); g.rotation.y = -Math.PI / 2 + 0.42
    this.cena.add(l, p, new THREE.HemisphereLight('#ffffff', '#8a4aa0', 1.9), g)
  }
  /** Um por fotograma, para o espelho não prender. Um pedido novo anula o anterior. */
  tirar(pedidos: { aspeto: Aspeto; parte: Parte; tela: HTMLCanvasElement }[]) {
    cancelAnimationFrame(this.quadro)
    const fila = [...pedidos], um = () => {
      const p = fila.shift(); if (!p) return
      const alto = p.parte === 'topo', baixo = p.parte === 'barba', cara = p.parte === 'olhos' || p.parte === 'boca'
      this.c.vestir(p.aspeto)
      // cada parte tem o seu enquadramento: os chapéus precisam de espaço em cima, as barbas em baixo
      this.cam.position.set(0, alto ? 0.5 : 0.25, 5.4); this.cam.lookAt(0, alto ? 0.2 : baixo || p.parte === 'boca' ? -0.1 : 0.02, 0); this.cam.fov = alto ? 17.5 : p.parte === 'corte' ? 17 : cara ? 10.5 : 15.5; this.cam.updateProjectionMatrix()
      this.r.render(this.cena, this.cam)
      p.tela.width = p.tela.height = this.lado; p.tela.getContext('2d')?.drawImage(this.r.domElement, 0, 0)
      this.quadro = requestAnimationFrame(um)
    }
    this.quadro = requestAnimationFrame(um)
  }
  fechar() { cancelAnimationFrame(this.quadro); (this.c.malha.material as THREE.Material).dispose(); this.r.dispose(); this.r.forceContextLoss() }
}
