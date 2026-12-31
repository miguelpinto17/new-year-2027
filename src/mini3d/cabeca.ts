import * as THREE from 'three'
import { relogio } from './palco'
import { type Aspeto, CABELOS, TONS } from '../engine/aspeto'
import { adornos } from './cabelo'
import { CORADO, FURIA, junta, molda, NARIZ, PELE_, pinta, SOBR, tecido, type Tintas } from './pecas'

export const tomDe = (a?: Aspeto) => TONS[a?.pele ?? 1]
const SIMPLES: Aspeto = { pele: 1, corte: 0, cor: 2, barba: 0, oculos: 0, topo: 0 }
export type Humor = 'feliz' | 'pisca' | 'riso' | 'susto' | 'triste' | 'esforco' | 'serio'
const feitas = new Map<string, THREE.BufferGeometry>()
/** Cabeça com 1 de diâmetro, virada para +x: olhos, sobrancelhas, bochechas e sorriso. O cabelo vem à parte. */
function forma(humor: Humor, olhos = 0, boca_ = 0) {
  // só a cara do dia a dia muda com os olhos e a boca de cada um; as caretas são iguais para todos
  const calma = humor === 'feliz' || humor === 'pisca'
  if (!calma && humor !== 'serio' && humor !== 'triste') olhos = 0
  if (humor === 'pisca' || (!calma && olhos === 5)) olhos = 0
  if (!calma) boca_ = 0
  const chave = `${humor}${olhos}${boca_}`, ja = feitas.get(chave)
  if (ja) return ja
  // ponto da cara: y e z medidos no ecrã, x em cima da pele
  const na = (y: number, z: number, fora = 0) => new THREE.Vector3(Math.sqrt(Math.max(0, 0.25 - y * y - z * z)) + fora, y, z)
  const risco = (ps: [number, number][], r: number, cor: string | number, fora = 0) => pinta(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps.map(([y, z]) => na(y, z, fora))), 12, r, 6), cor)
  const conta = (y: number, z: number, r: [number, number, number], cor: string | number, fora = 0) => {
    const p = na(y, z, fora)
    return pinta(new THREE.SphereGeometry(1, 14, 10).scale(...r).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), na(y, z).normalize())).translate(p.x, p.y, p.z), cor)
  }
  const gs = [pinta(new THREE.SphereGeometry(0.5, 30, 20), PELE_), conta(-0.052, 0, [0.046, 0.036, 0.046], NARIZ, 0.01)]
  const olho = '#2b1220', boca = '#7a1f33', zangado = humor === 'serio' || humor === 'esforco'
  for (const s of [-1, 1]) {
    const z = s * 0.165
    if (humor === 'riso') gs.push(risco([[-0.005, z - 0.06], [0.055, z], [-0.005, z + 0.06]], 0.019, olho, 0.004))
    else if (humor === 'pisca') gs.push(risco([[0.02, z - 0.055], [0.005, z], [0.02, z + 0.055]], 0.015, olho, 0.004))
    else if (humor === 'esforco') gs.push(risco([[0.06, s * 0.225], [0.02, s * 0.115], [-0.02, s * 0.225]], 0.018, olho, 0.004))
    else if (humor === 'susto') gs.push(conta(0.035, z, [0.022, 0.1, 0.082], '#ffffff'), conta(0.03, z, [0.014, 0.036, 0.03], olho, 0.021))
    else if (olhos === 5) gs.push(risco([[-0.005, z - 0.062], [0.05, z], [-0.005, z + 0.062]], 0.017, olho, 0.004))
    else if (olhos === 2) gs.push(conta(0.018, z, [0.016, 0.062, 0.041], olho), conta(0.044, z - 0.012, [0.009, 0.017, 0.013], '#ffffff', 0.012))
    else gs.push( // olhos com íris, pupila, dois brilhos e a pestana por cima
      conta(0.02, z, [0.02, 0.084, 0.062], olho), conta(0.002, z, [0.012, 0.052, 0.047], ['#9a5426', '#2f7fd0', '', '#3f9a55', '#7a5a48'][olhos], 0.0105), conta(0.014, z, [0.012, 0.042, 0.031], '#140709', 0.0145),
      conta(0.052, z - 0.021, [0.011, 0.024, 0.02], '#ffffff', 0.021), conta(-0.018, z + 0.02, [0.009, 0.011, 0.01], '#ffffff', 0.019),
      // só os castanhos e os verdes têm a pestana virada; os ensonados têm a pálpebra a meio
      ...(olhos === 4 ? [conta(0.072, z, [0.034, 0.05, 0.08], PELE_, 0.004), risco([[0.026, z - 0.068], [0.03, z], [0.026, z + 0.068]], 0.0105, olho, 0.022)]
        : [risco(olhos === 1 ? [[0.066, z - s * 0.055], [0.108, z], [0.066, z + s * 0.058]] : [[0.062, z - s * 0.052], [0.107, z], [0.066, z + s * 0.06], [0.078, z + s * 0.082]], 0.0095, olho, 0.006)]))
    gs.push(conta(-0.105, s * 0.265, [0.01, 0.042, 0.058], zangado ? FURIA : CORADO))
    if (humor === 'triste') gs.push(conta(-0.085, s * 0.175, [0.02, 0.042, 0.026], '#7fd8ff', 0.004))
    gs.push(pinta(new THREE.SphereGeometry(0.09, 16, 12).scale(0.8, 1.1, 0.6).translate(0, -0.01, s * 0.5), PELE_), pinta(new THREE.SphereGeometry(0.05, 10, 8).scale(0.8, 1.15, 0.4).translate(0.022, -0.008, s * 0.545), NARIZ))
    const sobr: [number, number][] = zangado ? [[0.17, s * 0.25], [0.155, s * 0.17], [0.115, s * 0.09]] : humor === 'triste' ? [[0.115, s * 0.25], [0.15, s * 0.17], [0.185, s * 0.1]] : humor === 'susto' ? [[0.175, s * 0.235], [0.215, s * 0.165], [0.2, s * 0.095]] : [[0.145, s * 0.235], [0.175, s * 0.17], [0.155, s * 0.105]]
    gs.push(risco(sobr, zangado ? 0.021 : 0.014, SOBR, humor === 'susto' ? 0.03 : 0.004))
  }
  if (humor === 'riso') gs.push(conta(-0.155, 0, [0.014, 0.075, 0.125], boca), conta(-0.115, 0, [0.012, 0.022, 0.09], '#ffffff', 0.008), conta(-0.2, 0, [0.012, 0.028, 0.06], '#ff7f94', 0.007))
  else if (humor === 'susto') gs.push(conta(-0.175, 0, [0.016, 0.08, 0.058], boca), conta(-0.21, 0, [0.012, 0.03, 0.036], '#ff7f94', 0.009))
  else if (humor === 'esforco') {
    gs.push(conta(-0.165, 0, [0.012, 0.052, 0.115], boca), conta(-0.165, 0, [0.014, 0.04, 0.1], '#ffffff', 0.004), risco([[-0.165, -0.098], [-0.168, 0], [-0.165, 0.098]], 0.006, boca, 0.018))
    for (const z of [-0.05, 0, 0.05]) gs.push(risco([[-0.13, z], [-0.165, z], [-0.2, z]], 0.005, boca, 0.018))
  } else if (boca_ === 1) gs.push(conta(-0.155, 0, [0.014, 0.058, 0.112], boca), conta(-0.128, 0, [0.012, 0.02, 0.088], '#ffffff', 0.008), conta(-0.19, 0, [0.012, 0.02, 0.055], '#ff7f94', 0.007))
  else if (boca_ === 2) gs.push(risco([[-0.168, -0.085], [-0.182, -0.02], [-0.168, 0.06], [-0.122, 0.125]], 0.016, boca, 0.002), conta(-0.116, 0.132, [0.008, 0.016, 0.014], NARIZ, 0.002))
  else if (boca_ === 3) gs.push(risco([[-0.152, -0.058], [-0.175, 0], [-0.152, 0.058]], 0.0165, boca, 0.002))
  else gs.push(risco(humor === 'serio' ? [[-0.17, -0.1], [-0.155, 0], [-0.17, 0.1]] : humor === 'triste' ? [[-0.215, -0.1], [-0.17, -0.05], [-0.158, 0], [-0.17, 0.05], [-0.215, 0.1]] : [[-0.125, -0.135], [-0.178, -0.075], [-0.195, 0], [-0.178, 0.075], [-0.125, 0.135]], 0.016, boca, 0.002),
    ...(humor === 'serio' || humor === 'triste' ? [] : [-1, 1].map(s => conta(-0.122, s * 0.14, [0.008, 0.016, 0.014], NARIZ, 0.002))),
    ...(boca_ === 4 ? [conta(-0.225, 0.03, [0.022, 0.058, 0.05], '#ff6f88', 0.002), risco([[-0.2, 0.03], [-0.218, 0.03], [-0.24, 0.03]], 0.006, '#d9446a', 0.022)] : []))
  const g = molda(junta(gs)); g.userData.fica = true
  feitas.set(chave, g)
  return g
}

/** Touca e barba de espuma, para quem caiu no fosso. */
let bolhas: THREE.BufferGeometry | null = null
function espuma() {
  if (bolhas) return bolhas
  const gs: THREE.BufferGeometry[] = [], bola = (x: number, y: number, z: number, r: number) => gs.push(pinta(new THREE.SphereGeometry(r, 10, 7).translate(x, y, z), ['#ffffff', '#fff3fa', '#ffd9ec', '#ffffff'][gs.length % 4]))
  // monte irregular, com bolhas grandes por baixo e pequenas por cima
  for (let i = 0; i < 26; i++) { const a = i * 2.4, u = Math.sqrt((i + 0.5) / 26), r = u * 0.4; bola(Math.cos(a) * r - 0.05, 0.62 - u * u * 0.26 + 0.03 * Math.sin(i * 5.1), Math.sin(a) * r, 0.1 + 0.05 * Math.abs(Math.sin(i * 1.7))) }
  bola(0, 0.72, 0.04, 0.13); bola(0.05, 0.83, 0, 0.08)
  for (let i = 0; i < 15; i++) { const z = ((i % 8) - 3.5) * 0.088 + (i > 7 ? 0.04 : 0), y = -0.29 - (i > 7 ? 0.1 : 0) - 0.09 * (1 - Math.abs(z) / 0.31); bola(Math.sqrt(Math.max(0.02, 0.225 - z * z)) - (i > 7 ? 0.05 : 0), y, z, 0.062 + 0.026 * Math.abs(Math.sin(i * 2.9))) }
  bola(0.37, -0.52, 0.02, 0.06)
  bolhas = junta(gs); bolhas.userData.fica = true
  return bolhas
}

/** Cabeça de boneco. Acompanha o corpo, mas roda um pouco para a câmara, para se ver a cara. */
export class Cabeca {
  malha: THREE.Mesh
  /** inclinação da cabeça para o ombro */
  gira = 0
  /** quanto roda para o lado, em radianos */
  vira = 0
  humor: Humor = 'feliz'
  private v = new THREE.Vector3()
  private pelo: THREE.Mesh
  private tintas: Tintas = { pele: { value: new THREE.Color() }, cabelo: { value: new THREE.Color() } }
  private touca: THREE.Mesh | null = null
  private acaso = Math.random() * 9
  private salto = 0
  private posta: Humor
  private olhos = 0
  private boca = 0
  constructor(private tamanho: number, o: { humor?: Humor; aspeto?: Aspeto } = {}) {
    this.humor = this.posta = o.humor ?? 'feliz'
    // ficam todas feitas à partida, para nenhuma mudança de cara prender a imagem
    for (const h of ['pisca', 'riso', 'susto', 'triste', 'esforco'] as const) forma(h)
    const m = tecido(this.tintas)
    this.malha = new THREE.Mesh(forma(this.humor, o.aspeto?.olhos, o.aspeto?.boca), m); this.malha.castShadow = true
    this.pelo = new THREE.Mesh(undefined, m); this.malha.add(this.pelo); this.vestir(o.aspeto ?? SIMPLES)
    this.malha.scale.setScalar(tamanho); this.malha.rotation.order = 'YZX'
  }
  vestir(a: Aspeto) {
    this.tintas.pele.value.set(tomDe(a)); this.tintas.cabelo.value.set(CABELOS[a.cor])
    this.olhos = a.olhos ?? 0; this.boca = a.boca ?? 0; this.malha.geometry = forma(this.humor, this.olhos, this.boca)
    for (const h of ['pisca', 'serio', 'triste'] as const) forma(h, this.olhos, this.boca)
    const g = adornos(a); this.pelo.visible = !!g; if (g) this.pelo.geometry = g
    this.pelo.castShadow = a.topo > 0 || (a.corte > 1 && a.corte < 7)
  }
  /** Mostra a cara do momento. De vez em quando, pisca os olhos. */
  mostra() {
    const pisca = this.humor === 'feliz' && (performance.now() / 1000 + this.acaso) % 3.4 < 0.13
    // ao mudar de cara, a cabeça dá um pequeno salto
    if (this.humor !== this.posta) { this.posta = this.humor; this.salto = 1 }
    this.salto *= Math.exp(-relogio.dt * 9); const p = Math.sin(this.salto * Math.PI) * 0.07
    this.malha.scale.set(this.tamanho * (1 - p * 0.5), this.tamanho * (1 + p), this.tamanho * (1 - p * 0.5))
    this.malha.geometry = forma(pisca ? 'pisca' : this.humor, this.olhos, this.boca)
  }
  /** de 0 a 1 */
  set espuma(q: number) {
    if (q && !this.touca) { this.touca = new THREE.Mesh(espuma(), tecido()); this.malha.add(this.touca) }
    if (this.touca) { this.touca.visible = q > 0.01; this.touca.scale.setScalar(0.6 + 0.4 * q) }
  }
  /** Chamar no fim do passo, com a câmara e o corpo já no sítio. */
  encara(cam: THREE.Camera) {
    this.mostra()
    const m = this.malha, pai = m.parent!, v = this.v
    pai.updateWorldMatrix(true, false); pai.worldToLocal(v.setFromMatrixPosition(cam.matrixWorld)).sub(m.position)
    const longe = Math.hypot(v.x, v.z)
    m.rotation.set(this.gira, 0.95 * Math.sin(Math.atan2(-v.z, v.x)) + this.vira * 0.5, longe > 1e-6 ? Math.max(-0.3, Math.min(0.3, Math.atan2(v.y, longe) * 0.45)) * Math.max(0, v.x / longe) : 0)
  }
}
