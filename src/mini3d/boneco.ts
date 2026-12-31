import * as THREE from 'three'
import { baralho, type Aspeto } from '../engine/aspeto'
import { alturaExtra } from './cabelo'
import { Cabeca, type Humor } from './cabeca'
import { malha, mistura, relogio, suave, tela } from './palco'
import { junta, pinta, pintaPor, sombreia, tecido } from './pecas'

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
    // um nome comprido encurta-se para “Maria V.”, em vez de encolher até não se ler
    x.font = '600 58px "Rubik Variable", sans-serif'
    const ps = texto.trim().split(/\s+/)
    if (ps.length > 1 && x.measureText(texto).width > 460) texto = `${ps[0]} ${ps[ps.length - 1][0]}.`
    let f = 58; do x.font = `600 ${f}px "Rubik Variable", sans-serif`; while (x.measureText(texto).width > 460 && (f -= 3))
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
/** Roda um perfil. Onde a cor muda há duas linhas de pontos juntas, para a risca sair direita. */
function torno(k: [number, number][], n: number, riscas: number[] = [], passos = k.length * 2 + 1) {
  const ps = new THREE.SplineCurve(k.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(passos)
  ps.forEach(p => { p.x = Math.max(0, p.x) })
  for (const y0 of riscas) for (const y of [y0 - 0.0008, y0 + 0.0008]) {
    const i = ps.findIndex(p => p.y > y); if (i < 1) continue
    const a = ps[i - 1], b = ps[i]; ps.splice(i, 0, new THREE.Vector2(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1), y))
  }
  return new THREE.LatheGeometry(ps, n)
}
/** Contorno da camisola; a estampa segue o mesmo, para nunca se afastar nem se enterrar. */
const PEITO: [number, number][] = [[0.12, 0.092], [0.152, 0.097], [0.16, 0.12], [0.158, 0.165], [0.145, 0.25], [0.137, 0.315], [0.122, 0.365], [0.092, 0.41], [0.05, 0.436], [0, 0.444]]
/** Alarga para os lados à altura dos ombros, para os braços saírem do corpo e não de cima dele. */
function ombros(g: THREE.BufferGeometry) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 + 0.36 * suave(0.2, 0.38, p.getY(i)))); return g }
/** Sapatilha: gáspea na cor de cada um, biqueira e sola brancas e dois atacadores. */
function sapatilha(cor: string) {
  const g = new THREE.SphereGeometry(1, 16, 12).rotateZ(-Math.PI / 2), p = g.attributes.position, a = new THREE.Color(cor), b = new THREE.Color(cor === SOLA ? '#a99bd6' : SOLA), cima = (x: number) => 0.082 - 0.036 * suave(-0.15, 0.75, x)
  pintaPor(g, x => (x > 0.62 ? b : a))
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, 0.036 + x * 0.101, -0.152 + (y < 0 ? y * 0.02 : y * cima(x)), p.getZ(i) * 0.069 * (1 + 0.08 * x)) }
  g.computeVertexNormals(); sombreia(g, (_x, y) => 0.22 * (1 - suave(-0.15, -0.135, y)))
  return [g, pinta(new THREE.CylinderGeometry(0.077, 0.079, 0.032, 22).scale(1.38, 1, 0.94).translate(0.037, -0.164, 0), SOLA),
    ...[0.3, 0.05].map(x => pinta(new THREE.CapsuleGeometry(0.0065, 0.046, 2, 6).rotateX(Math.PI / 2).translate(0.036 + x * 0.101, -0.149 + cima(x) * Math.sqrt(1 - x * x), 0), cor === SOLA ? '#9d8fc4' : SOLA))]
}
const feitas = new Map<string, Record<Parte, THREE.BufferGeometry>>()
/** As formas são iguais para todos; as cores vêm pintadas, para cada parte do corpo ser uma só peça. */
function geos(cor: string, { padrao, calca: CALCA, sapato }: ReturnType<typeof roupa>) {
  const chave = `${cor}${padrao}${CALCA}${sapato}`, ja = feitas.get(chave)
  if (ja) return ja
  const escura = '#' + new THREE.Color(cor).lerp(new THREE.Color('#5a1478'), 0.35).getHexString()
  const base = new THREE.Color(cor), claro = new THREE.Color(cor).lerp(new THREE.Color('#ffffff'), 0.72), forte = new THREE.Color(escura)
  // o segundo tom é sempre da mesma cor, mais claro ou mais escuro
  const pano = (x: number, y: number): THREE.Color => padrao === 'riscas' ? (Math.floor((y - 0.05) / 0.045) % 2 ? claro : base) : padrao === 'riscado' ? (Math.floor((y - 0.05) / 0.07) % 3 === 1 ? forte : base) : padrao === 'barra' ? (y < 0.2 ? forte : y < 0.22 ? claro : base) : base
  const manga = padrao === 'mangas' ? '#' + claro.getHexString() : padrao === 'barra' ? escura : cor
  // punhos, gola e barra em canelado: uma risca escura em cada duas
  const canelado = (r: number, y: number, alto: number, cor: string, n = 40) => { const g = new THREE.LatheGeometry([[r - 0.02, y - 0.002], [r, y], [r + 0.004, y + alto / 2], [r, y + alto], [r - 0.02, y + alto + 0.002]].map(([a, b]) => new THREE.Vector2(a, b)), n); let i = 0; return sombreia(pinta(g, cor), () => (Math.floor(i++ / 5) % 2 ? 0.22 : 0)) }
  const prega = (y: number, onde: number, larg: number, forca: number) => forca * Math.exp(-(((y - onde) / larg) ** 2))
  const mangaCor = new THREE.Color(manga), listas = padrao === 'riscas' ? [-0.1, -0.065, -0.03, 0.005] : [], linhas = padrao === 'riscas' ? Array.from({ length: 9 }, (_, i) => 0.05 + i * 0.045) : padrao === 'riscado' ? [0.12, 0.19, 0.33, 0.4] : padrao === 'barra' ? [0.2, 0.22] : []
  const f: Record<Parte, THREE.BufferGeometry> = {
    tronco: junta([
      // debaixo dos braços e junto à barra a camisola fica mais escura
      sombreia(pintaPor(ombros(torno(PEITO, 26, linhas).scale(0.84, 1, 1)), pano), (x, y, z) => 0.24 * suave(0.75, 1, Math.abs(z) / Math.hypot(x, z)) * suave(0.13, 0.19, y) * (1 - suave(0.28, 0.35, y)) + prega(y, 0.13, 0.012, 0.16) + prega(y, 0.46, 0.03, 0.3)),
      canelado(0.158, 0.088, 0.032, escura, 48).scale(0.84, 1, 1), canelado(0.092, 0.402, 0.034, escura, 36).scale(0.86, 1, 1),
      sombreia(pinta(torno([[0, 0.012], [0.05, 0.013], [0.088, 0.024], [0.109, 0.055], [0.115, 0.09], [0.112, 0.125]], 22).scale(0.84, 1, 1), CALCA), (_x, y) => 0.3 * suave(0.065, 0.1, y)),
    ]),
    // braço e antebraço acabam em meias bolas iguais, no mesmo centro: o cotovelo dobra sem degrau
    braco: sombreia(pintaPor(torno([[0, -0.179], [0.032, -0.166], [0.044, -0.135], [0.046, -0.08], [0.053, -0.02], [0.052, 0.018], [0.036, 0.046], [0, 0.057]], 15, listas), (_x, y) => (listas.length && Math.floor((y + 0.1) / 0.035) % 2 === 0 ? claro : mangaCor)), (_x, y) => prega(y, -0.128, 0.008, 0.14) + prega(y, -0.108, 0.006, 0.07)),
    ante: junta([
      sombreia(pinta(torno([[0.034, -0.1], [0.047, -0.09], [0.049, -0.068], [0.045, -0.03], [0.044, 0], [0.032, 0.031], [0, 0.044]], 15), manga), (_x, y) => prega(y, -0.012, 0.008, 0.12) + prega(y, -0.09, 0.008, 0.2)), canelado(0.043, -0.112, 0.022, escura, 24),
      // luva numa peça só, redonda, com os dedos marcados por dois vincos, e o polegar
      sombreia(pinta(torno([[0, -0.232], [0.027, -0.228], [0.046, -0.209], [0.055, -0.178], [0.052, -0.148], [0.041, -0.122], [0.036, -0.108]], 26).scale(1.12, 1, 0.8), LUVA), (x, y) => prega(y, -0.115, 0.008, 0.25) + (prega(x, 0.02, 0.005, 0.3) + prega(x, -0.02, 0.005, 0.3)) * suave(-0.172, -0.195, y)),
      pinta(new THREE.CapsuleGeometry(0.0195, 0.036, 4, 9).rotateZ(0.75).translate(0.062, -0.148, 0), LUVA),
    ]),
    coxa: sombreia(pinta(torno([[0, -0.205], [0.043, -0.187], [0.061, -0.145], [0.064, -0.09], [0.073, -0.02], [0.064, 0.035], [0, 0.07]], 16), CALCA), (_x, y) => 0.2 * suave(-0.02, 0.04, y) + prega(y, -0.138, 0.009, 0.08)),
    perna: junta([
      sombreia(pinta(torno([[0.05, -0.1], [0.066, -0.094], [0.067, -0.07], [0.062, -0.03], [0.061, 0], [0.043, 0.042], [0, 0.06]], 16), CALCA), (_x, y) => prega(y, -0.012, 0.009, 0.07) + prega(y, -0.066, 0.007, 0.22)),
      pinta(new THREE.TorusGeometry(0.06, 0.012, 7, 20).scale(1, 1, 1.35).rotateX(Math.PI / 2).translate(0, -0.085, 0), '#' + new THREE.Color(CALCA).lerp(new THREE.Color('#ffffff'), 0.22).getHexString()),
      canelado(0.05, -0.128, 0.03, LUVA, 24), ...sapatilha(sapato),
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
  const y0 = 0.132, perfil = new THREE.SplineCurve(PEITO.map(([r, y]) => new THREE.Vector2(r + 0.006, y))).getPoints(40).filter(p => p.y > y0 + 0.004 && p.y < 0.4)
  const pts = [new THREE.Vector2(0.167, y0), ...perfil], abre = 1.62, topo = pts[pts.length - 1].y
  panos = junta([0, Math.PI].map(lado => {
    const g = ombros(new THREE.LatheGeometry(pts, 14, Math.PI / 2 - abre / 2 + lado, abre).scale(0.84, 1, 1)), p = g.attributes.position, uv = g.attributes.uv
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
  for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2; bola(Math.cos(a) * 0.19, 0.11 + 0.025 * Math.sin(i * 3.3), Math.sin(a) * 0.235, 0.042 + 0.02 * Math.abs(Math.sin(i * 1.9))) }
  flocos = junta(gs); flocos.userData.fica = true
  return flocos
}

/** O cabelo comprido e os caracóis precisam de mais espaço. */
const folgaDe = (a?: Aspeto) => (a?.corte === 3 ? 0.72 : a?.corte === 2 ? 0.45 : 0.3)
/** Põe um copo de pé na mão direita, encostado à palma e à frente dos dedos. */
export function segura(b: Boneco, copo: THREE.Object3D) { copo.rotation.z = -2.1; copo.position.set(-0.062, -0.13, 0.082); b.bracoD.children[1].add(copo) }
/** Leva o copo à boca, sem a mão entrar pela cara; q vai de 0 (em baixo) a 1. */
export function bebeAte(b: Boneco, q: number) { b.pose({ bd: 0.7 + q * 0.9, cd: 1.35 - q * 0.6, be: 0.1, inclina: -0.2 * q, gesto: 'bebe' }); b.bracoD.rotation.y = -0.42 * q }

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
  /** quanto os braços no ar se afastam da cabeça, para não atravessarem o cabelo */
  private folga = 0.3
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
    ;[this.bracoE, this.bracoD].forEach((b, i) => { b.position.set(0, 0.392, i ? -0.2 : 0.2); this.cotovelo[i].position.y = -0.135; this.cotovelo[i].add(malha(f.ante, m, false)); b.add(malha(f.braco, m), this.cotovelo[i]); this.tronco.add(b) })
    ;[this.pernaE, this.pernaD].forEach((b, i) => {
      const coxa = malha(f.coxa, m), perna = malha(f.perna, m)
      // com a luz quase a pique, a sombra de si próprias enchia as calças de riscos; a do tronco já vem pintada
      coxa.receiveShadow = perna.receiveShadow = false
      b.position.set(0, 0.325, i ? -0.078 : 0.078); this.joelho[i].position.y = -0.145; this.joelho[i].add(perna); b.add(coxa, this.joelho[i]); this.corpo.add(b)
    })
    const largo = 1.36, alto = 1.12, peito = malha(f.tronco, m), pano = new THREE.Mesh(estampas(), new THREE.MeshBasicMaterial({ map: autocolante(g.avatar), alphaTest: 0.5, toneMapped: false, fog: false, color: '#f4f0f4' }))
    peito.scale.set(largo, alto, largo); pano.scale.set(largo, alto, largo)
    this.tronco.position.y = 0.3; this.tronco.add(peito, pano)
    this.cabeca = new Cabeca(0.49, { aspeto: g.aspeto }); this.cabeca.malha.position.y = 0.715
    this.folga = folgaDe(g.aspeto); this.tronco.add(this.cabeca.malha); this.corpo.add(this.tronco); this.grupo.add(this.corpo)
    const v = (o: THREE.Euler | THREE.Vector3) => o as unknown as { [k: string]: number }
    this.eixos = [[v(this.corpo.rotation), 'y'], [v(this.corpo.rotation), 'x'], [v(this.corpo.rotation), 'z'], [v(this.corpo.position), 'y'], [v(this.corpo.position), 'z'], [v(this.tronco.rotation), 'y'],
      ...[this.bracoE, this.bracoD].flatMap(b => [[v(b.rotation), 'x'], [v(b.rotation), 'z']] as Eixo[]), ...[...this.cotovelo, ...this.joelho, this.pernaE, this.pernaD].map(b => [v(b.rotation), 'z'] as Eixo)]
    this.nome = etiqueta(g.nome, altNome); this.alto = g.aspeto ? alturaExtra(g.aspeto) * 0.49 : 0; this.nome.position.y = 1.47 + this.alto; this.nome.visible = !!g.nome; this.grupo.add(this.nome)
  }
  vestir(a: Aspeto) { this.cabeca.vestir(a); this.folga = folgaDe(a) }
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
    // com o braço em baixo, “abre” afasta-o do corpo; no ar é ao contrário, e aí só conta o que falta para passar ao lado do cabelo
    const abre = o.abre ?? 0.12, lado = (b: number) => (abre > 0.28 ? abre : mistura(abre, Math.min(abre, -this.folga), suave(2, 2.45, b)))
    this.bracoE.rotation.set(-lado(be), 0, be); this.bracoD.rotation.set(lado(bd), 0, bd)
    this.cotovelo[0].rotation.z = o.ce ?? dobra(be); this.cotovelo[1].rotation.z = o.cd ?? dobra(bd)
    this.pernaE.rotation.z = pe; this.pernaD.rotation.z = pd
    this.joelho[0].rotation.z = -(o.je ?? cede(pe)); this.joelho[1].rotation.z = -(o.jd ?? cede(pd))
    this.corpo.rotation.set(0, 0, -(o.inclina ?? 0)); this.corpo.position.set(0, o.salta ?? 0, 0)
    const e = 1 + (o.estica ?? 0); this.corpo.scale.set(1 / Math.sqrt(e), e, 1 / Math.sqrt(e))
    this.gesto = o.gesto ?? 'pose'; this.posto = true
    this.humor = 'feliz'; this.gira = 0
    this.tronco.rotation.y = 0; this.cabeca.vira = 0
  }
  parado(t: number) { const n = this.g.nome.length, r = Math.sin(t * 2.2 + n); this.pose({ be: r * 0.08, bd: -r * 0.08, abre: 0.2, gesto: 'parado' }); this.tronco.scale.y = 1 + r * 0.014; this.tronco.rotation.y = Math.sin(t * 0.9 + n) * 0.12; this.cabeca.vira = Math.sin(t * 0.8 + n) * 0.35; this.gira = Math.sin(t * 1.1 + n) * 0.05 }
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
        if (lado > 0) this.bracoE.rotation.x = this.folga; else this.bracoD.rotation.x = -this.folga
        this.corpo.rotation.x = lado * 0.16 * k; break
      case 2: { // robô, aos soluços
        const p = Math.floor(Math.max(0, t * 2.6 + n)) % 4
        this.pose({ be: [1.5, 1.5, 0, 2.6][p], bd: [0, 1.5, 1.5, 2.6][p], ce: [1.5, 0, 1.5, 0.3][p], cd: [1.5, 1.5, 0, 0.3][p], abre: 0.1, gesto: `robo${p}` })
        this.tronco.rotation.y = [0.45, 0, -0.45, 0][p]; break
      }
      case 3: // ancas para um lado, braços para o outro
        this.pose({ abre: 0, ce: 0.05, cd: 0.05, je: 0.25 + k * 0.2, jd: 0.25 + k * 0.2, gesto: 'ancas' })
        this.bracoE.rotation.x = -0.35 - s * 0.95; this.bracoD.rotation.x = 0.35 - s * 0.95; this.corpo.rotation.x = s * 0.18; this.corpo.position.z = s * 0.07; break
      default: // pião
        this.pose({ be: 2.9, bd: 2.9, abre: -0.4, ce: 0.1, cd: 0.1, pe: 0.5 * k, pd: 0, je: 1 * k, salta: 0.04 + 0.05 * k, gesto: 'piao' })
        this.corpo.rotation.y = suave(0, 1.5, (t + n) % 2.6) * Math.PI * 4
    }
    this.humor = 'riso'; this.gira = s * 0.15; this.cabeca.vira = Math.sin(t * 2.5 + n) * 0.4
  }
}
