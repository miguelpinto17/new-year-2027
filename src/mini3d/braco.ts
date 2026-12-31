import * as THREE from 'three'
import { lerMalha } from '../corrida3d/malha'
import { DEITA } from '../engine/mini'
import uBraco from './braco.bin?url'
import type { EstadoMini, OpcoesMini } from './estado'
import { fundoBar } from './cenario'
import { bokeh, limita, madeira, malha, mat, mistura, Palco, Pedacos } from './palco'
import { tomDe } from './cabeca'
import { materia, pecas, PELES, Pessoa } from './pessoa'
import { Festejo } from './torcida'

/** Os cotovelos ficam nos dois lados da mesa; os antebraços giram juntos à volta da linha que os une. */
let pedido: ReturnType<typeof lerMalha> | null = null
export const prepararBraco = () => (pedido ??= lerMalha(uBraco).catch(e => { pedido = null; throw e }))

export class Braco extends Palco<EstadoMini> {
  private maos = new THREE.Group()
  private gente: Pessoa[] = []
  private ang = 0
  private vel = 0
  private op: OpcoesMini
  private suor!: Pedacos
  private festejo: Festejo | null = null
  private bateu = false
  private abana = 0
  /** quanto a câmara já se chegou, conforme um dos braços vai a cair */
  private perigo = 0
  private readonly testa = new THREE.Vector3()
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  protected async montar() {
    const { op } = this, [p, braco] = await Promise.all([pecas(), prepararBraco()])
    this.cena.background = new THREE.Color('#0c0510'); this.cena.fog = new THREE.Fog('#0c0510', 3.5, 9); this.ambiente(0.55)
    const t = madeira('#7d5334', '#24120a', 3)
    const mesa = malha(new THREE.BoxGeometry(1.02, 0.045, 0.6), mat('#ffffff', 0.55, 0, { map: t })); mesa.position.y = -0.0225; this.cena.add(mesa)
    for (const s of [-1, 1]) { const f = malha(new THREE.BoxGeometry(1.03, 0.047, 0.012), mat('#c99a45', 0.25, 1)); f.position.set(0, -0.0225, 0.303 * s); this.cena.add(f) }
    const pe = malha(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 24), mat('#17131a', 0.35, 0.8)); pe.position.y = -0.44; this.cena.add(pe)
    op.cores.forEach((cor, i) => {
      // cada um tenta deitar o braço para o seu lado: a almofada tem a cor de quem lá quer chegar
      const a = malha(new THREE.CylinderGeometry(0.062, 0.066, 0.022, 40), mat(cor, 0.6)); a.position.set(i ? 0.315 : -0.315, 0.011, 0); this.cena.add(a)
      const m = malha(braco, materia(op.gente ? tomDe(op.gente[i]?.aspeto) : PELES[i], 0.52, 0.00012, [170, 170, 170], 'float u = length((b - vec3(.037, .33, -.018)).xz); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.02, .86, .84), diffuseColor.rgb, smoothstep(.02, .06, abs(b.y - .33))); diffuseColor.rgb *= .92 + .16 * ruido(b * 90.);'))
      m.rotation.y = i ? Math.PI : 0; this.maos.add(m)
      const g = new Pessoa(p, cor, i, { emoji: op.gente?.[i]?.avatar, aspeto: op.gente?.[i]?.aspeto }); this.gente.push(g); this.cena.add(g.grupo)
      g.osso.anteE.scale.setScalar(0.001)
    })
    this.suor = new Pedacos(36, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#cfeeff', roughness: 0.05, transparent: true, opacity: 0.8, envMapIntensity: 2.5 }), 0.004, 3.2, 0.1); this.cena.add(this.suor.malha)
    if (op.meu === null) this.festejo = new Festejo(this.cena, 0.004, 0.02)
    this.cena.add(this.maos, bokeh(op.perto ? 10 : 18, 9, 3, -4, 0.7))
    const bar = fundoBar(7.6, 3.4); bar.position.set(-3.1, 0.02, -2.5); bar.rotation.y = 0.93; this.cena.add(bar)
    this.foco('#ffdcb0', 20, [0.9, 2.2, 1.1], [0, 0.15, 0], 0.62); this.foco('#ff4fa3', 1.6, [-2.4, 1, -1.2], [0, 0.3, 0], 0.8, false); this.foco('#4fd6ff', 5, [2.4, 0.9, -1], [0, 0.3, 0], 0.8, false)
  }
  protected passo(dt: number) {
    const { e, op, cam, tempo: t } = this
    const [a, b] = [0, 1].map(i => e.valores[i] ?? e.vivos[i])
    // positivo: ganha o primeiro, que puxa para a esquerda
    let alvo = limita((a - b) / DEITA, -1, 1) * 1.08
    if (e.valores[0] !== undefined && e.valores[1] !== undefined && a !== b) alvo = a > b ? 1.36 : -1.36
    this.vel += ((alvo - this.ang) * 26 - this.vel * 7) * dt; this.ang += this.vel * dt
    const forca = e.aJogar ? 1 : 0.25, treme = forca * (0.012 + 0.012 * Math.min(1, Math.abs(this.ang))) * (Math.sin(t * 31) + Math.sin(t * 47.3))
    const z = limita(this.ang + treme, -1.37, 1.37); this.maos.rotation.z = z
    // a mão bate na mesa: estremece tudo
    const deitado = Math.abs(this.ang) > 1.25 && !e.aJogar
    if (deitado && !this.bateu) this.abana = 1
    this.bateu = deitado; this.abana *= Math.exp(-dt * 6)
    const cotovelo = new THREE.Vector3(), ombro = new THREE.Vector3(), rumo = new THREE.Vector3()
    this.gente.forEach((g, i) => {
      const s = i ? -1 : 1, meu = z * s, ganha = meu > 0.25 ? 1 : 0
      // o corpo acompanha: quem ganha cai para cima do braço, quem perde estica-se
      g.grupo.rotation.set(0, i ? -Math.PI / 2 : Math.PI / 2, 0)
      g.pose({
        tronco: [-0.36 - ganha * 0.05, 0, 0], cabeca: [0.2 + 0.03 * Math.sin(t * 9 + i) * forca, meu * 0.22 * (i ? 1 : 1), -0.12],
        bracoD: [0.85, 0.3, 0], anteD: [0.75, 0, -0.75], coxaE: [1.4, 0.15], coxaD: [1.4, 0.15], pernaE: [-1.4], pernaD: [-1.4],
      })
      // o ombro fica à distância certa do cotovelo, que nunca sai da mesa
      cotovelo.set(-0.004 * s, 0.045, 0.2 * s); g.grupo.position.set(0, 0, 0); g.grupo.updateMatrixWorld(true)
      ombro.setFromMatrixPosition(g.osso.bracoE.matrixWorld)
      g.grupo.position.copy(cotovelo).addScaledVector(rumo.set(0.03 * s - Math.sin(z) * 0.12, 0.8 + 0.02 * Math.sin(t * 2.3 + i), 0.6 * s).normalize(), 0.268).sub(ombro)
      g.aponta('bracoE', cotovelo)
    })
    if (op.meu === null) {
      const w = Math.sin(t * 0.23) * 0.16
      this.perigo = mistura(this.perigo, e.ganha !== null ? 0 : limita(Math.abs(this.ang), 0, 1), 1 - Math.exp(-dt * 2))
      const q = this.perigo, s = this.abana * 0.014 * Math.sin(t * 58)
      this.enquadrar(mistura(2, 1.88, q), mistura(1.28, 1.18, q), 1.9); cam.position.set(1.5 + w * 0.4, 0.66 + s, 1.1 - w); cam.lookAt(0, mistura(0.32, 0.3, q) + s, 0)
      this.festejo?.passo(dt, e.ganha, 0.35, 0.95, e.ganha ? -0.3 : 0.5, 0.9)
    }
    cam.updateMatrixWorld()
    // gotas de suor de quem está a perder
    if (e.aJogar && Math.floor(t * 5) !== Math.floor((t - dt) * 5)) this.gente.forEach((g, i) => { if (Math.random() < 0.25 + Math.max(0, -z * (i ? -1 : 1))) { this.testa.set(0.12, 0.34, 0).applyMatrix4(g.osso.cabeca.matrixWorld); this.suor.solta(this.testa.x, this.testa.y, this.testa.z, [0.25, 0.5, i ? 0.25 : -0.25], 0.3, 0.009, 0.8) } })
    this.suor.passo(dt)
    this.gente.forEach((g, i) => { if (g.cabeca) { const meu = z * (i ? -1 : 1), acabou = !e.aJogar && Math.abs(z) > 1.2; g.cabeca.humor = acabou ? (meu > 0 ? 'riso' : 'triste') : !e.aJogar ? 'serio' : meu < -0.55 ? 'susto' : 'esforco'; g.cabeca.gira = z * 0.25 + Math.sin(t * 23 + i) * 0.03 * forca; g.cabeca.encara(cam) } })
  }
}
