import * as THREE from 'three'
import { Cabeca } from './cabeca'
import { malha, mistura, relogio } from './palco'
import { junta, pinta, tecido } from './pecas'

const FATO = '#241a36', LAPELA = '#3a2a55', CAMISA = '#f8f4ff', LACO = '#ff2f8d', PRETO = '#120b1c', PELE = '#ffc48c'
/** Contorno do casaco: raio a cada altura. A frente é +z. */
const PERFIL = new THREE.SplineCurve([[0.47, 0.74], [0.56, 0.95], [0.55, 1.3], [0.62, 1.75], [0.63, 2.02], [0.44, 2.26], [0.2, 2.38]].map(([r, y]) => new THREE.Vector2(r, y)))
const LINHA = PERFIL.getPoints(60), ACHATA = 0.72
const raio = (y: number) => { let i = LINHA.findIndex(p => p.y >= y); if (i < 1) i = i < 0 ? LINHA.length - 1 : 1; const a = LINHA[i - 1], b = LINHA[i]; return mistura(a.x, b.x, Math.min(1, (y - a.y) / (b.y - a.y || 1))) }
/** Um pano cosido ao casaco, entre dois ângulos que mudam com a altura. */
function pano(y0: number, y1: number, de: (t: number) => number, ate: (t: number) => number, fora: number, cor: string) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 14), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, t = p.getY(i) + 0.5, y = mistura(y0, y1, t), a = mistura(de(t), ate(t), u), r = raio(y) + fora
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r * ACHATA)
  }
  g.computeVertexNormals()
  return pinta(g, cor)
}

interface Braco { ombro: THREE.Group; cotovelo: THREE.Group; dedo: THREE.Mesh; lado: number }
type Gesto = 'espera' | 'costas' | 'aponta' | 'ri'

/** O porteiro da discoteca: de smoking, auricular e poucos amigos. */
export class Porteiro {
  grupo = new THREE.Group()
  private tronco = new THREE.Group()
  private cara = new Cabeca(1.5, { humor: 'serio', aspeto: { pele: 1, corte: 1, cor: 1, barba: 0, oculos: 0, topo: 0 } })
  private bracos: Braco[] = []
  private agora = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  constructor() {
    const m = tecido(), curva = PERFIL.getPoints(22)
    const corpo = [
      pinta(new THREE.LatheGeometry([new THREE.Vector2(0, 0.74), ...curva, new THREE.Vector2(0, 2.4)], 32).scale(1, 1, ACHATA), FATO),
      // peito da camisa em V, com as lapelas por cima
      pano(1.32, 2.3, t => -0.04 - t * 0.6, t => 0.04 + t * 0.6, 0.012, CAMISA),
      ...[-1, 1].map(s => pano(1.26, 2.27, t => s > 0 ? 0.02 + t * 0.42 : -(0.02 + t * 0.42) - Math.sin(Math.PI * Math.min(1, t * 1.12)) * 0.3 - 0.05, t => s > 0 ? 0.02 + t * 0.42 + Math.sin(Math.PI * Math.min(1, t * 1.12)) * 0.3 + 0.05 : -(0.02 + t * 0.42), 0.03, LAPELA)),
      pano(1.72, 1.86, () => 0.72, () => 0.98, 0.03, LACO),
      ...[1.5, 1.68, 1.86].map(y => pinta(new THREE.SphereGeometry(0.026, 8, 6).translate(0, y, (raio(y) + 0.02) * ACHATA), PRETO)),
      pinta(new THREE.SphereGeometry(0.04, 10, 8).translate(0, 1.18, (raio(1.18) + 0.01) * ACHATA), LACO),
      ...[-1, 1].map(s => pinta(new THREE.ConeGeometry(0.115, 0.23, 14).scale(1, 1, 0.6).rotateZ(s * Math.PI / 2).translate(s * 0.115, 2.23, 0.43), LACO)),
      pinta(new THREE.SphereGeometry(0.062, 12, 9).translate(0, 2.23, 0.45), '#d81a72'),
      pinta(new THREE.CylinderGeometry(0.21, 0.26, 0.16, 20).translate(0, 2.36, 0.02), CAMISA),
    ]
    const pernas = [-1, 1].flatMap(s => [
      pinta(new THREE.CapsuleGeometry(0.215, 0.46, 6, 16).translate(s * 0.25, 0.5, 0), FATO),
      pinta(new THREE.SphereGeometry(0.21, 16, 10).scale(0.95, 0.62, 1.5).translate(s * 0.26, 0.12, 0.1), PRETO),
    ])
    this.tronco.add(malha(junta(corpo), m))
    const fio = new THREE.CatmullRomCurve3(Array.from({ length: 26 }, (_, i) => { const u = i / 25; return new THREE.Vector3(-0.06 - u * 0.05 + Math.cos(i * 1.7) * 0.022, -0.04 - u * 0.4, 0.545 - u * 0.17 + Math.sin(i * 1.7) * 0.022) }))
    this.cara.malha.add(malha(junta([pinta(new THREE.TubeGeometry(fio, 50, 0.009, 5), '#e8e2f2'), pinta(new THREE.SphereGeometry(0.045, 10, 8).translate(0, -0.015, 0.545), PRETO)]), m, false))
    this.cara.malha.position.y = 2.98; this.tronco.add(this.cara.malha)
    const cima = pinta(new THREE.CapsuleGeometry(0.17, 0.46, 6, 16).translate(0, -0.28, 0), FATO)
    const baixo = junta([
      pinta(new THREE.CapsuleGeometry(0.148, 0.4, 6, 16).translate(0, -0.24, 0), FATO), pinta(new THREE.CylinderGeometry(0.135, 0.14, 0.08, 18).translate(0, -0.53, 0), CAMISA),
      pinta(new THREE.SphereGeometry(0.155, 16, 12).scale(1, 1.05, 0.85).translate(0, -0.68, 0), PELE), pinta(new THREE.CapsuleGeometry(0.047, 0.09, 4, 9).rotateX(-0.7).translate(0, -0.63, 0.14), PELE),
    ])
    const indicador = pinta(new THREE.CapsuleGeometry(0.046, 0.17, 4, 10).translate(0, -0.88, 0.02), PELE)
    for (const lado of [-1, 1]) {
      const ombro = new THREE.Group(), cotovelo = new THREE.Group(), dedo = malha(indicador, m, false)
      ombro.position.set(lado * 0.6, 2.1, 0); ombro.rotation.order = 'XZY'; cotovelo.position.y = -0.56
      cotovelo.add(malha(baixo, m), dedo); ombro.add(malha(cima, m), cotovelo); this.tronco.add(ombro); this.bracos.push({ ombro, cotovelo, dedo, lado })
    }
    this.grupo.add(malha(junta(pernas), m), this.tronco)
  }
  /** olha: quanto a cabeça se adianta ao corpo, para o lado para onde vai */
  passo(t: number, gesto: Gesto, olha: number) {
    const ri = gesto === 'ri', bate = Math.abs(Math.sin(t * 9))
    // de cada braço: ombro para a frente, ombro para fora, cotovelo para a frente, cotovelo para dentro
    const anca = [0.18, 0.78, 0, -1.75], alvo: number[] = {
      espera: [...anca, ...anca], costas: [0.1, 0.14, 0.25, 0, ...anca],
      aponta: [...anca, 1.45 + Math.sin(t * 2.4) * 0.05, 0.1, 0.06, 0], ri: [0.55, 0.42, 1.25, -0.95, 0.55, 0.42, 1.25, -0.95],
    }[gesto]
    alvo.push(ri ? -0.16 : gesto === 'aponta' ? 0.1 : 0)
    const k = 1 - Math.exp(-relogio.dt * 13); this.agora = this.agora.map((x, i) => x + (alvo[i] - x) * k)
    const a = this.agora
    this.bracos.forEach((b, i) => {
      const [f, o, cf, cd] = a.slice(i * 4, i * 4 + 4)
      b.ombro.rotation.set(-f, 0, b.lado * o); b.cotovelo.rotation.set(-cf, 0, b.lado * cd); b.dedo.visible = i === 1 && f > 0.9
    })
    this.tronco.rotation.x = a[8]; this.tronco.position.y = ri ? bate * 0.07 : Math.sin(t * 1.8) * 0.012
    this.tronco.scale.y = ri ? 1 - bate * 0.025 : 1 + Math.sin(t * 1.8) * 0.006
    this.cara.humor = ri ? 'riso' : 'serio'; this.cara.mostra()
    this.cara.malha.rotation.set(0, -Math.PI / 2 + olha, ri ? 0.12 : -0.04)
  }
}
