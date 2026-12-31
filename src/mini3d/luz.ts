import * as THREE from 'three'
import { META_LUZ } from '../engine/grupo'
import { Boneco, CORES, etiqueta, type Gente } from './boneco'
import { clarao, confetes, degrade, Feixes, Led, Plateia, rasto, trelica } from './cenario'
import { limita, malha, mat, mistura, Palco, Pedacos, suave, tela, torno, type OpcoesPalco } from './palco'
import { Porteiro } from './porteiro'

export interface EstadoLuz { fase: 'pronto' | 'contagem' | 'jogo' | 'fim'; gente: Gente[]; pos: Record<string, number>; luz: 'verde' | 'vermelha'; quedas: Record<string, number>; chegada: string[]; bebem: string[] }
const COMP = 15.5, FAIXA = 0.56

const ladrilho = () => { const t = tela(256, 256, x => { x.fillStyle = '#2b0a3c'; x.fillRect(0, 0, 256, 256); for (const [i, j] of [[0, 0], [1, 1]]) { x.fillStyle = '#381050'; x.fillRect(i * 128, j * 128, 128, 128) } x.strokeStyle = '#16041f'; x.lineWidth = 5; x.strokeRect(0, 0, 128, 128); x.strokeRect(128, 128, 128, 128) }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(22, 15); return t }

/** Em cada vermelho, cada pessoa fica como estava: mal. */
const ESTATUAS: Parameters<Boneco['pose']>[0][] = [
  { be: -0.7, bd: 0.75, pe: 0.6, pd: -0.35, inclina: 0.16 },
  { be: 2.8, bd: -0.4, abre: 0.3, pe: 1.2, je: 1.4, pd: 0, inclina: -0.12 },
  { be: 1.3, bd: 1.3, abre: 0.9, ce: 0.1, cd: 0.1, pe: 0, pd: -1, jd: 0.2, inclina: 0.38 },
  { be: 0.5, bd: 0.5, abre: 1.1, ce: 1.9, cd: 1.9, je: 0.5, jd: 0.5, pe: 0.3, pd: 0.3 },
  { be: 2.5, bd: 2.5, abre: -0.3, ce: 0.9, cd: 0.9, pe: 0.9, pd: -0.6, je: 0.9 },
  { be: 1.7, bd: -0.9, ce: 0, cd: 1.7, pe: -0.7, je: 1.6, pd: 0.1, inclina: 0.3 },
]

/** Pista com uma faixa para cada pessoa e um porteiro enorme na meta, que se vira quando a luz fica vermelha. */
export class Luz3D extends Palco<EstadoLuz> {
  private gente: { b: Boneco; x: number; fase: number; z: number; quedas: number; voa: number; de: number }[] = []
  private piso!: THREE.Group
  private porteiro = new Porteiro()
  private po!: Pedacos
  /** abanão da imagem quando a luz fica vermelha ou alguém cai */
  private choque = 0
  private vira = 0
  private lampadas: THREE.MeshStandardMaterial[] = []
  private claroes: THREE.Sprite[] = []
  private povo!: Plateia
  private led!: Led
  private feixes!: Feixes
  private papel!: Pedacos
  /** há quanto tempo está verde, e em que segundo o porteiro finge que se vira */
  private verde = 0
  private finta = 0
  private vermelhos = 0
  private gozo = 0
  private cor!: THREE.SpotLight
  private topo!: THREE.HemisphereLight
  /** 0 vê-se a pista toda, 1 a câmara está em cima da meta */
  private perto = 0
  constructor(o: OpcoesPalco, e: EstadoLuz) { super(o, e) }

  protected montar() {
    this.cena.background = degrade(['#12031c', '#2a0838']); this.ambiente(0.6, '#2a0838'); this.papel = confetes(220, 0.02); this.cena.add(this.papel.malha)
    const g = this.porteiro.grupo; g.position.set(COMP + 1.75, 0, 0.9); g.scale.setScalar(1.12); this.cena.add(g)
    this.po = new Pedacos(110, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#e9c6ff', transparent: true, opacity: 0.4, depthWrite: false }), 0.03, 0.5, 0); this.cena.add(this.po.malha)
    const poste = malha(new THREE.BoxGeometry(0.16, 3.4, 0.16), mat('#3a1450', 0.4, 0.5)); poste.position.set(COMP + 1, 1.7, -3.3); this.cena.add(poste)
    const caixa = malha(new THREE.BoxGeometry(1.15, 2.2, 0.5), mat('#1a0626', 0.4, 0.3)); caixa.position.set(COMP + 1, 3.4, -3.3); caixa.rotation.y = -0.25
    for (const [y, c] of [[0.52, '#ff1f3d'], [-0.52, '#4dff5a']] as const) {
      const m = mat('#1a0a10', 0.25, 0, { emissive: c, emissiveIntensity: 0 }), l = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20).scale(1, 1, 0.35), m); l.position.set(0, y, 0.27)
      const pala = malha(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 32, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), mat('#1a0626', 0.5, 0.2, { side: THREE.DoubleSide })); pala.position.set(0, y, 0.36)
      const cl = clarao(c, 3.4, 0); cl.position.set(0, y, 0.6); this.claroes.push(cl)
      caixa.add(l, pala, cl); this.lampadas.push(m)
    }
    this.cena.add(caixa)
    this.foco('#fff0dc', 430, [COMP / 2 - 2, 13, 6], [COMP / 2, 0, 0], 0.75); this.cor = this.foco('#4dff5a', 0, [COMP + 1, 9, 4], [COMP / 2, 0, 0], 0.9, false)
    this.topo = new THREE.HemisphereLight('#ffffff', '#5a1478', 0.7); this.cena.add(this.topo)
    this.por()
  }
  private por() {
    for (const p of this.gente) this.cena.remove(p.b.grupo)
    if (this.piso) this.cena.remove(this.piso)
    const { gente } = this.e, n = gente.length, larg = n * FAIXA
    this.piso = new THREE.Group()
    const chao = tela(2048, 1024, x => {
      x.fillStyle = '#5a1478'; x.fillRect(0, 0, 2048, 1024)
      for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? '#6b1c8d' : '#571173'; x.fillRect(0, (i * 1024) / n, 2048, 1024 / n); x.fillStyle = CORES[i % CORES.length]; x.globalAlpha = 0.9; x.fillRect(0, (i * 1024) / n + 1024 / n - 4, 2048, 4); x.globalAlpha = 1 }
      x.fillStyle = '#fff'; x.fillRect(0, 0, 14, 1024)
      const q = 1024 / Math.max(8, n * 2); for (let i = 0; i * q < 1024; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) % 2 ? '#2a0038' : '#fff'; x.fillRect(2048 - (3 - j) * 34, i * q, 34, q) }
    })
    const p = malha(new THREE.BoxGeometry(COMP + 0.3, 0.2, larg), [mat('#4a0f66'), mat('#4a0f66'), mat('#ffffff', 0.34, 0, { map: chao }), mat('#4a0f66'), mat('#4a0f66'), mat('#4a0f66')] as unknown as THREE.Material); p.position.set(COMP / 2 + 0.1, -0.1, 0)
    const volta = malha(new THREE.BoxGeometry(60, 0.2, 40), mat('#ffffff', 0.4, 0, { map: ladrilho() })); volta.position.y = -0.22; this.piso.add(p, volta)
    // bordas de néon, cordão de veludo, público e o ecrã da discoteca ao fundo
    const atras = -larg / 2
    for (const z of [atras - 0.06, -atras + 0.06]) { const n1 = new THREE.Mesh(new THREE.BoxGeometry(COMP + 0.3, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#ff5fae' })); n1.position.set(COMP / 2 + 0.1, 0.02, z); const r = rasto('#ff2f8d', COMP + 0.6, 1.3, 0.6); r.position.set(COMP / 2 + 0.1, 0.03, z); this.piso.add(n1, r) }
    const ouro = mat('#e8b64c', 0.25, 0.95), veludo = mat('#c4124e', 0.6), nP = 12
    for (let i = 0; i < nP; i++) {
      const x = (i / (nP - 1)) * (COMP + 0.4), po = malha(torno([[0, 0], [0.17, 0.01], [0.17, 0.05], [0.04, 0.08], [0.035, 0.85], [0.075, 0.9], [0.06, 0.98], [0, 1]], 20), ouro); po.position.set(x, -0.1, atras - 0.75); this.piso.add(po)
      if (i < nP - 1) { const d = (COMP + 0.4) / (nP - 1), c = new THREE.CatmullRomCurve3([[0, 0.78], [0.25, 0.56], [0.5, 0.48], [0.75, 0.56], [1, 0.78]].map(([u, y]) => new THREE.Vector3(x + u * d, y, atras - 0.75))); this.piso.add(malha(new THREE.TubeGeometry(c, 20, 0.05, 8), veludo)) }
    }
    this.povo = new Plateia(111, (i, a, b) => { const l = i % 3; return [((Math.floor(i / 3) + 0.5) / 37) * (COMP + 1.6) - 0.8 + (a - 0.5) * 0.35, -0.1 + l * 0.25, atras - 1.4 - l * 0.85 - b * 0.3] }, 0.26); this.piso.add(this.povo.malha)
    this.led = new Led(15, 3.4, ''); this.led.grupo.position.set(COMP / 2, 1.45, atras - 4.1); this.piso.add(this.led.grupo)
    const tr = trelica(COMP + 3); tr.position.set(COMP / 2, 3.9, atras - 4.4); this.piso.add(tr)
    this.feixes = new Feixes([0, 1, 2, 3, 4, 5].map(i => [i * (COMP / 5), 3.7, atras - 4.4]), 7, 1.4, undefined, 0.24); this.piso.add(this.feixes.grupo)
    this.cena.add(this.piso)
    this.gente = gente.map((g, i) => {
      const b = new Boneco(g, CORES[i % CORES.length]), z = (i - (n - 1) / 2) * FAIXA
      b.nome.visible = false
      const e = etiqueta(g.nome, Math.min(0.42, FAIXA * 0.8), '#2a0038', CORES[i % CORES.length]); e.center.set(0.5 + e.userData.largura / 2 / e.scale.x, 0.5); e.position.set(-0.55, 0.05, z); this.piso.add(e)
      b.grupo.scale.setScalar(1.3); this.cena.add(b.grupo)
      return { b, x: this.onde(g.id), fase: i, z, quedas: this.e.quedas[g.id] ?? 0, voa: 9, de: 0 }
    })
  }
  private onde(id: string) { const p = (this.e.pos[id] ?? 0) / META_LUZ; return this.e.chegada.includes(id) ? COMP + 0.55 : Math.min(0.985, p) * COMP }
  protected mudou(a: EstadoLuz) { if (this.e.gente.map(g => g.id).join() !== a.gente.map(g => g.id).join()) this.por() }
  protected passo(dt: number) {
    const { e, tempo: T } = this, joga = e.fase === 'jogo', para = joga && e.luz === 'vermelha'
    if (joga && !para) { if (!this.verde) this.finta = Math.random() < 0.6 ? 0.9 + Math.random() * 1.6 : 99; this.verde += dt } else { if (this.verde && para) { this.vermelhos++; this.choque = 1 } this.verde = 0 }
    // a finta nunca chega a virar-se: a luz continua verde e quem parar só perde tempo
    const engana = this.verde > this.finta && this.verde < this.finta + 0.42
    this.gozo = Math.max(0, this.gozo - dt); this.choque *= Math.exp(-dt * 6)
    const antesVira = this.vira, alvoVira = para || e.fase === 'pronto' || e.fase === 'fim' ? 1 : engana ? 0.42 : 0
    this.vira += (alvoVira - this.vira) * (1 - Math.exp(-dt * 11))
    const g = this.porteiro.grupo
    g.rotation.y = mistura(Math.PI + 0.25, -0.5, this.vira) + (para ? Math.sin(T * 1.7) * 0.2 : 0)
    g.position.y = Math.abs(Math.sin(this.vira * Math.PI)) * 0.14
    // a cabeça vai sempre à frente do corpo; na finta, espreita por cima do ombro
    this.porteiro.passo(T, this.gozo ? 'ri' : para ? 'aponta' : joga ? 'costas' : 'espera', limita(-(alvoVira - antesVira) * 1.1 - (engana ? 0.55 : 0), -0.9, 0.9) + (para ? Math.sin(T * 1.7 + 0.5) * 0.25 : 0))
    this.claroes[0].material.opacity = para ? 0.9 : 0; this.claroes[1].material.opacity = joga && !para ? 0.75 : 0
    this.povo.passo(T, para ? 0 : joga ? 0.8 : 0.4); this.led.passo(T, para ? 0.15 : 0.8); this.feixes.passo(T, para ? 0.35 : 1)
    if (e.fase === 'fim' && Math.random() < 0.5) this.papel.solta(COMP + 0.3 + (Math.random() - 0.5) * 2, 4.2, (Math.random() - 0.5) * this.gente.length * FAIXA, [0, 0, 0], 0.7, 0.13, 4)
    this.papel.passo(dt)
    this.lampadas[0].emissiveIntensity = para ? 1.7 : 0.06; this.lampadas[1].emissiveIntensity = joga && !para ? 1.5 : 0.06
    this.cor.color.set(para ? '#ff1f3d' : '#4dff5a'); this.cor.intensity += ((para ? 620 + this.choque * 700 : joga ? 260 : 0) - this.cor.intensity) * (1 - Math.exp(-dt * 12)); this.topo.intensity = para ? 0.35 : 0.7
    for (const p of this.gente) {
      const { b } = p, id = b.g.id, alvo = this.onde(id), q = e.quedas[id] ?? 0
      if (q > p.quedas) { p.voa = 0; p.de = p.x; this.gozo = 1.8; this.choque = 0.7; for (let k = 0; k < 9; k++) this.po.solta(p.x, 0.1, p.z, [0, 0.5, 0], 1.1, 0.2, 0.7) }
      p.quedas = q; b.gira = 0
      let y = 0, rola = 0
      if (p.voa < 1) {
        // apanhado: volta pelo ar ao ponto de partida
        p.voa += dt / 1.15
        const u = Math.min(1, p.voa); p.x = mistura(p.de, 0, suave(0, 1, u)); y = Math.sin(u * Math.PI) * (0.9 + p.de * 0.08)
        // sai disparado, dá uma cambalhota e aterra de pé
        b.pose({ be: 2.5 + Math.sin(u * 40) * 0.35, bd: 2.3 + Math.cos(u * 38) * 0.35, abre: -0.6, pe: 0.8 + Math.sin(u * 30) * 0.3, pd: 0.6 - Math.sin(u * 30) * 0.3, estica: 0.12 * Math.sin(u * Math.PI), gesto: 'voa' }); b.humor = 'susto'; b.gira = Math.sin(u * 22) * 0.3; rola = suave(0.12, 0.88, u) * Math.PI * 2
        if (Math.random() < 0.5) this.po.solta(p.x, y + 0.4, p.z, [0, 0, 0], 0.15, 0.13, 0.6)
        if (u === 1) for (let k = 0; k < 9; k++) this.po.solta(p.x, 0.06, p.z, [0, 0.3, 0], 1.2, 0.16, 0.6)
      } else {
        const antes = p.x; p.x += (alvo - p.x) * (1 - Math.exp(-dt * 3.2))
        const v = dt ? (p.x - antes) / dt : 0, k = Math.min(1, Math.abs(v) / 0.5)
        p.fase += dt * (5 + Math.min(16, Math.abs(v) * 7))
        if (e.chegada.includes(id) && p.x > COMP) { if (e.fase === 'fim' || Math.sin(T + p.z) > 0) b.festeja(T); else b.parado(T) }
        else if (e.fase === 'fim' && e.bebem.includes(id)) { b.pose({ be: 0.15 + Math.sin(T * 2) * 0.08, bd: 0.15 - Math.sin(T * 2) * 0.08, inclina: 0.42, je: 0.3, jd: 0.3, gesto: 'triste' }); b.humor = 'triste' }
        else if (para && k < 0.12) { const q = Math.round(p.z / FAIXA + 40) + this.vermelhos; b.pose({ ...ESTATUAS[q % ESTATUAS.length], gesto: `estatua${q % ESTATUAS.length}`, estica: Math.sin(T * 34 + q) * 0.05 * this.choque }); b.humor = q % 2 ? 'susto' : 'esforco'; b.gira = Math.sin(T * 37 + p.z * 9) * 0.03 }
        else if (k > 0.05) {
          b.corre(p.fase, k)
          // pó a cada passada, e uma nuvem quando travam
          if ((k > 0.6 && Math.random() < dt * 5) || (para && Math.random() < dt * 24)) this.po.solta(p.x - 0.12, 0.05, p.z, [-0.4, 0.25, 0], 0.25, 0.1, 0.55)
        }
        else b.parado(T + p.z)
      }
      b.grupo.position.set(p.x, y + 0.75 * (1 - Math.cos(rola)) * 0.5, p.z); b.grupo.rotation.order = 'ZYX'; b.grupo.rotation.z = rola
      // um pouco de lado para a câmara, para se ver a camisola
      const frente = p.voa >= 1 && (e.fase !== 'jogo' || e.chegada.includes(id)) ? -1.35 : -1.05
      b.grupo.rotation.y += (frente - b.grupo.rotation.y) * (1 - Math.exp(-dt * 8))
    }
    this.po.passo(dt)
    // a câmara aproxima-se quando alguém está quase a chegar e, no fim, vai ter com quem ganhou
    const larg = this.gente.length * FAIXA, frente = Math.max(0, ...this.gente.map(p => p.x)) / COMP, ganhou = e.fase === 'fim' ? this.gente.find(p => p.b.g.id === e.chegada[0]) : undefined
    this.perto += ((ganhou ? 1 : 0) - this.perto) * (1 - Math.exp(-dt * 1.7))
    const k = this.perto, tenso = joga ? suave(0.62, 0.95, frente) : 0
    this.enquadrar(mistura(COMP + 7.5 - tenso * 1.1 - this.choque * 0.35, 11.5, k), mistura(Math.max(6.2, larg * 0.68 + 3), 6.4, k), 32)
    const x = mistura(COMP / 2 + 0.6 + tenso * 0.45, COMP - 0.9, k), z = mistura(-0.35, ganhou?.z ?? 0, k)
    this.cam.position.set(x + Math.sin(T * 0.2) * 0.3, mistura(22, 17, k), mistura(23.4, 27.4, k) + z); this.cam.lookAt(x, 0.75, z)
    this.cam.updateMatrixWorld(); for (const p of this.gente) p.b.encara(this.cam)
  }
}
