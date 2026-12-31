import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Boneco, CORES, type Gente } from './boneco'
import { clarao, confetes, degrade, Feixes, Led, Plateia, trelica } from './cenario'
import { malha, mat, mistura, Palco, type OpcoesPalco, type Pedacos, suave, tela } from './palco'

export interface EstadoFesta { modo: 'podio' | 'entrada'; gente: Gente[]; /** ids em primeiro, segundo e terceiro lugar */ lugares: string[][]; /** quem perdeu, ao lado do pódio */ triste: string | null; /** parte de baixo do ecrã ocupada por texto */ tapa?: number }
interface Lugar { b: Boneco; x: number; y: number; z: number; papel: 'ganha' | 'podio' | 'roda' | 'triste'; atraso: number; de: number }

/** altura do estrado de quem dança na fila de trás */
const PRAT = 0.85
const ALTURAS = [1.15, 0.72, 0.42], LARGO = 1.05

/** O palco da festa: as entradas, quem ganha um duelo e o pódio do fim da noite. */
export class Festa extends Palco<EstadoFesta> {
  private gente: Lugar[] = []
  private papel!: Pedacos
  private feixes!: Feixes
  private povo: Plateia | null = null
  private led!: Led
  private meio = 0
  private largo = 5
  private alto = 3
  /** a parte de baixo do ecrã tapada pelos botões e pelo texto */
  private base = 0
  constructor(o: OpcoesPalco, e: EstadoFesta) { super(o, e) }

  protected montar() {
    const { modo, gente, lugares, triste } = this.e, entrada = modo === 'entrada', resto = gente.filter(g => !lugares.flat().includes(g.id) && g.id !== triste)
    this.ambiente(0.6, '#2a0838'); this.cena.background = degrade(['#1c0430', '#54107a', '#c0127f']); this.cena.fog = new THREE.Fog('#54107a', 14, 34)
    const brilho = tela(512, 512, x => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#6b1c8d' : '#4a0f66'; x.fillRect(i * 64, j * 64, 64, 64); x.strokeStyle = 'rgba(255,95,174,.35)'; x.lineWidth = 2; x.strokeRect(i * 64, j * 64, 64, 64) } })
    brilho.wrapS = brilho.wrapT = THREE.RepeatWrapping; brilho.repeat.set(5, 4)
    const chao = malha(new THREE.PlaneGeometry(40, 26).rotateX(-Math.PI / 2), mat('#ffffff', 0.32, 0.1, { map: brilho }), false); this.cena.add(chao)
    const por = (g: Gente, i: number, x: number, y: number, z: number, papel: Lugar['papel'], atraso: number, escala = 1.15) => {
      const b = new Boneco(g, CORES[i % CORES.length], papel === 'ganha' ? 0.3 : 0.24); b.grupo.scale.setScalar(escala); b.grupo.rotation.y = -Math.PI / 2
      this.cena.add(b.grupo); this.gente.push({ b, x, y, z, papel, atraso, de: x - 5 })
    }
    if (entrada) {
      gente.forEach((g, i) => por(g, i, (i - (gente.length - 1) / 2) * 1.15, 0, 0, 'ganha', 0.25 + i * 0.35, 1.25))
      this.largo = Math.max(3.3, gente.length * 1.15 + 1); this.alto = 3.1
    } else {
      // primeiro ao meio, segundo à esquerda e terceiro à direita, cada degrau com espaço para os empatados
      const larg = [0, 1, 2].map(l => (lugares[l]?.length ? Math.min(lugares[l].length, 4) * 0.95 + LARGO - 0.95 : 0)), meio = [0, -(larg[0] + larg[1]) / 2 - 0.03, (larg[0] + larg[2]) / 2 + 0.03]
      let n = 0
      lugares.forEach((ids, l) => {
        if (!ids.length) return
        const h = triste ? 0.6 : ALTURAS[l], c = malha(new RoundedBoxGeometry(larg[l], h, 1.25, 5, 0.07).translate(0, h / 2, 0), new THREE.MeshPhysicalMaterial({ color: ['#ffe600', '#d9cfe6', '#ff9a4a'][l], roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15 }))
        c.position.x = meio[l]; c.add(malha(new RoundedBoxGeometry(larg[l] + 0.07, 0.08, 1.32, 4, 0.035).translate(0, h - 0.07, 0), mat('#e8b64c', 0.25, 0.95)))
        const t = tela(256, 256, x => { x.fillStyle = '#2a0038'; x.font = '200px Shrikhand, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(l + 1), 128, 142) })
        const num = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(0.62, h * 0.85), Math.min(0.62, h * 0.85)), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); num.position.set(0, (h - 0.12) / 2, 0.635); c.add(num)
        this.cena.add(c)
        const ps = ids.flatMap(id => gente.find(g => g.id === id) ?? []), passo = ps.length > 1 ? Math.min(0.95, (larg[l] - LARGO) / (ps.length - 1)) : 0
        ps.forEach((g, i) => por(g, n++, meio[l] + (i - (ps.length - 1) / 2) * passo, h, 0, l ? 'podio' : 'ganha', (2 - l) * 0.35))
      })
      const borda = (larg[0] / 2) + Math.max(larg[1], larg[2])
      const perdeu = gente.find(g => g.id === triste); if (perdeu) por(perdeu, 1, larg[0] / 2 + 0.95, 0, 0.35, 'triste', 0)
      // o resto do grupo dança dos dois lados, em filas, virado para a sala
      resto.forEach((g, i) => { const lado = i % 2 ? 1 : -1, k = Math.floor(i / 2), fila = k % 2; por(g, n++, lado * (borda + 0.75 + Math.floor(k / 2) * 1.08 + fila * 0.54), fila * PRAT, 0.75 - fila * 1.5, 'roda', 0.1 * i, 1.08) })
      const metade = resto.length ? borda + 0.75 + Math.floor((Math.ceil(resto.length / 2) - 1) / 2) * 1.08 + 1.35 : Math.max(borda + 0.8, perdeu ? larg[0] / 2 + 1.7 : 0)
      if (resto.length > 2) for (const lado of [-1, 1]) {
        const l = metade - borda - 0.6, c = malha(new RoundedBoxGeometry(l, PRAT, 1.1, 4, 0.05), mat('#7a1fa6', 0.35)); c.position.set(lado * (borda + 0.7 + l / 2), PRAT / 2, -0.75); this.cena.add(c)
        const fio = new THREE.Mesh(new THREE.BoxGeometry(l - 0.1, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: '#ff5fae' })); fio.position.set(c.position.x, PRAT - 0.08, -0.19); this.cena.add(fio)
      }
      this.meio = perdeu ? 0.45 : 0; this.largo = Math.max(perdeu ? 5.4 : 6.4, metade * 2); this.alto = perdeu ? 6.3 : 6.4; this.base = this.e.tapa ?? (perdeu ? 0.36 : 0.16); if (this.e.tapa) this.alto = 7.4
    }
    const fundo = -4.6
    this.led = new Led(entrada ? this.largo * 1.42 : 11, entrada ? 2 : 3.1, ''); this.led.grupo.position.set(this.meio, entrada ? 2.75 : 3.6, fundo - 1); this.cena.add(this.led.grupo)
    const tr = trelica(19); tr.position.set(0, 5.7, fundo); this.cena.add(tr)
    this.feixes = new Feixes([-7, -3.5, 0, 3.5, 7].map(x => [x, 5.5, fundo]), 8, 1.5, undefined, 0.2); this.cena.add(this.feixes.grupo)
    if (!entrada) { this.povo = new Plateia(54, (i, a, b) => { const l = i % 2; return [((Math.floor(i / 2) + 0.5) / 27 - 0.5) * 21 + (a - 0.5) * 0.4, l * 0.2, fundo + 1.6 - l * 0.8 - b * 0.3] }, 0.22); this.cena.add(this.povo.malha) }
    const luz = clarao('#ffd9a8', 5, 0.35); luz.position.set(this.meio, 2.2, -1.2); this.cena.add(luz)
    this.foco('#fff0dc', entrada ? 230 : 420, [3, 9, 8], [this.meio, 0.8, 0], entrada ? 0.4 : 0.7); this.foco('#ff5fae', 170, [-7, 6, 4], [0, 1, 0], 0.7, false); this.foco('#36c9ff', 120, [7, 5, 3], [0, 1, 0], 0.7, false)
    this.cena.add(new THREE.HemisphereLight('#ffe3f1', '#5a1478', 0.8))
    this.papel = confetes(entrada ? 90 : 170, 0); this.cena.add(this.papel.malha)
  }

  protected passo(dt: number) {
    const { tempo: T, e } = this, entrada = e.modo === 'entrada'
    for (const p of this.gente) {
      const { b } = p, t = T - p.atraso
      let x = p.x, y = p.y
      b.gira = 0
      if (entrada) {
        // entra a correr, trava, salta e festeja
        const u = Math.min(1, Math.max(0, t / 1.05))
        b.grupo.visible = t > 0; x = mistura(p.de, p.x, 1 - (1 - u) ** 1.6)
        if (u < 1) { b.grupo.rotation.y = 0; b.corre(t * 15, 1 - 0.4 * suave(0.8, 1, u)) }
        else {
          b.grupo.rotation.y = -Math.PI / 2 * suave(1.05, 1.3, t)
          if (t < 1.75) { const q = suave(1.05, 1.75, t); y += Math.sin(q * Math.PI) * 0.75; b.pose({ be: 2.8, bd: 2.8, abre: -0.35, je: 0.9, jd: 0.9, pe: 0.5, pd: 0.5, estica: 0.1 * Math.sin(q * Math.PI), gesto: 'pulo' }); b.humor = 'riso'; if (q > 0.35 && q < 0.6) for (let k = 0; k < 2; k++) this.papel.solta(x + (Math.random() - 0.5) * 1.4, 2.6, 0.3, [0, 0.6, 0], 0.7, 0.11, 2.6) }
          else b.festeja(T + p.atraso)
        }
      } else if (p.papel === 'triste') {
        // mãos na cabeça, a abanar que não, e depois uma palma contrariada
        if (T % 6 < 4) { b.pose({ be: 2.7, bd: 2.7, abre: 0.3, inclina: 0.18 + Math.sin(T * 2) * 0.05, gesto: 'lamenta' }); b.gira = Math.sin(T * 6) * 0.1; b.humor = 'susto' }
        else { const k = Math.abs(Math.sin(T * 6)); b.pose({ be: 1.4, bd: 1.4, abre: 0.05 + k * 0.4, ce: 0.7, cd: 0.7, gesto: 'palmas' }) }
      } else if (T < 0.55 + p.atraso) {
        // cada um salta para o seu degrau, do terceiro ao primeiro
        const u = suave(0, 1, t / 0.55); y = mistura(-0.2, p.y, u) + Math.sin(u * Math.PI) * 0.9
        b.pose({ be: 2.5, bd: 2.5, abre: -0.3, je: 0.8, jd: 0.8, gesto: 'pulo' })
      } else b.festeja(T + p.atraso)
      b.grupo.position.set(x, y, p.z)
    }
    if (!entrada && Math.random() < 0.55) this.papel.solta(this.meio + (Math.random() - 0.5) * this.largo * 0.8, Math.min(6.5, this.alto + 0.6), 0.4 + (Math.random() - 0.5) * 2, [0, 0, 0], 0.6, 0.12, 4)
    this.papel.passo(dt); this.povo?.passo(T, 0.8); this.led.passo(T, 0.8); this.feixes.passo(T)
    this.enquadrar(this.largo, this.alto, 11)
    const alvo = entrada ? this.alto * 0.24 : 2 * 11 * Math.tan((this.cam.fov * Math.PI) / 360) * (0.5 - this.base)
    this.cam.position.set(this.meio + Math.sin(T * 0.35) * 0.9, entrada ? this.alto * 0.52 + 0.5 : alvo + 0.9, 11); this.cam.lookAt(this.meio, alvo, 0); this.cam.updateMatrixWorld()
    for (const p of this.gente) p.b.encara(this.cam)
  }
}
