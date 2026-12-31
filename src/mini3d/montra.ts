import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { GrupoId } from '../engine/grupo'
import type { GameId } from '../engine/types'
import { Boneco, CORES, type Gente } from './boneco'
import { clarao, confetes, degrade, Feixes } from './cenario'
import { limita, malha, mat, mistura, Palco, type OpcoesPalco, type Pedacos, suave, tela, torno } from './palco'

export interface EstadoMontra { gente: Gente[] }
/** Jogos que ainda não tinham cena própria: cada um tem aqui a sua, só para o menu. */
export type JogoMontra = Exclude<GameId, 'cavalos' | GrupoId>

const TINTA = '#2a0038'
/** céu de cima para baixo, e a cor da segunda luz */
const TOM: Record<JogoMontra, [string, string, string, string]> = {
  euNunca: ['#3a0430', '#a00a5c', '#ff4f9e', '#ff5fae'],
  istoOuAquilo: ['#1c0a4a', '#4a1fb0', '#9a6bff', '#b98aff'],
  maisProvavel: ['#3a0c06', '#a83a08', '#ff9a2e', '#ffb14a'],
  quiz: ['#04123f', '#1040b0', '#36b4ff', '#36c9ff'],
  conhecer: ['#3a0428', '#9a0f6a', '#ff7db4', '#ff7db4'],
  facto: ['#04261c', '#0a7a52', '#8be03a', '#b6f500'],
  palavras: ['#032a44', '#0a72a8', '#4be0ff', '#00d9ff'],
  impostor: ['#0c0414', '#2c0a34', '#7a0f34', '#ff3355'],
  surpresa: ['#220650', '#6a1fc4', '#d06bff', '#d9a6ff'],
  torneio: ['#2e1404', '#96500a', '#ffc53a', '#ffe600'],
}
const FRENTE = -Math.PI / 2
const POSES = [{ be: 2.4, bd: 0.6, ce: 0.2, cd: 1.9, abre: 0.4 }, { be: 0.6, bd: 0.6, ce: 2, cd: 2, abre: 0.7 }, { be: 2.7, bd: 2.7, abre: 0.6, ce: 0.4, cd: 0.4 }, { be: 0.2, bd: 2.3, cd: 1.5, abre: 0.3 }]

export class Montra extends Palco<EstadoMontra> {
  private bs: Boneco[] = []
  private papel!: Pedacos
  private feixes!: Feixes
  private anima: (t: number, dt: number) => void = () => {}
  /** o que tem de caber no ecrã: largura, altura e altura do centro */
  private vista: [number, number, number] = [6, 3.4, 1.15]
  constructor(o: OpcoesPalco, e: EstadoMontra, private jogo: JogoMontra) { super(o, e) }

  private por(i: number, x: number, z: number, y = 0, escala = 1.15, vira = 0) {
    const g = this.e.gente[i % this.e.gente.length], b = new Boneco(g, CORES[i % CORES.length], 0.2)
    b.grupo.position.set(x, y, z); b.grupo.scale.setScalar(escala); b.grupo.rotation.y = FRENTE + vira
    this.cena.add(b.grupo); this.bs.push(b)
    return b
  }
  /** Letreiro com espessura: texto pintado numa placa arredondada. */
  private placa(texto: string, w: number, h: number, fundo: string, cor = TINTA) {
    const g = new THREE.Group(), t = tela(1024, Math.round((1024 * h) / w), x => {
      const H = x.canvas.height; x.fillStyle = fundo; x.fillRect(0, 0, 1024, H)
      let f = H * 0.72; do x.font = `${f}px Shrikhand, serif`; while (x.measureText(texto).width > 900 && (f -= 4))
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = cor; x.fillText(texto, 512, H * 0.53)
    })
    g.add(malha(new RoundedBoxGeometry(w + 0.16, h + 0.16, 0.16, 5, 0.07), mat(fundo, 0.35)))
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); face.position.z = 0.083; g.add(face)
    return g
  }
  /** Ponto de interrogação maciço. */
  private pergunta(cor: string, escala = 1) {
    const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 })
    const c = new THREE.CatmullRomCurve3([[-0.36, 0.98], [-0.3, 1.22], [0, 1.36], [0.32, 1.2], [0.34, 0.92], [0.12, 0.72], [0, 0.54], [0, 0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0)))
    g.add(malha(new THREE.TubeGeometry(c, 60, 0.13, 18), m))
    for (const p of [[-0.36, 0.98], [0, 0.36]]) { const s = malha(new THREE.SphereGeometry(0.13, 20, 14), m); s.position.set(p[0], p[1], 0); g.add(s) }
    const ponto = malha(new THREE.SphereGeometry(0.165, 26, 18), m); ponto.position.y = 0.02; g.add(ponto)
    g.scale.setScalar(escala)
    return g
  }
  private copo(b: Boneco, cor: string) {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(torno([[0, 0], [0.045, 0], [0.062, 0.15]], 20), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide })))
    g.add(new THREE.Mesh(torno([[0, 0.012], [0.042, 0.012], [0.054, 0.115], [0, 0.115]], 20), mat(cor, 0.2, 0, { emissive: cor, emissiveIntensity: 0.35 })))
    g.position.set(0.06, -0.17, 0); g.rotation.z = Math.PI / 2 - 0.35; b.bracoD.children[1].add(g)
  }

  protected montar() {
    const [a, m, c, luz] = TOM[this.jogo], escuro = this.jogo === 'impostor'
    this.ambiente(escuro ? 0.3 : 0.6, m); this.cena.background = degrade([a, m, c]); this.cena.fog = new THREE.Fog(m, 13, 30)
    const chao = tela(512, 512, x => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? m : a; x.fillRect(i * 64, j * 64, 64, 64); x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 2; x.strokeRect(i * 64, j * 64, 64, 64) } })
    chao.wrapS = chao.wrapT = THREE.RepeatWrapping; chao.repeat.set(5, 4)
    this.cena.add(malha(new THREE.PlaneGeometry(40, 28).rotateX(-Math.PI / 2), mat('#ffffff', 0.3, 0.1, { map: chao }), false))
    this.feixes = new Feixes([-6, -3, 0, 3, 6].map(x => [x, 5.6, -4.4]), 8, 1.5, escuro ? ['#ff3355', '#7a0f34'] : undefined, escuro ? 0.12 : 0.2); this.cena.add(this.feixes.grupo)
    if (!escuro) { this.foco('#fff0dc', 300, [3, 8, 8], [0, 0.8, 0], 0.55); this.foco(luz, 170, [-7, 6, 4], [0, 1, 0], 0.7, false); this.foco('#ffffff', 90, [7, 5, -3], [0, 1, 0], 0.7, false) }
    this.cena.add(new THREE.HemisphereLight('#ffffff', m, escuro ? 0.25 : 0.75))
    const brilho = clarao(luz, 7, escuro ? 0.12 : 0.35); brilho.position.set(0, 1.8, -2.6); this.cena.add(brilho)
    this.papel = confetes(120, 0); this.cena.add(this.papel.malha)
    this.anima = this[this.jogo]()
  }
  protected passo(dt: number) {
    const T = this.tempo, [w, h, meio] = this.vista
    this.anima(T, dt)
    this.papel.passo(dt); this.feixes.passo(T)
    this.enquadrar(w, h, 10.5)
    const balanco = Math.sin(T * 0.32)
    this.cam.position.set(balanco * 1.1, meio + 0.75 + Math.sin(T * 0.21) * 0.15, 10.5); this.cam.lookAt(balanco * 0.12, meio, 0); this.cam.updateMatrixWorld()
    for (const b of this.bs) b.encara(this.cam)
  }

  private euNunca() {
    const bebidas = ['#ffe600', '#00d9ff', '#b6f500', '#ff8a00', '#ff2f8d'], placa = this.placa('Eu nunca...', 3.1, 0.82, '#ffe600'); placa.position.set(0, 2.55, -0.9); this.cena.add(placa)
    const n = 5
    for (let i = 0; i < n; i++) { const u = i - 2; this.copo(this.por(i, u * 1.12, -Math.abs(u) * -0.22 - 0.1, 0, 1.25, -u * 0.16), bebidas[i]) }
    this.vista = [6.2, 3.5, 1.4]
    return (t: number) => {
      placa.rotation.set(0, Math.sin(t * 0.8) * 0.12, Math.sin(t * 1.3) * 0.035); placa.position.y = 2.6 + Math.sin(t * 1.7) * 0.06
      const vez = Math.floor(t / 2.2) % n, u = (t % 2.2) / 2.2
      this.bs.forEach((b, i) => {
        // dois bebem de cada vez; os outros riem-se e brindam
        if (i === vez || i === (vez + 2) % n) { const q = suave(0.05, 0.3, u) * (1 - suave(0.75, 0.95, u)); b.pose({ bd: 0.7 + q * 1.25, cd: 0.9 + q * 1.1, be: 0.1, inclina: -0.2 * q, gesto: 'bebe' }); b.gira = 0.05 }
        else { const k = Math.abs(Math.sin(t * 4 + i)); b.pose({ bd: 1.9 + 0.35 * k, cd: 0.35, be: 0.3, abre: 0.1, salta: k * 0.05, gesto: 'brinda' }); b.humor = 'riso'; b.gira = Math.sin(t * 3 + i) * 0.12 }
      })
    }
  }
  private istoOuAquilo() {
    for (const [s, cor, txt] of [[-1, '#ffe600', 'Isto'], [1, '#00d9ff', 'Aquilo']] as const) {
      const p = malha(new RoundedBoxGeometry(3.4, 0.18, 3, 4, 0.08), new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.3, clearcoat: 0.8 })); p.position.set(s * 1.76, 0.09, 0); this.cena.add(p)
      const l = this.placa(txt, 2.5, 0.9, cor); l.position.set(s * 1.76, 2.55, -1.5); l.rotation.set(0.05, -s * 0.12, s * -0.05); this.cena.add(l)
    }
    const n = 8, lado = (i: number, k: number) => (Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1 > 0.5 ? 1 : -1)
    for (let i = 0; i < n; i++) this.por(i, 0, (i % 2 ? 0.75 : -0.55), 0.18, 1.1)
    this.vista = [7.2, 3.6, 1.35]
    return (t: number) => {
      const k = Math.floor(t / 3), u = t % 3
      const ds = this.bs.map((_, i) => lado(i, k)), dir = ds.filter(x => x > 0).length, menos = dir * 2 === n ? 0 : dir * 2 < n ? 1 : -1
      this.bs.forEach((b, i) => {
        const casa = 0.62 + Math.floor(i / 2) * 0.76, de = k ? lado(i, k - 1) : ds[i], q = suave(0.1 + i * 0.06, 0.75 + i * 0.06, u), mexe = de !== ds[i] && q > 0 && q < 1
        b.grupo.position.x = mistura(de * casa, ds[i] * casa, q); b.grupo.position.y = 0.18 + (mexe ? Math.sin(q * Math.PI) * 0.7 : 0)
        b.grupo.rotation.y = mexe ? (ds[i] > 0 ? -0.35 : Math.PI + 0.35) : FRENTE
        if (mexe) b.pose({ be: 2.3, bd: 2.3, abre: -0.2, je: 0.9, jd: 0.9, pe: 0.5, pd: 0.3, gesto: 'pulo' })
        else if (u > 1.4 && ds[i] === menos) { b.pose({ be: 2.6, bd: 2.6, abre: 0.3, gesto: 'lamenta' }); b.gira = Math.sin(t * 6) * 0.1; b.humor = 'susto' }
        else if (u > 1.4) b.festeja(t + i); else b.parado(t + i)
      })
    }
  }
  private maisProvavel() {
    const n = 7, xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.98)
    xs.forEach((x, i) => { this.por(i, x, i % 2 ? -0.55 : 0.55) })
    const foco = this.foco('#fff6c8', 520, [0, 6, 2.5], [0, 0.6, 0], 0.13), anel = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe600', toneMapped: false })); this.cena.add(anel)
    const seta = malha(new THREE.ConeGeometry(0.24, 0.42, 4).rotateX(Math.PI), mat('#ffe600', 0.3, 0, { emissive: '#ffe600', emissiveIntensity: 0.4 })); this.cena.add(seta)
    this.vista = [7.2, 3.2, 1.2]
    const ordem = [3, 1, 5, 2, 6, 0, 4]
    let fx = 0, fz = 0
    return (t: number, dt: number) => {
      const alvo = ordem[Math.floor(t / 3.2) % n], b0 = this.bs[alvo], u = t % 3.2, p = b0.grupo.position
      fx = mistura(fx, p.x, 1 - Math.exp(-dt * 7)); fz = mistura(fz, p.z, 1 - Math.exp(-dt * 7))
      foco.target.position.set(fx, 0.6, fz); foco.position.x = fx * 0.6; anel.position.set(fx, 0.02, fz); anel.scale.setScalar(1 + Math.sin(t * 6) * 0.06)
      seta.position.set(fx, 2.25 + Math.abs(Math.sin(t * 4)) * 0.16, fz); seta.rotation.y = t * 2
      this.bs.forEach((b, i) => {
        if (i === alvo) { b.grupo.rotation.y = FRENTE; if (u < 0.5) b.parado(t); else { b.pose({ be: 2.6, bd: 2.6, abre: 0.3, gesto: 'lamenta' }); b.gira = Math.sin(t * 7) * 0.12; b.humor = 'susto' } return }
        const q = b.grupo.position, para = Math.atan2(-(p.z - q.z), p.x - q.x)
        // vira-se para quem foi escolhido, sem dar as costas à sala
        const rumo = FRENTE + limita(Math.atan2(Math.sin(para - FRENTE), Math.cos(para - FRENTE)), -1.15, 1.15) * suave(0.1, 0.5, u)
        b.grupo.rotation.y = rumo
        const k = suave(0.25 + i * 0.03, 0.6 + i * 0.03, u); b.pose({ bd: 1.55 * k, cd: 0.05, be: 0.15, ce: 0.4, inclina: 0.06 * k, salta: k * Math.abs(Math.sin(t * 5 + i)) * 0.04, gesto: 'aponta' }); if (k > 0.5) b.humor = 'riso'
      })
    }
  }
  private quiz() {
    const cs = ['#ff2f8d', '#ffe600', '#00d9ff', '#b6f500'], frentes: THREE.MeshStandardMaterial[] = [], botoes: THREE.Mesh[] = []
    cs.forEach((cor, i) => {
      const x = (i - 1.5) * 1.5, m = mat(cor, 0.35, 0, { emissive: cor, emissiveIntensity: 0.1 }), c = malha(new RoundedBoxGeometry(1.2, 0.74, 0.62, 5, 0.09), m); c.position.set(x, 0.37, 0.5); this.cena.add(c); frentes.push(m)
      const letra = tela(256, 256, y => { y.fillStyle = TINTA; y.font = '210px Shrikhand, serif'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText('ABCD'[i], 128, 142) })
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), new THREE.MeshBasicMaterial({ map: letra, transparent: true, toneMapped: false })); l.position.set(x, 0.36, 0.815); this.cena.add(l)
      const b = malha(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ff2222', 0.25)); b.position.set(x + 0.2, 0.74, 0.5); this.cena.add(b); botoes.push(b)
      this.por(i, x, -0.12, 0.2, 1.25)
    })
    const q = this.pergunta('#ffe600', 1.35); q.position.set(0, 1.75, -2); this.cena.add(q); const q2 = this.pergunta('#ff2f8d', 0.7), q3 = this.pergunta('#b6f500', 0.7); q2.position.set(-2.4, 2.2, -1.8); q3.position.set(2.4, 2.2, -1.8); this.cena.add(q2, q3)
    this.vista = [6.8, 3.9, 1.6]
    return (t: number) => {
      const vez = [2, 0, 3, 1][Math.floor(t / 2.4) % 4], u = t % 2.4
      q.rotation.y = Math.sin(t * 0.9) * 0.6; q.position.y = 1.75 + Math.sin(t * 1.5) * 0.08; q2.rotation.y = -Math.sin(t * 1.1) * 0.7; q3.rotation.y = Math.sin(t * 1.2 + 1) * 0.7
      this.bs.forEach((b, i) => {
        const meu = i === vez && u > 0.5, bate = i === vez ? suave(0.35, 0.5, u) * (1 - suave(0.6, 0.8, u)) : 0
        frentes[i].emissiveIntensity = meu ? 0.45 + 0.3 * Math.sin(t * 14) : 0.08; botoes[i].scale.y = 1 - 0.55 * bate
        if (i === vez && u < 0.85) b.pose({ bd: 2.6 - 1.7 * suave(0.3, 0.5, u), cd: 0.1, be: 0.4, inclina: 0.2 * bate, gesto: 'carrega' })
        else if (meu) b.festeja(t + i)
        else { b.pose({ bd: 1.2, cd: 1.2, be: 0.2, gesto: 'pensa' }); b.gira = Math.sin(t * 1.6 + i) * 0.12 }
      })
    }
  }
  private conhecer() {
    const ouro = mat('#ffc53a', 0.28, 0.7, { emissive: '#ff9a00', emissiveIntensity: 0.22 }), moldura = new THREE.Group(), forma = new THREE.Shape().moveTo(-1.05, 0).lineTo(1.05, 0).lineTo(1.05, 2.3).lineTo(-1.05, 2.3).closePath(); forma.holes.push(new THREE.Path().moveTo(-0.84, 0.21).lineTo(-0.84, 2.09).lineTo(0.84, 2.09).lineTo(0.84, 0.21).closePath())
    moldura.add(malha(new THREE.ExtrudeGeometry(forma, { depth: 0.12, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 }), ouro)); moldura.position.set(0, 0.42, -0.55); this.cena.add(moldura)
    const tela_ = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.92), new THREE.MeshBasicMaterial({ map: degrade(['#ffe600', '#ff8a00', '#ff2f8d']), toneMapped: false })); tela_.position.set(0, 1.57, -0.75); this.cena.add(tela_)
    const base = malha(new RoundedBoxGeometry(2.5, 0.42, 1.5, 4, 0.08), mat('#7a1fa6', 0.35)); base.position.set(0, 0.21, -0.55); this.cena.add(base)
    const eu = this.por(0, 0, -0.4, 0.55, 1.35)
    const amigos = [-2.75, -1.75, 1.75, 2.75].map((x, i) => this.por(i + 1, x, i === 0 || i === 3 ? 0.1 : 0.7, 0, 1.15, x > 0 ? -0.6 : 0.6))
    const qs = amigos.map((b, i) => { const q = this.pergunta(['#00d9ff', '#ffe600', '#b6f500', '#ff8a00'][i], 0.36); q.position.set(b.grupo.position.x, 1.75, b.grupo.position.z); this.cena.add(q); return q })
    this.vista = [7, 3.5, 1.45]
    return (t: number) => {
      const pose = Math.floor(t / 1.8) % 4
      eu.pose({ ...POSES[pose], gesto: `foto${pose}` }); eu.humor = 'riso'; eu.gira = [0.15, -0.1, 0, -0.18][pose]
      amigos.forEach((b, i) => { const sabe = (Math.floor(t / 1.8) + i) % 4 === 0; if (sabe) { b.pose({ bd: 2.8, cd: 0.05, salta: Math.abs(Math.sin(t * 7)) * 0.12, gesto: 'sei' }); b.humor = 'riso' } else { b.pose({ bd: 1.35, cd: 1.5, be: 0.25, gesto: 'pensa' }); b.gira = Math.sin(t * 1.4 + i) * 0.16 }
        qs[i].visible = !sabe; qs[i].position.y = 1.78 + Math.sin(t * 2.4 + i) * 0.06; qs[i].rotation.y = Math.sin(t * 1.8 + i) * 0.7 })
    }
  }
  private facto() {
    const moeda = new THREE.Group(), face = (certo: boolean) => tela(512, 512, x => { x.fillStyle = certo ? '#b6f500' : '#ff2f5e'; x.fillRect(0, 0, 512, 512); x.strokeStyle = certo ? TINTA : '#ffffff'; x.lineWidth = 74; x.lineCap = x.lineJoin = 'round'; x.beginPath(); if (certo) { x.moveTo(130, 270); x.lineTo(222, 362); x.lineTo(386, 166) } else { x.moveTo(160, 160); x.lineTo(352, 352); x.moveTo(352, 160); x.lineTo(160, 352) } x.stroke() })
    const aro = malha(new THREE.CylinderGeometry(1.05, 1.05, 0.2, 72).rotateX(Math.PI / 2), mat('#e8b64c', 0.25, 0.95)); moeda.add(aro)
    for (const [certo, z] of [[true, 1], [false, -1]] as const) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.93, 64), new THREE.MeshBasicMaterial({ map: face(certo), toneMapped: false })); f.position.z = z * 0.106; if (z < 0) f.rotation.y = Math.PI; moeda.add(f) }
    moeda.position.set(0, 2.35, -0.9); this.cena.add(moeda)
    const raquetes: THREE.Group[] = []
    ;[-2.85, -1.75, -0.6, 0.6, 1.75, 2.85].forEach((x, i) => {
      const g = new THREE.Group()
      this.por(i, x, i % 2 ? 0.55 : 0.05, 0, 1.15)
      for (const [certo, z] of [[true, 1], [false, -1]] as const) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.19, 32), new THREE.MeshBasicMaterial({ map: face(certo), toneMapped: false })); f.position.z = z * 0.02; if (z < 0) f.rotation.y = Math.PI; g.add(f) }
      const cabo = malha(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 10).translate(0, -0.3, 0), mat('#f6f2ff')); g.add(cabo); this.cena.add(g); raquetes.push(g)
    })
    this.vista = [7, 3.9, 1.6]
    return (t: number) => {
      const u = t % 3.4, k = Math.floor(t / 3.4), certa = k % 2 === 0
      moeda.rotation.y = suave(0, 1.7, u) * Math.PI * 7 + (k % 2) * Math.PI; moeda.position.y = 2.35 + Math.sin(suave(0, 1.7, u) * Math.PI) * 0.35
      this.bs.forEach((b, i) => {
        const diz = (i * 7 + k * 3) % 5 < 3, acertou = diz !== certa, p = b.grupo.position, r = raquetes[i], y = 1.28
        if (u > 1.9 && !acertou) { b.pose({ bd: 2.5, cd: 0.1, be: 2.6, abre: 0.25, gesto: 'ups' }); b.humor = 'susto' }
        else { b.pose({ bd: 2.5, cd: 0.1, be: u > 1.9 ? 2.5 : 0.2, salta: u > 1.9 ? Math.abs(Math.sin(t * 7 + i)) * 0.14 : 0, gesto: u > 1.9 ? 'viva' : 'mostra' }); if (u > 1.9) b.humor = 'riso' }
        r.position.set(p.x - 0.34, y + 0.32 + (u > 1.9 && acertou ? Math.abs(Math.sin(t * 7 + i)) * 0.16 : 0), p.z + 0.18); r.rotation.y = (diz ? 0 : Math.PI) + Math.sin(suave(0.1, 0.5, u) * Math.PI) * 1.4
      })
    }
  }
  private palavras() {
    const cs = ['#ffe600', '#ff2f8d', '#b6f500', '#ff8a00', '#b98aff', '#ffffff', '#ff7db4', '#ffe600'], cubos = [...'PALAVRAS'].map((l, i) => {
      const t = tela(256, 256, x => { x.fillStyle = cs[i]; x.fillRect(0, 0, 256, 256); x.fillStyle = TINTA; x.font = '190px Shrikhand, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l, 126, 142) })
      const c = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.66, 0.66, 5, 0.1), mat(cs[i], 0.35)); c.castShadow = true
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); f.position.z = 0.333; c.add(f); this.cena.add(c); return c
    })
    const disco = malha(torno([[1, 0], [0.95, 0.24], [0.86, 0.3], [0, 0.3]], 56), new THREE.MeshPhysicalMaterial({ color: '#ff2f8d', roughness: 0.3, clearcoat: 0.8 })); this.cena.add(disco)
    const mimo = this.por(0, 0, 0, 0.3, 1.35), outros = [-2.9, -2.05, -1.35, 1.35, 2.05, 2.9].map((x, i) => this.por(i + 1, x, i % 2 ? 0.05 : 0.75, 0, 1.1, x > 0 ? -0.7 : 0.7))
    this.vista = [7, 3.7, 1.5]
    return (t: number) => {
      cubos.forEach((c, i) => { const x = i - 3.5, s = Math.max(0, Math.sin(t * 2.2 - i * 0.5)); c.position.set(x * 0.79, 2.72 - x * x * 0.022 + s * s * 0.24, -0.9); c.rotation.set(0, Math.sin(t * 1.1 + i) * 0.22, Math.sin(t * 1.4 + i * 1.7) * 0.09) })
      const k = Math.floor(t / 1.7) % 4, w = Math.sin(t * 9)
      if (k === 0) mimo.pose({ be: 1.5, bd: 1.5, abre: 0.8 + w * 0.25, gesto: 'voa' })
      else if (k === 1) mimo.corre(t * 13, 0.9)
      else if (k === 2) mimo.pose({ be: 1.6, bd: 1.6, ce: 1.6 + w * 0.3, cd: 1.6 - w * 0.3, abre: 0.05, inclina: 0.1, gesto: 'conduz' })
      else mimo.pose({ be: 2.7, bd: 0.3, ce: 0.1, abre: 0.2, pe: 0.9, je: 1.3, gesto: 'danca' })
      const vez = Math.floor(t / 1.7) % 6
      outros.forEach((b, i) => { if (i === vez) { b.pose({ bd: 2.8, cd: 0.05, be: 0.3, salta: Math.abs(Math.sin(t * 7)) * 0.16, gesto: 'grita' }); b.humor = 'riso' } else { b.pose({ bd: 1.3, cd: 1.5, be: 0.2, gesto: 'pensa' }); b.gira = Math.sin(t * 1.5 + i) * 0.14 } })
    }
  }
  private impostor() {
    // parede de esquadra, com as riscas da altura
    const parede = tela(1024, 512, x => { x.fillStyle = '#d9c9dc'; x.fillRect(0, 0, 1024, 512); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#8d7396' : '#5a3d66'; x.fillRect(0, i * 60 + 20, 1024, i % 2 ? 4 : 9) } })
    const p = malha(new THREE.PlaneGeometry(11, 4.2), mat('#ffffff', 0.8, 0, { map: parede }), false); p.position.set(0, 2.1, -1.4); this.cena.add(p)
    const n = 6, mau = 3
    for (let i = 0; i < n; i++) this.por(i, (i - 2.5) * 1.12, 0, 0, 1.3)
    const q = this.pergunta('#ff3355', 0.5); this.cena.add(q)
    this.foco('#ffe9cf', 60, [0, 7, 7], [0, 1, 0], 0.7, false)
    const foco = this.foco('#fff4dd', 420, [0, 5.6, 5.5], [0, 0.8, 0], 0.16); foco.penumbra = 0.35
    this.vista = [7, 3.2, 1.25]
    return (t: number) => {
      const c = t % 9, x = c < 6 ? Math.sin(c * 1.05) * 2.9 : mistura(Math.sin(6.3) * 2.9, (mau - 2.5) * 1.12, suave(6, 6.6, c)), visto = c > 6.6
      foco.target.position.set(x, 0.8, 0); foco.position.x = x * 0.5
      q.visible = visto; q.position.set((mau - 2.5) * 1.12, 1.98 + Math.abs(Math.sin(t * 5)) * 0.1, 0); q.rotation.y = Math.sin(t * 3) * 0.5
      this.bs.forEach((b, i) => {
        const bx = (i - 2.5) * 1.12, luz = Math.abs(bx - x) < 0.6
        b.grupo.rotation.y = FRENTE
        if (visto && i === mau) { b.pose({ be: 2.6, bd: 2.6, ce: 0.3, cd: 0.3, abre: -0.15, gesto: 'rende' }); b.humor = 'susto' }
        else if (visto) { const d = Math.sign(mau - i); b.grupo.rotation.y = FRENTE + d * 0.75; b.pose({ bd: 1.5, cd: 0.05, be: 0.1, gesto: 'aponta' }) }
        else if (luz) { b.pose({ be: 0.5, bd: 0.5, ce: 1.2, cd: 1.2, abre: 0.6, gesto: 'eu' }); b.gira = Math.sin(t * 8) * 0.1; b.humor = 'susto' }
        else { b.parado(t + i * 2); b.gira = Math.sin(t * 1.2 + i * 2) * 0.12 }
      })
    }
  }
  private surpresa() {
    const caixa = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: '#ff2f8d', roughness: 0.3, clearcoat: 0.7 }), fita = mat('#ffe600', 0.3)
    for (const [w, d, x, z] of [[2, 0.1, 0, 0.95], [2, 0.1, 0, -0.95], [0.1, 2, 0.95, 0], [0.1, 2, -0.95, 0]]) { const l = malha(new RoundedBoxGeometry(w, 1.25, d, 3, 0.03), m); l.position.set(x, 0.62, z); caixa.add(l) }
    const f = malha(new THREE.BoxGeometry(0.32, 1.26, 0.03), fita); f.position.set(0, 0.62, 1.01); caixa.add(f); this.cena.add(caixa)
    const tampa = new THREE.Group(); tampa.add(malha(new RoundedBoxGeometry(2.2, 0.3, 2.2, 4, 0.07), m)); const f2 = malha(new THREE.BoxGeometry(0.34, 0.315, 2.22), fita); tampa.add(f2)
    for (const s of [-1, 1]) { const l = malha(new THREE.TorusGeometry(0.25, 0.075, 14, 32).scale(1, 0.72, 1), fita); l.position.set(s * 0.26, 0.3, 0.2); l.rotation.z = s * 0.45; tampa.add(l) } this.cena.add(tampa)
    const sai = this.por(0, 0, 0, 0, 1.3), roda = [-2.9, -1.95, 1.95, 2.9].map((x, i) => this.por(i + 1, x, i === 0 || i === 3 ? 0 : 0.7, 0, 1.15, x > 0 ? -0.5 : 0.5))
    this.vista = [6.9, 4, 1.65]
    const CICLO = 5
    return (t: number) => {
      const u = (t + 1.6) % CICLO, abre = suave(1.1, 1.45, u) * (1 - suave(4.2, 4.8, u)), treme = u < 1.1 ? Math.sin(t * 42) * 0.03 * suave(0.2, 1.1, u) : 0
      caixa.rotation.z = treme; tampa.position.set(abre * 1.35, 1.38 + Math.sin(abre * Math.PI * 0.5) * 1.05, -0.5 * abre); tampa.rotation.set(0, 0, treme - abre * 0.75)
      sai.grupo.position.y = -1.7 + abre * (2.35 + Math.abs(Math.sin(t * 4.2)) * 0.18); sai.grupo.visible = abre > 0.05
      sai.pose({ be: 2.6, bd: 2.6, abre: -0.35, gesto: 'tcha' }); sai.humor = 'riso'
      if (u > 1.2 && u < 1.75) for (let i = 0; i < 4; i++) this.papel.solta((Math.random() - 0.5) * 0.9, 1.6, 0, [0, 4.6, 0.8], 2.4, 0.11, 3.2)
      roda.forEach((b, i) => { if (u < 1.1) { b.pose({ be: 1, bd: 1, ce: 1.7, cd: 1.7, abre: 0.1, inclina: 0.12, gesto: 'espera' }) } else if (u < 1.8) { b.pose({ be: 2.5, bd: 2.5, abre: 0.4, inclina: -0.18, salta: Math.sin(suave(1.1, 1.8, u) * Math.PI) * 0.3, gesto: 'susto' }); b.humor = 'susto' } else b.festeja(t + i) })
    }
  }
  private torneio() {
    const ouro = new THREE.MeshPhysicalMaterial({ color: '#ffc53a', roughness: 0.2, metalness: 0.75, clearcoat: 0.8, emissive: '#ff9a00', emissiveIntensity: 0.24 }), taca = new THREE.Group()
    taca.add(malha(torno([[0, 0.42], [0.42, 0.42], [0.42, 0.5], [0.16, 0.62], [0.12, 0.92], [0.24, 1.02], [0.6, 1.3], [0.76, 1.75], [0.8, 2.1], [0.85, 2.13], [0.8, 2.16], [0.72, 2.1], [0.5, 1.35], [0, 1.2]], 72), ouro))
    for (const s of [-1, 1]) { const a = malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.74, 1.95], [1.16, 1.98], [1.22, 1.6], [0.95, 1.32], [0.56, 1.28]].map(([x, y]) => new THREE.Vector3(s * x, y, 0))), 40, 0.062, 14), ouro); taca.add(a) }
    const pe = malha(new RoundedBoxGeometry(1.15, 0.42, 1.15, 4, 0.05).translate(0, 0.21, 0), mat(TINTA, 0.25, 0.3)); taca.add(pe)
    const n1 = tela(256, 256, x => { x.fillStyle = TINTA; x.font = '230px Shrikhand, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1', 122, 146) }), num = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: n1, transparent: true, toneMapped: false })); num.position.set(0, 1.78, 0.83); num.rotation.x = -0.12; taca.add(num)
    taca.scale.setScalar(1.15); this.cena.add(taca)
    const n = 8
    for (let i = 0; i < n; i++) this.por(i, 0, 0, 0, 1.15)
    this.vista = [7, 3.7, 1.4]
    return (t: number) => {
      taca.rotation.y = Math.sin(t * 0.7) * 0.45
      // correm todos à volta da taça
      this.bs.forEach((b, i) => { const a = (i / n) * Math.PI * 2 + t * 0.75, r = 2.75; b.grupo.position.set(Math.cos(a) * r, 0, Math.sin(a) * 1.45); b.grupo.rotation.y = Math.atan2(-Math.cos(a) * 1.45, -Math.sin(a) * r); b.corre(t * 12 + i * 1.3, 0.85); b.humor = i % 2 ? 'riso' : 'feliz' })
      if (Math.random() < 0.3) this.papel.solta((Math.random() - 0.5) * 6, 4, (Math.random() - 0.5) * 2, [0, 0, 0], 0.6, 0.11, 4)
    }
  }
}
