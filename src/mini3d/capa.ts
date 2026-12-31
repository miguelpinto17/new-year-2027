import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { faltaParaMeiaNoite } from '../lib/util'
import { Boneco, CORES, type Gente } from './boneco'
import { clarao, confetes, degrade, FESTA, Feixes, Plateia, trelica } from './cenario'
import { algarismo } from './letras'
import { malha, mat, mistura, Palco, type Pedacos, suave } from './palco'

export interface EstadoCapa { gente: Gente[]; /** onde fica o meio da cena no ecrã: 0 ao centro, 0.2 para a direita */ desvio: number; /** no ecrã do grupo: quem empurra são figurantes e toda a gente da sala está na pista, com o nome */ sala?: { empurram: Gente[] } }
interface Letra { g: THREE.Group; luzes: THREE.InstancedMesh; n: number; x: number }

/** altura do estrado das letras, tamanho das letras e duração de cada tentativa */
const ESTRADO = 1.35, LETRA = 4.1, VOLTA = 13, X = [-3.45, -1.05, 1.35, 3.75], ESPERA = 6.15
const LARG = 18, FILAS = 6, LADO = 1.02

/** A capa do jogo: 2026 em lâmpadas, a pista acesa e dois teimosos a empurrar o 7. Só entra à meia-noite. */
export class Capa extends Palco<EstadoCapa> {
  private letras: Letra[] = []
  private gente: { b: Boneco; x: number; z: number; f: number; agora: number; empurra: boolean }[] = []
  private pista!: THREE.InstancedMesh
  private bola = new THREE.Group()
  private pontos!: THREE.InstancedMesh
  private feixes!: Feixes
  private povo!: Plateia
  private papel!: Pedacos
  private batida = -1
  private entrou = 0
  private obj = new THREE.Object3D()
  private cor = new THREE.Color()

  private letra(l: string, x: number, cor: string) {
    const { geo, luzes } = algarismo(l), g = new THREE.Group(); g.position.set(x, ESTRADO, 0)
    const corpo = malha(geo, new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: cor, emissiveIntensity: 0.18 })); corpo.scale.setScalar(LETRA)
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.062, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), luzes.length); m.frustumCulled = false
    luzes.forEach((p, i) => { this.obj.position.set(p.x * LETRA, p.y * LETRA, 0.61); this.obj.rotation.set(0, 0, 0); this.obj.scale.setScalar(1); this.obj.updateMatrix(); m.setMatrixAt(i, this.obj.matrix); m.setColorAt(i, this.cor.set('#fff3c4')) })
    g.add(corpo, m); this.cena.add(g); this.letras.push({ g, luzes: m, n: luzes.length, x })
  }

  protected montar() {
    this.ambiente(0.7, '#2a0838'); this.cena.background = degrade(['#16021f', '#4a0c6b', '#b30f78', '#e0147c']); this.cena.fog = new THREE.Fog('#4a0c6b', 20, 46)
    const chao = malha(new THREE.PlaneGeometry(70, 40).rotateX(-Math.PI / 2), mat('#1c0428', 0.35, 0.3), false); chao.position.y = -0.09; this.cena.add(chao)
    this.pista = new THREE.InstancedMesh(new RoundedBoxGeometry(LADO * 0.95, 0.16, LADO * 0.95, 2, 0.03).translate(0, -0.08, 0), new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.1 }), LARG * FILAS); this.pista.frustumCulled = false; this.pista.receiveShadow = true
    for (let i = 0; i < LARG * FILAS; i++) { this.obj.position.set((i % LARG - (LARG - 1) / 2) * LADO + 0.6, 0, 1.75 + Math.floor(i / LARG) * LADO); this.obj.updateMatrix(); this.pista.setMatrixAt(i, this.obj.matrix) }
    this.cena.add(this.pista)
    const palco = malha(new RoundedBoxGeometry(13.4, ESTRADO, 2.1, 5, 0.08).translate(0.95, ESTRADO / 2, 0), mat('#5a1478', 0.35)); this.cena.add(palco)
    for (const y of [0.16, ESTRADO - 0.1]) { const fio = new THREE.Mesh(new THREE.BoxGeometry(13.1, 0.05, 0.03), new THREE.MeshBasicMaterial({ color: y > 1 ? '#ffe600' : '#ff2f8d', toneMapped: false })); fio.position.set(0.95, y, 1.06); this.cena.add(fio) }
    '2026'.split('').forEach((l, i) => this.letra(l, X[i], i < 3 ? '#e00a74' : '#7a2bd0'))
    this.letra('7', ESPERA, '#00b9dd')
    const brilho = clarao('#ff5fae', 13, 0.3); brilho.position.set(0.5, 3.2, -1.2); this.cena.add(brilho)
    // bola de espelhos e as pintas de luz que ela espalha
    const n = 620, raio = 0.95, esp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.088, 0.088, 0.02), new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.08, envMapIntensity: 2.4 }), n)
    for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; this.obj.position.set(Math.cos(a) * r * raio, y * raio, Math.sin(a) * r * raio); this.obj.lookAt(this.obj.position.clone().multiplyScalar(2)); this.obj.scale.setScalar(1); this.obj.updateMatrix(); esp.setMatrixAt(i, this.obj.matrix) }
    const miolo = new THREE.Mesh(new THREE.SphereGeometry(raio * 0.985, 32, 24), mat('#3a2450', 0.3, 0.9)), cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 6).translate(0, 3.9, 0), mat('#cbbfd8', 0.3, 0.9)); this.bola.add(esp, miolo, cabo); this.bola.position.set(0.15, 6.75, 0.9); this.cena.add(this.bola)
    const halo = clarao('#ffe9ff', 4.4, 0.4); halo.position.copy(this.bola.position); this.cena.add(halo)
    this.pontos = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }), 90); this.pontos.frustumCulled = false; this.cena.add(this.pontos)
    const tr = trelica(22); tr.position.set(0.5, 7.9, -2.2); this.cena.add(tr)
    this.feixes = new Feixes([-8, -4.6, -1.4, 2.4, 5.6, 9].map(x => [x, 7.7, -2.2]), 10, 1.8, undefined, 0.2); this.cena.add(this.feixes.grupo)
    this.povo = new Plateia(84, (i, a, b) => { const l = i % 3; return [((Math.floor(i / 3) + 0.5) / 28 - 0.5) * 27 + 0.6 + (a - 0.5) * 0.5, l * 0.3, -2.6 - l * 0.85 - b * 0.3] }, 0.24); this.cena.add(this.povo.malha)
    this.porGente()
    this.foco('#fff0dc', 330, [4, 11, 13], [0.8, 1.6, 0.6], 0.62); this.foco('#ff5fae', 190, [-9, 7, 6], [0, 1, 1], 0.7, false); this.foco('#36c9ff', 160, [10, 6, 5], [1, 1, 1], 0.7, false)
    this.cena.add(new THREE.HemisphereLight('#ffe3f1', '#5a1478', 0.6))
    this.papel = confetes(150, 0); this.cena.add(this.papel.malha)
  }

  /** Dois empurram o 7; os outros dançam na pista. Quem acabou de chegar entra a correr pela direita. */
  private porGente(chegou = false) {
    const { gente, sala } = this.e, antes = new Map(this.gente.map(p => [p.b.g.id, p.agora]))
    for (const p of this.gente) { this.cena.remove(p.b.grupo); p.b.fechar() }
    const empurram = sala ? sala.empurram.slice(0, 2) : gente.slice(0, 2), pista = sala ? gente.slice(0, 18) : gente.slice(2, 12), n = Math.max(1, pista.length)
    this.gente = [...empurram, ...pista].map((g, i) => {
      const empurra = i < empurram.length, k = i - empurram.length, b = new Boneco({ ...g, nome: sala && !empurra ? g.nome : '' }, CORES[i % CORES.length], 0.33); b.grupo.scale.setScalar(1.12); b.grupo.rotation.y = -Math.PI / 2; this.cena.add(b.grupo)
      const larg = sala ? Math.min(10.3, n * 1.7) : Math.min(11.4, n * 1.5), x = empurra ? 0 : ((k + 0.5) / n - 0.5) * larg + (sala ? 1.65 : 0.6)
      return { b, x, z: empurra ? (i ? 0.42 : -0.3) : 2.15 + (k % 2) * 1.45, f: i * 0.7, agora: antes.get(g.id) ?? (chegou ? 12 : x), empurra }
    })
  }
  protected mudou(a: EstadoCapa) { if (JSON.stringify(a.gente) !== JSON.stringify(this.e.gente)) this.porGente(true) }

  protected passo(dt: number) {
    const T = this.tempo, ano = faltaParaMeiaNoite() <= 0, [d6, d7] = [this.letras[3], this.letras[4]]
    if (ano) this.entrou = Math.min(9, this.entrou + dt)
    // tentativa: correm, empurram, o 6 abana, e o 7 volta para trás
    const t = (T + 6) % VOLTA, forca = ano ? 1 : suave(6.2, 8.4, t) * (1 - suave(9.6, 10.6, t)), treme = !ano && t > 8 && t < 9.7 ? 1 : 0
    const vai = ano ? suave(0, 1.2, this.entrou) : forca * 0.34, x7 = mistura(ESPERA, X[3], vai) + treme * Math.sin(T * 34) * 0.03
    d7.g.position.x = x7; d7.g.rotation.z = -0.07 - 0.05 * forca + (ano ? 0.12 * vai : 0)
    d6.g.rotation.z = ano ? 0 : 0.13 * suave(7.9, 8.6, t) * (1 - suave(9.6, 9.9, t)) + treme * Math.sin(T * 27) * 0.03 + (t > 9.8 && t < 11.4 ? Math.sin((t - 9.8) * 11) * 0.09 * (11.4 - t) : 0)
    d6.g.position.x = X[3] - 0.1 * (ano ? 0 : forca)
    if (ano) { const q = this.entrou; d6.g.position.set(X[3] - q * 0.6, ESTRADO + 2.2 * q - 6 * q * q, -q * 2.4); d6.g.rotation.set(-q * 2.2, 0, q); d6.g.visible = q < 3 }
    // lâmpadas a correr, e a piscar todas quando o 6 abana
    this.letras.forEach(({ luzes, n }, k) => { for (let i = 0; i < n; i++) { const v = treme && k > 2 ? (Math.floor(T * 9) % 2 ? 1 : 0.25) : 0.35 + 0.65 * Math.max(0, Math.sin(i * 0.9 - T * 5 + k)); luzes.setColorAt(i, this.cor.setRGB(1.5 * v + 0.12, 1.32 * v + 0.05, 0.75 * v + 0.05)) } luzes.instanceColor!.needsUpdate = true })
    const b = Math.floor(T * 2.1)
    if (b !== this.batida) { this.batida = b; for (let i = 0; i < LARG * FILAS; i++) { const c = i % LARG, l = Math.floor(i / LARG), q = Math.abs(c - (LARG - 1) / 2) + l; this.pista.setColorAt(i, this.cor.set(FESTA[Math.floor(q * 0.5 + b * 0.5 + ((c * 7 + l * 3) % 5) * 0.5) % FESTA.length]).multiplyScalar((c + l + b) % 2 ? 0.5 : 0.09)) } this.pista.instanceColor!.needsUpdate = true }
    this.bola.rotation.y = T * 0.45
    for (let i = 0; i < 90; i++) { const a = i * 2.39996 + T * 0.45, r = 1.2 + ((i * 37) % 90) * 0.115; this.obj.position.set(0.15 + Math.cos(a) * r, 0.02, 3.4 + Math.sin(a) * r * 0.62); this.obj.rotation.set(0, 0, 0); this.obj.scale.set(1 + r * 0.09, 1, 0.8); this.obj.updateMatrix(); this.pontos.setMatrixAt(i, this.obj.matrix) } this.pontos.instanceMatrix.needsUpdate = true
    this.gente.forEach((q, i) => {
      const { b: p, x, z, f, empurra } = q
      p.gira = 0
      if (empurra && !(ano && this.entrou > 1.6)) {
        const atras = x7 + 1.2 + i * 0.42 + (1 - suave(5.2, 6.2, t)) * 0.55
        p.grupo.position.set(atras, ESTRADO, z); p.grupo.rotation.y = Math.PI
        if (t > 5.2 && t < 9.7) { p.corre(T * (t < 6.2 ? 11 : 7), 0.45); p.pose({ be: 1.5, bd: 1.5, inclina: 0.42 * suave(5.8, 6.6, t), pe: 0.35 * Math.sin(T * 7), pd: -0.35 * Math.sin(T * 7), gesto: 'puxa' }); p.humor = 'esforco' }
        else if (t > 9.7 && t < 11.8) { p.grupo.rotation.y = -Math.PI / 2; p.pose({ be: 2.7, bd: 2.7, abre: 0.3, inclina: 0.16, gesto: 'lamenta' }); p.gira = Math.sin(T * 6) * 0.1; p.humor = 'susto' }
        else { p.grupo.rotation.y = -Math.PI / 2; p.festeja(T + f) }
      } else if (!empurra && Math.abs(x - q.agora) > 0.05) {
        const d = x - q.agora; q.agora += Math.sign(d) * Math.min(Math.abs(d), dt * (2.2 + Math.abs(d))); p.grupo.position.set(q.agora, 0, z); p.grupo.rotation.y = d > 0 ? 0 : Math.PI; p.corre(T * 13 + i, 0.9)
      } else { p.grupo.rotation.y = -Math.PI / 2; if (empurra) { p.grupo.position.set(ESPERA + 0.3 + i * 0.9, ESTRADO, z); p.grupo.rotation.y = -Math.PI / 2 } else p.grupo.position.set(x, 0, z); p.festeja(T + f) }
    })
    if (Math.random() < (ano ? 0.9 : 0.16)) this.papel.solta((Math.random() - 0.4) * 13, 7.6, 1 + Math.random() * 3, [0, 0, 0], 0.6, 0.14, 5)
    this.papel.passo(dt); this.povo.passo(T, 0.6 + 0.4 * forca); this.feixes.passo(T)
    const ds = this.e.desvio, larg = 14.6 / (1 - 2 * Math.abs(ds))
    this.enquadrar(larg, 8.6, 17)
    const meia = Math.tan((this.cam.fov * Math.PI) / 360) * 17 * this.aspeto
    const alvo = 1.75 - ds * 2 * meia
    this.cam.position.set(alvo + Math.sin(T * 0.22) * 0.8, 4.1 + Math.sin(T * 0.17) * 0.25, 17.6); this.cam.lookAt(alvo, 3.35, 0); this.cam.updateMatrixWorld()
    for (const p of this.gente) p.b.encara(this.cam)
  }
}
