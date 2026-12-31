import * as THREE from 'three'
import { batida, CORDA_S } from '../engine/grupo'
import { Boneco, type Gente } from './boneco'
import { clarao, confetes, degrade, Feixes, Led, Plateia, rasto, trelica } from './cenario'
import { limita, mistura, madeira, malha, mat, Palco, Pedacos, suave, tela, type OpcoesPalco } from './palco'

export interface EstadoCorda { fase: 'pronto' | 'contagem' | 'jogo' | 'fim'; lados: [Gente[], Gente[]]; pos: number; vencedor: 0 | 1 | null; /** hora a que acaba o tempo; null em pausa */ fim: number | null }
export const COR_LADO = ['#ffe600', '#00d9ff'] as const
const BORDA = 1.15, ALTO = 0.62, CORRE = 1.15
/** Distância entre pessoas da mesma fila. A de trás fica no intervalo da da frente. */
const PASSO = 1.12
/** Altura do degrau da fila de trás. */
const DEGRAU = 0.46

/** Palco de madeira com um tanque de espuma ao meio. Quem perde vai lá parar. */
export class Corda3D extends Palco<EstadoCorda> {
  private gente: { b: Boneco; lado: 0 | 1; i: number; fila: number; caiu: number }[] = []
  private corda = new THREE.Group()
  private laco!: THREE.Mesh
  private espuma!: Pedacos
  private papel!: Pedacos
  private feixes!: Feixes
  private povo!: Plateia
  private led!: Led
  private degraus: THREE.Mesh[] = []
  private x = 0
  private vx = 0
  private acabou = 0
  private bate = 0
  private ultima = -1
  /** ondas no tanque, quando alguém cai lá dentro */
  private onda = 0
  private tanque!: THREE.InstancedMesh
  constructor(o: OpcoesPalco, e: EstadoCorda) { super(o, e) }

  protected montar() {
    this.cena.background = degrade(['#14031f', '#3a0a52', '#1c0528']); this.cena.fog = new THREE.Fog('#2a0838', 17, 36)
    this.ambiente(0.55, '#2a0838')
    const t = madeira('#9a5a34', '#3b1a10', 6); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1)
    const chao = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.22 })
    for (const s of [-1, 1]) {
      const p = malha(new THREE.BoxGeometry(9, 0.5, 5), chao); p.position.set(s * (BORDA + 4.5), -0.25, 0); this.cena.add(p)
      const f = malha(new THREE.BoxGeometry(0.07, 0.03, 5), mat(COR_LADO[s < 0 ? 0 : 1], 0.4, 0, { emissive: COR_LADO[s < 0 ? 0 : 1], emissiveIntensity: 1.6 }), false); f.position.set(s * (BORDA + 0.09), 0.01, 0); this.cena.add(f)
      const r = rasto(COR_LADO[s < 0 ? 0 : 1], 5, 0.9, 0.55); r.rotation.y = Math.PI / 2; r.position.set(s * (BORDA + 0.12), 0.012, 0); this.cena.add(r)
    }
    const frente = malha(new THREE.BoxGeometry(24, 0.7, 0.12), mat('#4a0f66', 0.5)); frente.position.set(0, -0.36, 2.55); this.cena.add(frente)
    // lâmpadas de camarim ao longo da boca do palco
    const lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 12, 9), new THREE.MeshBasicMaterial({ color: '#fff0c4' }), 46), lo = new THREE.Object3D()
    for (let i = 0; i < 46; i++) { lo.position.set((i - 22.5) * 0.42, -0.2, 2.64); lo.updateMatrix(); lamp.setMatrixAt(i, lo.matrix) }
    lamp.frustumCulled = false; this.cena.add(lamp)
    const brilha = rasto('#ffcf7a', 20, 0.7, 0.4); brilha.rotation.x = Math.PI / 2; brilha.position.set(0, -0.2, 2.66); this.cena.add(brilha)
    this.led = new Led(9, 2.9); this.led.grupo.position.set(2.5, 1.75, -7.4); this.cena.add(this.led.grupo)
    this.povo = new Plateia(120, (i, a, b) => { const l = i % 4; return [((Math.floor(i / 4) + 0.5) / 30 - 0.5) * (17 + l * 2) + (a - 0.5) * 0.4, -1 + l * 0.22, -3.5 - l * 0.8 - b * 0.35] }, 0.2); this.cena.add(this.povo.malha)
    const tr = trelica(22); tr.position.set(0, 4.1, -5.6); this.cena.add(tr)
    this.feixes = new Feixes([-8, -5, -2, 2, 5, 8].map(x => [x, 3.85, -5.6]), 8, 1.5); this.cena.add(this.feixes.grupo)
    this.papel = confetes(260, 0.02); this.cena.add(this.papel.malha)
    // o tanque: bolhas brancas e rosa bem juntas
    const bolha = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), mat('#ffffff', 0.35), 420), m = new THREE.Object3D(), cor = new THREE.Color()
    for (let i = 0; i < 420; i++) {
      const a = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1, b = Math.abs(Math.sin(i * 78.233) * 12543.1) % 1, c = Math.abs(Math.sin(i * 37.7) * 9631.7) % 1
      m.position.set((a - 0.5) * 2.15 * BORDA, -0.3 + c * 0.14, (b - 0.5) * 4.5); m.scale.setScalar(0.1 + c * 0.15); m.updateMatrix(); bolha.setMatrixAt(i, m.matrix); bolha.setColorAt(i, cor.set(['#ffffff', '#ffd3ea', '#ff8cc8', '#fff4fb'][i % 4]))
    }
    this.tanque = bolha; this.cena.add(bolha)
    this.espuma = new Pedacos(260, new THREE.SphereGeometry(1, 8, 6), mat('#fff0f8', 0.4), -0.15, 6, 0.1); this.cena.add(this.espuma.malha)
    // corda de sisal torcida
    const fio = tela(64, 64, x => { x.fillStyle = '#c99a5b'; x.fillRect(0, 0, 64, 64); x.lineWidth = 9; for (const [c, d] of [['#8a5a2a', 0], ['#e9c58c', 16]] as const) { x.strokeStyle = c; for (let i = -2; i < 4; i++) { x.beginPath(); x.moveTo(i * 32 + d, 70); x.lineTo(i * 32 + d + 42, -6); x.stroke() } } })
    fio.wrapS = fio.wrapT = THREE.RepeatWrapping; fio.repeat.set(2, 90); fio.rotation = 0
    const c = malha(new THREE.CylinderGeometry(0.045, 0.045, 16, 14, 1).rotateZ(Math.PI / 2), mat('#ffffff', 0.85, 0, { map: fio })); this.corda.add(c)
    this.laco = malha(new THREE.ConeGeometry(0.17, 0.42, 4).rotateX(Math.PI).translate(0, -0.24, 0), mat('#ff2f8d', 0.5, 0, { emissive: '#ff2f8d', emissiveIntensity: 0.35, side: THREE.DoubleSide })); this.laco.scale.z = 0.25
    const no = malha(new THREE.TorusGeometry(0.06, 0.032, 10, 20).rotateY(Math.PI / 2), mat('#ff2f8d', 0.5)); this.corda.add(this.laco, no); this.corda.position.y = ALTO; this.cena.add(this.corda)
    const nb = clarao('#ff2f8d', 0.7, 0.55); nb.position.y = -0.2; this.corda.add(nb)
    this.foco('#fff0dc', 260, [1, 9, 7], [0, 0, 0], 0.75); this.foco(COR_LADO[0], 160, [-9, 6, 3], [-4, 0.5, 0], 0.55, false); this.foco(COR_LADO[1], 160, [9, 6, 3], [4, 0.5, 0], 0.55, false)
    this.cena.add(new THREE.HemisphereLight('#ffd9f0', '#4a0f66', 0.5))
    this.degraus = [-1, 1].map(s => {
      const comp = 6.6, d = malha(new THREE.BoxGeometry(comp, DEGRAU, 0.62), mat('#7a1aa0', 0.4)); d.position.set(s * (BORDA + 0.4 + comp / 2), DEGRAU / 2, -0.72)
      const n = new THREE.Mesh(new THREE.BoxGeometry(comp, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: COR_LADO[s < 0 ? 0 : 1] })); n.position.set(0, DEGRAU / 2, 0.31); d.add(n); this.cena.add(d)
      return d
    })
    this.por()
  }
  private por() {
    for (const p of this.gente) this.cena.remove(p.b.grupo)
    this.degraus.forEach((d, i) => { d.visible = this.e.lados[i].length > 4 })
    this.gente = this.e.lados.flatMap((l, lado) => l.map((g, i) => {
      const b = new Boneco(g, COR_LADO[lado], 0.32), fila = l.length > 4 ? (i % 2 ? -1 : 1) : i % 2 ? -0.35 : 0.35
      b.grupo.rotation.order = 'ZYX'; b.grupo.rotation.y = lado ? -Math.PI : 0
      this.cena.add(b.grupo)
      return { b, lado: lado as 0 | 1, i: l.length > 4 ? Math.floor(i / 2) : i, fila, caiu: 0 }
    }))
  }
  protected mudou(a: EstadoCorda) {
    const quem = (e: EstadoCorda) => e.lados.map(l => l.map(p => p.id).join()).join('|')
    if (quem(a) !== quem(this.e) || (this.e.fase === 'pronto' && a.fase !== 'pronto')) this.por()
    if (this.e.fase !== 'fim') { this.acabou = 0; if (this.e.fase === 'pronto') this.x = this.vx = 0 }
  }
  protected passo(dt: number) {
    const { e, tempo: T } = this, joga = e.fase === 'jogo'
    const t = e.fim === null ? -1 : CORDA_S * 1000 - (e.fim - Date.now())
    if (joga && t >= 0) { const { i, desvio } = batida(t); if (desvio >= 0 && i !== this.ultima) { this.ultima = i; this.bate = 1 } }
    this.bate *= Math.exp(-dt * 6)
    if (e.fase === 'fim') this.acabou += dt
    const f = this.acabou, w = e.vencedor, sinal = w === null ? 0 : w ? 1 : -1
    const alvo = e.pos * CORRE + (w === null ? 0 : sinal * suave(0, 1.1, f) * 0.35)
    this.vx += ((alvo - this.x) * 14 - this.vx * 6) * dt; this.x += this.vx * dt
    const treme = joga ? Math.sin(T * 41) * 0.012 : 0
    this.corda.position.set(this.x, ALTO - suave(0.8, 1.5, f) * (w === null ? 0 : 0.45) + treme, 0)
    this.laco.rotation.x = Math.sin(T * 3) * 0.2; this.laco.rotation.z = limita(-this.vx * 0.5, -0.7, 0.7)
    for (const p of this.gente) {
      const { b, lado, i, fila } = p, s = lado ? 1 : -1, longe = 1.7 + i * PASSO + (fila < 0 ? PASSO / 2 : 0)
      const perdeu = e.fase === 'fim' && w !== null && w !== lado, ganhou = e.fase === 'fim' && w === lado
      let x = s * longe + this.x, y = 0
      const z = fila === -1 ? -0.66 : fila * 0.42
      if (fila === -1) y = DEGRAU * suave(BORDA + 0.15, BORDA + 0.6, Math.abs(x))
      b.gira = 0; b.espuma = perdeu ? suave(0.35, 1, p.caiu) : 0
      // no fim levantam-se, cobertos de espuma
      const levanta = perdeu ? suave(2.3, 2.9, f - i * 0.12) : 0
      if (perdeu) {
        // são arrastados e tropeçam; os da frente mergulham na espuma
        const q = suave(0.2 + i * 0.12, 1 + i * 0.12, f)
        x = s * (longe - q * Math.min(1.7 + i * 0.1, longe - 0.35)) + this.x * (1 - q); const dentro = Math.abs(x) < BORDA
        if (dentro) { p.caiu = Math.min(1, p.caiu + dt * 3); if (p.caiu > 0.5 && p.caiu - dt * 3 <= 0.5) { this.onda = 1; for (let k = 0; k < 34; k++) this.espuma.solta(x + (Math.random() - 0.5) * 0.5, -0.05, z + (Math.random() - 0.5) * 0.4, [0, 3.4, 0.4], 1.7, 0.05 + Math.random() * 0.09, 1.4) } }
        y = (fila === -1 ? DEGRAU * suave(BORDA + 0.15, BORDA + 0.6, Math.abs(x)) : 0) - mistura(0.42, 0.16, levanta) * p.caiu
        b.pose({ be: 1.9 + Math.sin(T * 11 + i) * 0.4 * (1 - p.caiu * 0.6), bd: 1.9 + Math.cos(T * 10 + i) * 0.4, abre: -0.5 * q, pe: 0.5 * q, pd: -0.4 * q, inclina: 1.25 * q * (1 - p.caiu * 0.75), gesto: 'cai' }); b.humor = 'susto'; b.gira = -s * 0.4 * q
        if (levanta > 0) {
          // sacode a cabeça, com espuma a saltar, e depois fica a pingar, de braços afastados
          const pinga = p.caiu > 0.5, sacode = pinga ? suave(2.7, 2.9, f - i * 0.12) * (1 - suave(3.6, 3.9, f - i * 0.12)) : 0
          b.pose({ be: 0.35 + 0.2 * Math.sin(T * 2 + i), bd: 0.35 - 0.2 * Math.sin(T * 2 + i), abre: 0.62, ce: 0.7, cd: 0.7, je: 0.2, jd: 0.2, inclina: 0.1, gesto: 'pinga' }); b.humor = sacode > 0.3 ? 'esforco' : 'triste'
          b.gira = Math.sin(T * 2 + i) * 0.12 + Math.sin(T * 26) * 0.2 * sacode; b.cabeca.vira = Math.sin(T * 26) * 0.7 * sacode
          if (pinga && Math.random() < dt * (sacode > 0.3 ? 28 : 1.6)) this.espuma.solta(x, y + 1.15, z, [0, sacode * 1.4, 0], sacode > 0.3 ? 1.5 : 0.25, 0.05, 1.1)
        }
      } else if (ganhou && f > 0.9) b.festeja(T)
      else if (e.fase === 'pronto') b.parado(T + i)
      else {
        // costas para trás, calcanhares no chão, e um esticão em cada batida
        const k = joga ? 1 : e.fase === 'contagem' ? 0.5 : 0.6, puxa = this.bate * (joga ? 1 : 0), anda = Math.sin(this.x * 9 + i)
        const desce = fila === -1 ? 0.45 : 0
        b.pose({ be: 1.5 + 0.35 * k + puxa * 0.12 - desce, bd: 1.35 + 0.35 * k + puxa * 0.12 - desce, abre: -0.05, pe: 0.5 * k + anda * 0.14, pd: -0.02 * k - anda * 0.14, inclina: -(0.32 * k + puxa * 0.2), estica: -0.05 * puxa, gesto: 'puxa' })
        b.gira = s * 0.12 * puxa; if (joga) b.humor = 'esforco'
      }
      // quem está à frente mostra as costas e quem está atrás mostra o peito: vê-se sempre a camisola
      const deFrente = e.fase === 'pronto' || (ganhou && f > 0.9) || levanta > 0.2, vira = Math.sign(fila) * (perdeu ? 0.3 : 1)
      const alvo = deFrente ? -Math.PI / 2 - s * 0.35 : lado ? -Math.PI - vira : vira
      b.grupo.rotation.y += (alvo - b.grupo.rotation.y) * (1 - Math.exp(-dt * 9))
      // inclinam-se sempre para longe do fosso, estejam virados para onde estiverem
      b.grupo.rotation.z += (-s * b.corpo.rotation.z - b.grupo.rotation.z) * (1 - Math.exp(-dt * 16)); b.corpo.rotation.z = 0
      b.grupo.position.set(x, y, z)
      b.nome.position.y = fila > 0 ? -0.2 : 1.66 + b.alto; b.nome.visible = !perdeu && !!b.g.nome
    }
    this.espuma.passo(dt); this.onda *= Math.exp(-dt * 1.6); this.tanque.scale.y = 1 + Math.sin(T * 13) * 0.3 * this.onda; this.tanque.position.y = Math.sin(T * 1.3) * 0.012 + Math.abs(Math.sin(T * 6.5)) * 0.07 * this.onda
    if (e.fase === 'fim' && w !== null && f > 0.9 && f < 3.6) for (let k = 0; k < 3; k++) this.papel.solta((Math.random() - 0.5) * 6 + sinal * 4, 3.6, (Math.random() - 0.5) * 3, [0, 0, 0], 0.8, 0.12, 4)
    this.papel.passo(dt); this.led.passo(T, joga ? 1 : 0.4); this.povo.passo(T, joga ? 0.8 : e.fase === 'fim' ? 1 : 0.15); this.feixes.passo(T, joga ? 1 + this.bate * 0.8 : 0.8)
    const larg = 2 * (2.7 + Math.max(...this.gente.map(p => p.i), 2) * PASSO) + 2.2
    this.enquadrar(Math.max(8.4, larg), 4.4, 11)
    this.cam.position.set(Math.sin(T * 0.25) * 0.5 + this.x * 0.3, 4.7 - this.bate * 0.03, 10); this.cam.lookAt(this.x * 0.3, 0.75, 0)
    this.cam.updateMatrixWorld(); for (const p of this.gente) p.b.encara(this.cam)
  }
}
