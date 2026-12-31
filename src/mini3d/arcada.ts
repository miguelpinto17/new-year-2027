import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { merito } from '../engine/duelo'
import type { TipoDuelo } from '../engine/types'
import { Boneco } from './boneco'
import { clarao, confetes, degrade, Feixes, Led, Plateia, trelica } from './cenario'
import type { EstadoMini, OpcoesMini } from './estado'
import { limita, malha, mat, mistura, Palco, Pedacos, suave, tela } from './palco'

const FRENTE = -Math.PI / 2, TOPO = 0.6, TAM = 1.75
interface Botao { cabeca: THREE.Mesh; m: THREE.MeshStandardMaterial; luz: THREE.Sprite; baixo: number }

/** O palco dos duelos de dedo: os dois atrás de um botão gigante, com o público ao fundo. */
export abstract class Arcada extends Palco<EstadoMini> {
  protected b: Boneco[] = []
  protected bt: Botao[] = []
  protected faiscas!: Pedacos
  protected papel!: Pedacos
  /** há quanto tempo se joga; menos de zero antes de começar */
  protected jogo = -1
  protected abstract tipo: TipoDuelo
  protected abstract x: number
  protected animo = 0.35
  protected botoes = true
  protected ceu = ['#1c0430', '#54107a', '#c0127f']
  private feixes!: Feixes
  private led!: Led
  private povo!: Plateia
  private caiu = 0
  protected op: OpcoesMini
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  protected abstract cenario(): void
  protected abstract vez(dt: number): void

  protected montar() {
    const { op, cena } = this
    this.ambiente(0.42, '#2a0838'); cena.background = degrade(this.ceu); cena.fog = new THREE.Fog('#54107a', 14, 32)
    cena.add(malha(new THREE.PlaneGeometry(40, 26).rotateX(-Math.PI / 2), mat('#5a1580', 0.32, 0.1), false))
    const palco = malha(new RoundedBoxGeometry(9.6, 0.3, 4.4, 3, 0.08), mat('#3a0d5c', 0.35, 0.2)); palco.position.set(0, -0.12, 0); cena.add(palco)
    this.povo = new Plateia(64, (i, a) => { const f = i % 4; return [(Math.floor(i / 4) - 7.5) * 1.1 + a * 0.3 + (f % 2) * 0.4, 0.15 + f * 0.55, -3.4 - f * 0.9] }, 0.24); cena.add(this.povo.malha)
    this.led = new Led(8, 1.9, ''); this.led.grupo.position.set(0, 5.1, -7.4); cena.add(this.led.grupo)
    const tr = trelica(20); tr.position.set(0, 6.1, -5); cena.add(tr)
    this.feixes = new Feixes([-7, -3.5, 3.5, 7].map(x => [x, 5.9, -5]), 8, 1.4, undefined, 0.18); cena.add(this.feixes.grupo)
    this.foco('#fff0dc', 190, [0, 9, 8], [0, 0.8, 0], 0.75); this.foco('#ff6a00', 70, [-8, 6, 5], [-2, 1, 0], 0.7, false); this.foco('#36c9ff', 70, [8, 6, 5], [2, 1, 0], 0.7, false)
    cena.add(new THREE.HemisphereLight('#ffe3f1', '#5a1478', 0.45))
    op.cores.forEach((cor, i) => {
      const s = i ? 1 : -1, z = 0.95
      const g = op.gente?.[i] ?? { id: `x${i}`, nome: '', avatar: '🙂' }, b = new Boneco(g, cor)
      b.nome.visible = false; b.grupo.scale.setScalar(TAM); b.grupo.position.set(s * this.x, 0.03, 0.1); b.grupo.rotation.y = FRENTE - s * 0.3; cena.add(b.grupo); this.b.push(b)
      if (!this.botoes) return
      const pe = malha(new THREE.CylinderGeometry(0.4, 0.5, TOPO - 0.16, 32), mat('#1d0a2c', 0.35, 0.5)); pe.position.set(s * (this.x - 0.12), (TOPO - 0.16) / 2, z); cena.add(pe)
      const aro = malha(new THREE.TorusGeometry(0.4, 0.05, 12, 40).rotateX(Math.PI / 2), mat('#f4e9ff', 0.25, 0.6)); aro.position.set(pe.position.x, TOPO - 0.16, z); cena.add(aro)
      const m = mat(cor, 0.3, 0, { emissive: cor, emissiveIntensity: 0.12 }), c = malha(new THREE.SphereGeometry(0.36, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), m); c.position.set(pe.position.x, TOPO - 0.14, z); cena.add(c)
      const luz = clarao(cor, 1.9, 0); luz.position.set(pe.position.x, TOPO + 0.1, z + 0.1); cena.add(luz)
      this.bt.push({ cabeca: c, m, luz, baixo: 0 })
    })
    this.faiscas = new Pedacos(90, new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: '#ffe600' }), 0.05, 7, 0.4); cena.add(this.faiscas.malha)
    this.papel = confetes(110, 0.05); cena.add(this.papel.malha)
    this.cenario()
  }
  /** Carrega no botão desta pessoa. */
  protected bate(i: number, forca = 1) {
    const q = this.bt[i], p = q.cabeca.position; q.baixo = 1
    for (let n = 0; n < 5 * forca; n++) this.faiscas.solta(p.x, TOPO + 0.08, p.z, [0, 2.4, 0.3], 1.7, 0.075, 0.6)
  }
  /** Quem está à frente depois de os dois acabarem; null enquanto falta alguém ou se empataram. */
  protected melhor(): 0 | 1 | null {
    const { ganha, valores: [x, y] } = this.e
    if (ganha !== null) return ganha
    if (x === undefined || y === undefined) return null
    const a = merito(this.tipo, x), b = merito(this.tipo, y)
    return a === b ? null : a > b ? 0 : 1
  }
  protected festa(dt: number, g: 0 | 1) {
    this.caiu += dt * 46
    for (; this.caiu > 1; this.caiu--) this.papel.solta(this.b[g].grupo.position.x + (Math.random() - 0.5) * 2.6, 4.4, 0.5 + Math.random(), [0, -0.4, 0], 0.7, 0.13, 3)
  }
  protected final(i: number, g: 0 | 1) {
    const b = this.b[i]
    if (g === i) b.festeja(this.tempo)
    else { b.pose({ be: 0.1, bd: 0.1, inclina: 0.3, gesto: 'perde' }); b.humor = 'triste'; b.gira = Math.sin(this.tempo * 1.5) * 0.06 + 0.15 }
  }
  protected passo(dt: number) {
    const T = this.tempo, { cam } = this
    if (this.e.aJogar) this.jogo = this.jogo < 0 ? 0 : this.jogo + dt
    this.vez(dt)
    for (const q of this.bt) {
      q.baixo *= Math.exp(-dt * 11); q.cabeca.scale.y = 1 - 0.55 * q.baixo; q.m.emissiveIntensity = 0.12 + 0.7 * q.baixo; q.luz.material.opacity = 0.75 * q.baixo
    }
    this.faiscas.passo(dt); this.papel.passo(dt); this.povo.passo(T, this.animo); this.led.passo(T, 0.3 + this.animo * 0.6); this.feixes.passo(T)
    // os cartões e o título ocupam o cimo do ecrã, e o chão da TV tapa-lhe a oitava parte de baixo
    this.enquadrar(9.4, 6.1, 10); cam.position.set(Math.sin(T * 0.3) * 0.5, 2.9, 10); cam.lookAt(0, 1.5, 0); cam.updateMatrixWorld()
    for (const b of this.b) b.encara(cam)
  }
}

/** Dedo furioso: cada martelada enche o tubo da sua cor. */
export class Toques3D extends Arcada {
  protected tipo = 'toques' as const
  protected x = 2.75
  private tubo: { cheio: THREE.Mesh; topo: THREE.Sprite; v: number }[] = []
  private ritmo = [0, 0]
  private quando = [0, 0]
  private fase = [0, 1.5]
  protected cenario() {
    this.op.cores.forEach((cor, i) => {
      const x = i ? 0.72 : -0.72
      const base = malha(new THREE.CylinderGeometry(0.46, 0.52, 0.22, 36), mat('#1d0a2c', 0.35, 0.5)); base.position.set(x, 0.12, -0.5)
      const tampa = malha(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 36), mat('#f4e9ff', 0.25, 0.6)); tampa.position.set(x, 3.7, -0.5)
      const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 3.42, 36, 1, true), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.14, roughness: 0.05, depthWrite: false })); vidro.position.set(x, 1.94, -0.5)
      const cheio = malha(new THREE.CylinderGeometry(0.29, 0.29, 1, 32).translate(0, 0.5, 0), mat(cor, 0.35, 0, { emissive: cor, emissiveIntensity: 0.3 }), false); cheio.position.set(x, 0.23, -0.5)
      const topo = clarao(cor, 1.5, 0.7); topo.position.set(x, 0.3, -0.2)
      const riscos = new THREE.InstancedMesh(new THREE.TorusGeometry(0.365, 0.012, 6, 36).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f4e9ff', transparent: true, opacity: 0.55 }), 6), o = new THREE.Object3D()
      for (let k = 0; k < 6; k++) { o.position.set(x, 0.72 + k * 0.5, -0.5); o.updateMatrix(); riscos.setMatrixAt(k, o.matrix) }
      riscos.frustumCulled = false
      this.cena.add(base, tampa, cheio, riscos, vidro, topo); this.tubo.push({ cheio, topo, v: 0 })
    })
  }
  protected mudou(a: EstadoMini) {
    for (const i of [0, 1]) {
      const d = this.e.vivos[i] - a.vivos[i]
      if (d > 0) { this.ritmo[i] = limita(d / Math.max(0.35, this.tempo - this.quando[i]), 1, 16); this.quando[i] = this.tempo }
    }
  }
  protected vez(dt: number) {
    const { e, tempo: T } = this, v = [0, 1].map(i => e.valores[i] ?? e.vivos[i]), max = Math.max(60, ...v) * 1.06, g = this.melhor()
    this.animo = g !== null ? 1 : e.aJogar ? 0.8 : 0.3
    if (g !== null) this.festa(dt, g)
    this.tubo.forEach((t, i) => {
      t.v = mistura(t.v, v[i], 1 - Math.exp(-dt * 4)); const h = Math.max(0.02, (t.v / max) * 3.4)
      t.cheio.scale.y = h; t.topo.position.y = 0.23 + h; t.topo.material.opacity = e.aJogar ? 0.55 + 0.3 * Math.sin(T * 19 + i) : 0.4
      if (g !== null) return this.final(i, g)
      const b = this.b[i], toca = e.aJogar && e.valores[i] === undefined && T - this.quando[i] < 1.3 && this.ritmo[i] > 0
      if (!toca) {
        if (!e.aJogar || e.valores[i] !== undefined) { b.pose({ be: 1.3, bd: 1.3, ce: 0.7, cd: 0.7, inclina: 0.12, salta: Math.abs(Math.sin(T * 5 + i)) * 0.03, gesto: 'pronto' }); b.humor = 'serio' } else b.parado(T + i)
        return
      }
      const antes = Math.floor(this.fase[i] / Math.PI); this.fase[i] += dt * (9 + this.ritmo[i] * 1.5)
      if (Math.floor(this.fase[i] / Math.PI) !== antes) this.bate(i, 0.7)
      const s = Math.sin(this.fase[i])
      b.pose({ be: 1.5 + s * 0.75, bd: 1.5 - s * 0.75, ce: 0.35, cd: 0.35, abre: -0.12, inclina: 0.24, salta: Math.abs(s) * 0.05, je: 0.25, jd: 0.25, gesto: 'martela' }); b.humor = 'esforco'; b.gira = s * 0.1
    })
  }
}

/** Reflexos: um semáforo entre os dois. A TV acende o verde depois dos telemóveis, para não ajudar quem espreita. */
export class Reflexos3D extends Arcada {
  protected tipo = 'reflexos' as const
  protected x = 2.35
  private luz: { m: THREE.MeshStandardMaterial; s: THREE.Sprite }[] = []
  private tocou = [-1, -1]
  protected cenario() {
    const preto = mat('#1a1022', 0.35, 0.5), poste = malha(new THREE.CylinderGeometry(0.09, 0.12, 1.4, 20), preto); poste.position.set(0, 0.7, -0.4)
    const pe = malha(new THREE.CylinderGeometry(0.5, 0.6, 0.14, 32), preto); pe.position.set(0, 0.08, -0.4)
    const caixa = malha(new RoundedBoxGeometry(1.24, 2.4, 0.5, 4, 0.16), preto); caixa.position.set(0, 2.15, -0.4); this.cena.add(poste, pe, caixa)
    ;['#ff1f3d', '#35ff5a'].forEach((cor, k) => {
      const y = 2.71 - k * 1.12, m = mat(cor, 0.3, 0, { emissive: cor, emissiveIntensity: 0 })
      const l = malha(new THREE.SphereGeometry(0.42, 32, 18).scale(1, 1, 0.45), m, false); l.position.set(0, y, -0.14)
      const pala = malha(new THREE.CylinderGeometry(0.47, 0.47, 0.34, 32, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), mat('#1a1022', 0.4, 0.4, { side: THREE.DoubleSide })); pala.position.set(0, y, 0)
      const s = clarao(cor, 3.2, 0); s.position.set(0, y, 0.25); this.cena.add(l, pala, s); this.luz.push({ m, s })
    })
  }
  protected mudou(a: EstadoMini) { for (const i of [0, 1]) if (a.valores[i] === undefined && this.e.valores[i] !== undefined) { this.tocou[i] = this.tempo; this.bate(i, 3) } }
  protected vez(dt: number) {
    const { e, tempo: T } = this, joga = this.jogo >= 0, verde = joga && (this.jogo > (this.op.espera ?? 3000) / 1000 + 0.45 || e.valores.some(v => v !== undefined && v >= 0)), g = this.melhor()
    this.animo = g !== null ? 1 : 0.15
    const aceso = joga ? [!verde, verde] : [Math.sin(T * 7) > 0, false]
    this.luz.forEach((l, k) => { const q = 1 - Math.exp(-dt * 30); l.m.emissiveIntensity = mistura(l.m.emissiveIntensity, aceso[k] ? 0.6 : 0, q); l.m.color.setScalar(0).lerp(l.m.emissive, aceso[k] ? 0.45 : 0.05); l.s.material.opacity = mistura(l.s.material.opacity, aceso[k] ? 0.5 : 0, q) })
    if (g !== null && T - Math.max(...this.tocou) > 0.7) { this.festa(dt, g); this.b.forEach((_, i) => this.final(i, g)); return }
    this.b.forEach((b, i) => {
      const v = e.valores[i]
      if (v !== undefined) {
        // a palmada desce depressa e fica em cima do botão
        const k = suave(0, 0.1, T - this.tocou[i]); b.pose({ be: 0.4, bd: mistura(2.5, 1.0, k), cd: 0.1, inclina: 0.1 + 0.2 * k, gesto: 'palmada' }); b.humor = v < 0 ? 'susto' : 'esforco'; return
      }
      const treme = joga ? Math.sin(T * 37 + i * 2) * 0.03 : 0
      b.pose({ be: 0.5, bd: 2.35 + treme, ce: 0.9, cd: 0.35, inclina: 0.16, je: 0.3, jd: 0.3, pe: 0.15, pd: -0.1, salta: joga ? 0 : Math.abs(Math.sin(T * 4 + i)) * 0.03, gesto: 'espera' }); b.humor = 'serio'; b.gira = treme
    })
  }
}

const MAX_S = 10
/** Relógio na cabeça: os mostradores só se destapam no fim, para a TV não ajudar ninguém. */
export class Relogio3D extends Arcada {
  protected tipo = 'relogio' as const
  protected x = 3.15
  private mostrador: { grupo: THREE.Group; ponteiro: THREE.Group; tampa: THREE.Mesh }[] = []
  private abriu = -1
  protected cenario() {
    const cara = tela(512, 512, x => {
      x.fillStyle = '#fff8ee'; x.fillRect(0, 0, 512, 512); x.translate(256, 256)
      const a = (s: number) => (s / MAX_S) * Math.PI * 2 - Math.PI / 2
      x.fillStyle = '#b6f500'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 250, a(6.6), a(7.4)); x.fill()
      x.strokeStyle = x.fillStyle = '#2a0038'; x.textAlign = 'center'; x.textBaseline = 'middle'
      for (let s = 0; s < MAX_S; s += 0.5) { const inteiro = s % 1 === 0; x.lineWidth = inteiro ? 9 : 4; x.beginPath(); x.moveTo(Math.cos(a(s)) * 236, Math.sin(a(s)) * 236); x.lineTo(Math.cos(a(s)) * (inteiro ? 206 : 218), Math.sin(a(s)) * (inteiro ? 206 : 218)); x.stroke(); if (inteiro) { x.font = `700 ${s === 7 ? 74 : 48}px Rubik Variable, sans-serif`; x.fillText(String(s), Math.cos(a(s)) * 165, Math.sin(a(s)) * 165) } }
    })
    const capa = (cor: string) => tela(256, 256, x => { x.fillStyle = cor; x.fillRect(0, 0, 256, 256); x.fillStyle = '#2a0038'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '190px Shrikhand, serif'; x.fillText('?', 128, 136) })
    this.op.cores.forEach((cor, i) => {
      const grupo = new THREE.Group(); grupo.position.set(i ? 1.12 : -1.12, 2.1, -0.5)
      const aro = malha(new THREE.TorusGeometry(1, 0.1, 16, 64), mat(cor, 0.3, 0.2)), fundo = malha(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ map: cara, toneMapped: false, color: '#ffffff' }), false)
      const tampa = new THREE.Mesh(new THREE.CircleGeometry(0.96, 64), new THREE.MeshBasicMaterial({ map: capa(cor), toneMapped: false })); tampa.position.z = 0.09
      const ponteiro = new THREE.Group(); ponteiro.position.z = 0.05; ponteiro.add(malha(new THREE.BoxGeometry(0.07, 0.86, 0.03).translate(0, 0.36, 0), mat('#e4002b', 0.35), false), malha(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 24).rotateX(Math.PI / 2), mat('#2a0038', 0.3), false))
      const pe = malha(new THREE.CylinderGeometry(0.07, 0.1, 1.4, 16), mat('#1a1022', 0.35, 0.5)); pe.position.y = -1.72
      for (const s of [-1, 1]) { const sino = malha(new THREE.SphereGeometry(0.24, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f4e9ff', 0.2, 0.8)); sino.position.set(s * 0.52, 0.98, 0); sino.rotation.z = -s * 0.5; grupo.add(sino) }
      grupo.add(aro, fundo, tampa, ponteiro, pe); this.cena.add(grupo); this.mostrador.push({ grupo, ponteiro, tampa })
    })
  }
  protected mudou(a: EstadoMini) {
    for (const i of [0, 1]) if (a.valores[i] === undefined && this.e.valores[i] !== undefined) this.bate(i, 3)
    if (this.abriu < 0 && this.e.valores.every(v => v !== undefined)) this.abriu = this.tempo
  }
  protected vez(dt: number) {
    const { e, tempo: T } = this, t = this.abriu < 0 ? -1 : T - this.abriu, g = t > 1.5 ? this.melhor() : null
    this.animo = g !== null ? 1 : 0.06
    this.mostrador.forEach((q, i) => {
      const vira = suave(0, 0.35, t)
      // a tampa balança a um passo irregular: não serve para contar
      q.tampa.scale.setScalar(Math.max(0.001, 1 - vira)); q.tampa.visible = vira < 1; q.tampa.rotation.z = 0.14 * Math.sin(T * 1.3 + 2 * Math.sin(T * 0.7) + i * 2)
      q.ponteiro.rotation.z = -limita((e.valores[i] ?? 0) / 1000, 0, MAX_S - 0.05) / MAX_S * Math.PI * 2 * suave(0.35, 1.4, t)
      q.grupo.rotation.z = g === i ? Math.sin(T * 34) * 0.04 : 0
    })
    if (g !== null) { this.festa(dt, g); this.b.forEach((_, i) => this.final(i, g)); return }
    this.b.forEach((b, i) => {
      if (t >= 0) { b.pose({ be: 1.9, bd: 1.9, ce: 1.7, cd: 1.7, gesto: 'nervos' }); b.humor = 'susto'; b.gira = Math.sin(T * 13 + i) * 0.05 }
      else if (e.valores[i] !== undefined) { b.pose({ be: 0.2, bd: 1.05, cd: 0.1, inclina: 0.2, gesto: 'parou' }); b.humor = 'riso' }
      else if (this.jogo >= 0) { b.pose({ be: 1.0, bd: 2.0, ce: 1.5, cd: 2.0, abre: -0.1, gesto: 'pensa' }); b.humor = 'esforco'; b.gira = 0.12 * Math.sin(T * 0.9 + 1.7 * Math.sin(T * 0.53) + i * 2) }
      else b.parado(T + i * 2)
    })
  }
}
