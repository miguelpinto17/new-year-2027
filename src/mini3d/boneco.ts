import * as THREE from 'three'
import { baralho, type Aspeto } from '../engine/aspeto'
import { alturaExtra } from './cabelo'
import { Cabeca, type Humor } from './cabeca'
import { malha, relogio, suave, tela } from './palco'
import { junta, pinta, pintaPor, tecido } from './pecas'

export interface Gente { id: string; nome: string; avatar: string; aspeto?: Aspeto }
export const CORES = ['#ffe600', '#00d9ff', '#ff8a00', '#b6f500', '#ff5fae', '#b98aff', '#ff6f52', '#4be3a4', '#ffbf1f', '#6cb4ff']

/** O emoji de cada um, recortado como um autocolante. */
export function autocolante(emoji: string) {
  return tela(256, 256, x => {
    x.font = '178px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
    const m = x.measureText(emoji), y = 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; x.fillText(emoji, 128 + Math.cos(a) * 9, y + Math.sin(a) * 9) }
    x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256)
    x.globalCompositeOperation = 'source-over'; x.fillText(emoji, 128, y)
  })
}
/** Nome escrito, sempre virado para a câmara. */
export function etiqueta(texto: string, altura: number, cor = '#ffffff', fundo = 'rgba(42,0,56,.88)') {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false, fog: false }))
  let w = 1
  s.material.map = tela(512, 96, x => {
    let f = 58; do x.font = `700 ${f}px "Rubik Variable", sans-serif`; while (x.measureText(texto).width > 460 && (f -= 3))
    w = Math.min(512, x.measureText(texto).width + 44)
    x.fillStyle = fundo; x.beginPath(); x.roundRect(256 - w / 2, 6, w, 84, 30); x.fill()
    x.fillStyle = cor; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(texto, 256, 51)
  })
  s.scale.set((altura * 512) / 96, altura, 1); s.renderOrder = 20
  s.userData.largura = (altura * w) / 96
  return s
}

let aVez = 0
type Parte = 'tronco' | 'braco' | 'ante' | 'coxa' | 'perna'
const LUVA = '#fbf7ff', SOLA = '#ffffff'
const CALCAS = ['#3b1b66', '#2456b8', '#1d1b2e', '#7a2350', '#0f6b66'], SAPATOS = ['#ff2f8d', '#ffffff', '#ffb300', '#17c3ff']
type Padrao = 'liso' | 'riscas' | 'mangas' | 'barra' | 'riscado'
const PADROES: Padrao[] = ['liso', 'riscas', 'mangas', 'barra', 'riscado']
/** A roupa de cada pessoa sai do seu id. A cor da camisola vem de fora, porque há jogos em que diz a equipa. */
const roupa = (id: string) => { const h = Math.floor(baralho(id + 'roupa') / 7); return { padrao: PADROES[h % 5], calca: CALCAS[Math.floor(h / 5) % 5], sapato: SAPATOS[Math.floor(h / 25) % 4] } }
const feitas = new Map<string, Record<Parte, THREE.BufferGeometry>>()
/** As formas são iguais para todos; as cores vêm pintadas, para cada parte do corpo ser uma só peça. */
function geos(cor: string, { padrao, calca: CALCA, sapato }: ReturnType<typeof roupa>) {
  const chave = `${cor}${padrao}${CALCA}${sapato}`, ja = feitas.get(chave)
  if (ja) return ja
  const escura = '#' + new THREE.Color(cor).lerp(new THREE.Color('#5a1478'), 0.35).getHexString()
  const base = new THREE.Color(cor), claro = new THREE.Color(cor).lerp(new THREE.Color('#ffffff'), 0.72), forte = new THREE.Color(escura)
  // o segundo tom é sempre da mesma cor, mais claro ou mais escuro
  const pano = (x: number, y: number): THREE.Color => padrao === 'riscas' ? (Math.floor((y - 0.05) / 0.045) % 2 ? claro : base) : padrao === 'riscado' ? (Math.floor((y - 0.05) / 0.07) % 3 === 1 ? forte : base) : padrao === 'barra' ? (y < 0.17 ? forte : y < 0.19 ? claro : base) : base
  const manga = padrao === 'mangas' ? '#' + claro.getHexString() : padrao === 'barra' ? escura : cor
  const roda = (pts: [number, number][], n = 22, passos = 16) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(passos), n).scale(0.84, 1, 1)
  const f: Record<Parte, THREE.BufferGeometry> = {
    tronco: junta([
      pintaPor(roda([[0.118, 0.055], [0.168, 0.075], [0.172, 0.14], [0.153, 0.27], [0.142, 0.35], [0.105, 0.425], [0.05, 0.452], [0, 0.455]], 22, padrao === 'liso' || padrao === 'mangas' ? 16 : 56), pano),
      pinta(roda([[0, -0.03], [0.1, -0.025], [0.15, 0.01], [0.158, 0.07], [0.12, 0.09]]), CALCA),
      pinta(new THREE.TorusGeometry(0.152, 0.017, 8, 28).rotateX(Math.PI / 2).scale(0.86, 1, 1).translate(0, 0.074, 0), escura),
      pinta(new THREE.TorusGeometry(0.083, 0.021, 8, 22).rotateX(Math.PI / 2).scale(0.86, 1, 1).translate(0, 0.432, 0), LUVA),
    ]),
    braco: junta([pinta(new THREE.SphereGeometry(0.055, 14, 10).translate(0, -0.012, 0), manga), pinta(new THREE.CapsuleGeometry(0.05, 0.09, 5, 12).translate(0, -0.075, 0), manga)]),
    ante: junta([
      pinta(new THREE.CapsuleGeometry(0.046, 0.06, 5, 12).translate(0, -0.045, 0), manga), pinta(new THREE.TorusGeometry(0.043, 0.015, 8, 18).rotateX(Math.PI / 2).translate(0, -0.095, 0), escura),
      pinta(new THREE.SphereGeometry(0.062, 14, 11).scale(1, 1.05, 0.85).translate(0, -0.148, 0), LUVA), pinta(new THREE.CapsuleGeometry(0.02, 0.035, 4, 8).rotateZ(0.7).translate(0.05, -0.125, 0), LUVA),
    ]),
    coxa: pinta(new THREE.CapsuleGeometry(0.069, 0.09, 5, 14).translate(0, -0.065, 0), CALCA),
    perna: junta([
      pinta(new THREE.CapsuleGeometry(0.058, 0.07, 5, 14).translate(0, -0.05, 0), CALCA), pinta(new THREE.TorusGeometry(0.052, 0.014, 8, 18).rotateX(Math.PI / 2).translate(0, -0.095, 0), LUVA),
      pinta(new THREE.SphereGeometry(0.075, 16, 11).scale(1.35, 0.72, 0.92).translate(0.035, -0.135, 0), sapato), pinta(new THREE.CylinderGeometry(0.078, 0.08, 0.032, 20).scale(1.36, 1, 0.92).translate(0.036, -0.164, 0), SOLA),
      pinta(new THREE.SphereGeometry(0.04, 10, 8).scale(1, 0.6, 1.3).translate(0.1, -0.135, 0), SOLA),
    ]),
  }
  for (const g of Object.values(f)) g.userData.fica = true
  feitas.set(chave, f)
  return f
}
/** Dois panos colados à camisola, à frente e atrás, onde se estampa o emoji. */
let panos: THREE.BufferGeometry | null = null
function estampas() {
  if (panos) return panos
  const perfil = new THREE.SplineCurve([[0.172, 0.14], [0.153, 0.27], [0.142, 0.35], [0.105, 0.425]].map(([r, y]) => new THREE.Vector2(r + 0.006, y))).getPoints(12).filter(p => p.y < 0.4)
  const y0 = 0.105, pts = [new THREE.Vector2(0.18, y0), ...perfil], abre = 1.62, topo = pts[pts.length - 1].y
  panos = junta([0, Math.PI].map(lado => {
    const g = new THREE.LatheGeometry(pts, 18, Math.PI / 2 - abre / 2 + lado, abre).scale(0.84, 1, 1).toNonIndexed(), p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - y0) / (topo - y0))
    return g
  }))
  panos.userData.fica = true
  return panos
}

/** Espuma nos ombros e na barra da camisola, sem tapar o emoji. */
let flocos: THREE.BufferGeometry | null = null
function espumaCorpo() {
  if (flocos) return flocos
  const gs: THREE.BufferGeometry[] = [], bola = (x: number, y: number, z: number, r: number) => gs.push(pinta(new THREE.SphereGeometry(r, 9, 6).translate(x, y, z), gs.length % 3 ? '#ffffff' : '#ffdcee'))
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i); bola(Math.cos(a) * r, 0.475 - r * 0.35, s * 0.2 + Math.sin(a) * r, 0.04 + 0.018 * Math.abs(Math.sin(i * 2.2))) }
  for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2; bola(Math.cos(a) * 0.2, 0.06 + 0.025 * Math.sin(i * 3.3), Math.sin(a) * 0.235, 0.042 + 0.02 * Math.abs(Math.sin(i * 1.9))) }
  flocos = junta(gs); flocos.userData.fica = true
  return flocos
}

type Eixo = [{ [k: string]: number }, 'x' | 'y' | 'z']
/** Boneco de brincar, com 1,3 m, virado para +x. A cara é a que cada um escolheu; o emoji vem na camisola. */
export class Boneco {
  grupo = new THREE.Group()
  corpo = new THREE.Group()
  tronco = new THREE.Group()
  bracoE = new THREE.Group()
  bracoD = new THREE.Group()
  pernaE = new THREE.Group()
  pernaD = new THREE.Group()
  private cotovelo = [new THREE.Group(), new THREE.Group()]
  private joelho = [new THREE.Group(), new THREE.Group()]
  cabeca: Cabeca
  nome: THREE.Sprite
  /** quanto o penteado ou o chapéu sobe acima do normal */
  alto = 0
  private flocos: THREE.Mesh | null = null
  /** o que está a fazer; quando muda, passa de um gesto ao outro sem saltos */
  private gesto = ''
  private anterior = ''
  private idade = 9
  private posto = false
  private eixos: Eixo[]
  private saida: number[] = []
  private erro: number[] = []
  constructor(public g: Gente, cor: string, altNome = 0.24) {
    this.danca = aVez++ % 5
    const f = geos(cor, roupa(g.id)), m = tecido()
    ;[this.bracoE, this.bracoD].forEach((b, i) => { b.position.set(0, 0.415, i ? -0.215 : 0.215); this.cotovelo[i].position.y = -0.135; this.cotovelo[i].add(malha(f.ante, m, false)); b.add(malha(f.braco, m), this.cotovelo[i]); this.tronco.add(b) })
    ;[this.pernaE, this.pernaD].forEach((b, i) => { b.position.set(0, 0.325, i ? -0.078 : 0.078); this.joelho[i].position.y = -0.145; this.joelho[i].add(malha(f.perna, m)); b.add(malha(f.coxa, m), this.joelho[i]); this.corpo.add(b) })
    const largo = 1.36, alto = 1.12, peito = malha(f.tronco, m), pano = new THREE.Mesh(estampas(), new THREE.MeshBasicMaterial({ map: autocolante(g.avatar), alphaTest: 0.5, toneMapped: false, fog: false, color: '#f4f0f4' }))
    peito.scale.set(largo, alto, largo); pano.scale.set(largo, alto, largo)
    this.tronco.position.y = 0.3; this.tronco.add(peito, pano)
    this.cabeca = new Cabeca(0.49, { aspeto: g.aspeto }); this.cabeca.malha.position.y = 0.715
    this.tronco.add(this.cabeca.malha); this.corpo.add(this.tronco); this.grupo.add(this.corpo)
    const v = (o: THREE.Euler | THREE.Vector3) => o as unknown as { [k: string]: number }
    this.eixos = [[v(this.corpo.rotation), 'y'], [v(this.corpo.rotation), 'x'], [v(this.corpo.rotation), 'z'], [v(this.corpo.position), 'y'], [v(this.corpo.position), 'z'], [v(this.tronco.rotation), 'y'],
      ...[this.bracoE, this.bracoD].flatMap(b => [[v(b.rotation), 'x'], [v(b.rotation), 'z']] as Eixo[]), ...[...this.cotovelo, ...this.joelho, this.pernaE, this.pernaD].map(b => [v(b.rotation), 'z'] as Eixo)]
    this.nome = etiqueta(g.nome, altNome); this.alto = g.aspeto ? alturaExtra(g.aspeto) * 0.49 : 0; this.nome.position.y = 1.47 + this.alto; this.nome.visible = !!g.nome; this.grupo.add(this.nome)
  }
  vestir(a: Aspeto) { this.cabeca.vestir(a) }
  /** Larga o que é só deste boneco; as formas são partilhadas. */
  fechar() { this.grupo.traverse(x => { for (const m of [(x as THREE.Mesh).material ?? []].flat() as THREE.MeshBasicMaterial[]) { m.map?.dispose(); m.dispose() } }) }
  /** inclinação da cabeça para o ombro */
  set gira(v: number) { this.cabeca.gira = v }
  get gira() { return this.cabeca.gira }
  /** A cara volta a sorrir em cada pose: quem quiser outra di-lo a seguir. */
  set humor(h: Humor) { this.cabeca.humor = h }
  /** de 0 a 1: quanto está coberto de espuma */
  set espuma(q: number) {
    this.cabeca.espuma = q
    if (q && !this.flocos) { this.flocos = new THREE.Mesh(espumaCorpo(), tecido()); this.tronco.add(this.flocos) }
    if (this.flocos) { this.flocos.visible = q > 0.01; this.flocos.scale.set(0.8 + 0.2 * q, 0.9 + 0.1 * q, 0.8 + 0.2 * q) }
  }
  private danca: number
  /** Fecha o fotograma: liga o gesto novo ao antigo, com um pequeno ressalto, e vira a cara para a câmara. */
  encara(cam: THREE.Camera) {
    if (this.posto) {
      this.posto = false; this.idade += relogio.dt
      const alvo = this.eixos.map(([o, k]) => o[k])
      if (this.gesto !== this.anterior && this.saida.length) {
        this.idade = 0; this.erro = alvo.map((x, i) => this.saida[i] - x)
        // o pião dá várias voltas: só interessa o que falta para a volta mais próxima
        this.erro[0] = Math.atan2(Math.sin(this.erro[0]), Math.cos(this.erro[0]))
      }
      this.anterior = this.gesto
      const q = this.idade < 0.6 && this.erro.length ? Math.exp(-this.idade * 11) * Math.cos(this.idade * 9) : 0
      this.eixos.forEach(([o, k], i) => { o[k] = this.saida[i] = alvo[i] + (q ? this.erro[i] * q : 0) })
    }
    this.cabeca.encara(cam)
  }
  /** Ângulos: para a frente é positivo. Cotovelos e joelhos dobram sozinhos conforme o gesto, salvo se vierem ditos. */
  pose(o: { be?: number; bd?: number; abre?: number; pe?: number; pd?: number; inclina?: number; salta?: number; ce?: number; cd?: number; je?: number; jd?: number; /** estica (>0) ou achata (<0) */ estica?: number; gesto?: string }) {
    const be = o.be ?? 0, bd = o.bd ?? 0, pe = o.pe ?? 0, pd = o.pd ?? 0, dobra = (x: number) => 0.28 + 0.22 * Math.min(1, Math.abs(x)), cede = (x: number) => 0.06 + Math.max(0, -x) * 0.9 + Math.max(0, x) * 0.35
    this.bracoE.rotation.set(-(o.abre ?? 0.12), 0, be); this.bracoD.rotation.set(o.abre ?? 0.12, 0, bd)
    this.cotovelo[0].rotation.z = o.ce ?? dobra(be); this.cotovelo[1].rotation.z = o.cd ?? dobra(bd)
    this.pernaE.rotation.z = pe; this.pernaD.rotation.z = pd
    this.joelho[0].rotation.z = -(o.je ?? cede(pe)); this.joelho[1].rotation.z = -(o.jd ?? cede(pd))
    this.corpo.rotation.set(0, 0, -(o.inclina ?? 0)); this.corpo.position.set(0, o.salta ?? 0, 0)
    const e = 1 + (o.estica ?? 0); this.corpo.scale.set(1 / Math.sqrt(e), e, 1 / Math.sqrt(e))
    this.gesto = o.gesto ?? 'pose'; this.posto = true
    this.humor = 'feliz'; this.gira = 0
    this.tronco.rotation.y = 0; this.cabeca.vira = 0
  }
  parado(t: number) { const n = this.g.nome.length, r = Math.sin(t * 2.2 + n); this.pose({ be: r * 0.08, bd: -r * 0.08, gesto: 'parado' }); this.tronco.scale.y = 1 + r * 0.014; this.tronco.rotation.y = Math.sin(t * 0.9 + n) * 0.12; this.cabeca.vira = Math.sin(t * 0.8 + n) * 0.35; this.gira = Math.sin(t * 1.1 + n) * 0.05 }
  corre(fase: number, k: number) {
    const s = Math.sin(fase), c = Math.cos(fase)
    this.pose({ be: -s * 1.05 * k, bd: s * 1.05 * k, ce: 0.4 + 1.1 * k, cd: 0.4 + 1.1 * k, pe: (s * 0.95 + 0.15) * k, pd: (-s * 0.95 + 0.15) * k, je: 0.1 + Math.max(0, -c) * 1.5 * k, jd: 0.1 + Math.max(0, c) * 1.5 * k, inclina: 0.2 * k, salta: Math.abs(c) * 0.09 * k, estica: (Math.abs(c) - 0.45) * 0.09 * k, gesto: 'corre' })
    this.corpo.rotation.x = c * 0.07 * k
    this.tronco.rotation.y = s * 0.18 * k; this.cabeca.vira = 0.3 * k; this.gira = s * 0.05 * k
  }
  /** Vizinhos têm sempre danças de vitória diferentes. */
  festeja(t: number) {
    const n = this.g.nome.length, c = t * 5 + n, k = Math.abs(Math.sin(c)), s = Math.sin(c), lado = Math.sign(s)
    switch (this.danca) {
      case 0: // aos saltos
        this.pose({ be: 2.7, bd: 2.7, abre: -0.35 - 0.2 * k, ce: 0.2 + 0.4 * (1 - k), cd: 0.2 + 0.4 * (1 - k), pe: 0.25 * k, pd: -0.25 * k, je: 0.1 + k * 0.7, jd: 0.1 + k * 0.7, salta: k * 0.32, estica: (k - 0.35) * 0.16, gesto: 'salta' }); break
      case 1: // discoteca: um dedo no ar de cada vez
        this.pose({ be: lado > 0 ? 2.6 : 0.5, bd: lado > 0 ? 0.5 : 2.6, abre: 0.45, ce: lado > 0 ? 0.05 : 1.6, cd: lado > 0 ? 1.6 : 0.05, je: 0.2 + 0.3 * k, jd: 0.2 + 0.3 * k, salta: k * 0.05, gesto: `disco${lado}` })
        this.corpo.rotation.x = lado * 0.16 * k; break
      case 2: { // robô, aos soluços
        const p = Math.floor(t * 2.6 + n) % 4
        this.pose({ be: [1.5, 1.5, 0, 2.6][p], bd: [0, 1.5, 1.5, 2.6][p], ce: [1.5, 0, 1.5, 0.3][p], cd: [1.5, 1.5, 0, 0.3][p], abre: 0.1, gesto: `robo${p}` })
        this.tronco.rotation.y = [0.45, 0, -0.45, 0][p]; break
      }
      case 3: // ancas para um lado, braços para o outro
        this.pose({ abre: 0, ce: 0.05, cd: 0.05, je: 0.25 + k * 0.2, jd: 0.25 + k * 0.2, gesto: 'ancas' })
        this.bracoE.rotation.x = -0.35 - s * 0.95; this.bracoD.rotation.x = 0.35 - s * 0.95; this.corpo.rotation.x = s * 0.18; this.corpo.position.z = s * 0.07; break
      default: // pião
        this.pose({ be: 2.9, bd: 2.9, abre: 0.5, ce: 0.1, cd: 0.1, pe: 0.5 * k, pd: 0, je: 1 * k, salta: 0.04 + 0.05 * k, gesto: 'piao' })
        this.corpo.rotation.y = suave(0, 1.5, (t + n) % 2.6) * Math.PI * 4
    }
    this.humor = 'riso'; this.gira = s * 0.15; this.cabeca.vira = Math.sin(t * 2.5 + n) * 0.4
  }
}
