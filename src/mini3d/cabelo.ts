import * as THREE from 'three'
import type { Aspeto } from '../engine/aspeto'
import { suave } from './palco'
import { CABELO, junta, pinta } from './pecas'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const bola = (r: number, x: number, y: number, z: number, cor: string | number = CABELO, s: [number, number, number] = [1, 1, 1], n = 12) => pinta(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(...s).translate(x, y, z), cor)
const tubo = (ps: THREE.Vector3[], r: number, cor: string | number, n = 14) => pinta(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), n, r, 7), cor)
/** Uma madeixa deitada sobre a cabeça, virada para fora. */
function madeixa(y: number, z: number, alto: number, largo: number, fundo = 0.075) {
  const p = V(Math.sqrt(Math.max(0, 0.25 - y * y - z * z)), y, z), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), p.clone().normalize())
  return pinta(new THREE.SphereGeometry(1, 14, 10).scale(fundo, alto, largo).applyQuaternion(q).translate(p.x + 0.012, y, z), CABELO)
}
const calota = (r = 0.532) => pinta(new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, 1.42).rotateZ(0.52), CABELO)
const patilhas = () => [-1, 1].map(s => bola(0.1, 0.04, 0.13, s * 0.475, CABELO, [0.75, 1.25, 0.42]))
const franja = () => [[0.285, -0.24, 0.075, 0.12], [0.315, -0.09, 0.09, 0.13], [0.325, 0.07, 0.085, 0.125], [0.29, 0.22, 0.07, 0.11]].map(([y, z, a, l]) => madeixa(y, z, a, l))
const risca = () => [[0.3, -0.13, 0.085, 0.15], [0.3, 0.13, 0.085, 0.15], [0.2, -0.32, 0.12, 0.09], [0.2, 0.32, 0.12, 0.09]].map(([y, z, a, l]) => madeixa(y, z, a, l))

/** tapado: há um boné por cima, por isso o que tem volume no alto fica de fora */
function corte(n: number, tapado: boolean): THREE.BufferGeometry[] {
  switch (n) {
    case 0: return [calota(), ...patilhas(), ...(tapado ? [] : [...franja(), bola(0.1, 0.06, 0.53, 0.03, CABELO, [1.2, 0.75, 1])])]
    case 1: return [calota(0.514), ...patilhas()]
    case 2: {
      const gs = [calota()]
      for (let i = 0; i < 74; i++) {
        const y = 1 - (i + 0.5) / 74 * 1.35, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * r, z = Math.sin(a) * r
        // só onde há cabelo: nunca à frente da cara nem por cima das orelhas
        if (y < (x > 0.1 ? 0.66 : x > -0.3 ? 0.3 : -0.4) || (tapado && y > 0.25)) continue
        gs.push(bola(0.12 + 0.03 * Math.abs(Math.sin(i * 1.9)), x * 0.53, y * 0.53, z * 0.53, CABELO, [1, 1, 1], 9))
      }
      return gs
    }
    case 3: {
      const abre = 1.12, pano = new THREE.LatheGeometry([[0.47, 0.25], [0.53, 0.2], [0.555, -0.05], [0.565, -0.32], [0.52, -0.56], [0.45, -0.57], [0.46, -0.2], [0.47, 0.25]].map(([r, y]) => new THREE.Vector2(r, y)), 30, Math.PI / 2 + abre, Math.PI * 2 - abre * 2)
      return [calota(), pinta(pano, CABELO), ...(tapado ? [] : risca()), ...[-1, 1].map(s => tubo([V(0.27, 0.2, s * 0.43), V(0.24, -0.05, s * 0.49), V(0.23, -0.32, s * 0.5), V(0.2, -0.52, s * 0.46)], 0.062, CABELO)), ...[-1, 1].map(s => bola(0.064, 0.2, -0.53, s * 0.46))]
    }
    case 4: return [calota(), ...patilhas(), ...(tapado ? [] : [...franja(), bola(0.19, -0.14, 0.62, 0, CABELO, [1, 0.88, 1], 16), pinta(new THREE.TorusGeometry(0.105, 0.035, 8, 18).rotateX(Math.PI / 2).rotateZ(0.22).translate(-0.11, 0.515, 0), '#ff2f8d')])]
    case 5: return [calota(), ...patilhas(), ...(tapado ? [] : franja()), pinta(new THREE.TorusGeometry(0.075, 0.034, 8, 16).rotateX(-0.6).translate(-0.18, 0.35, 0.42), '#ff2f8d'),
      ...Array.from({ length: 9 }, (_, i) => { const u = i / 8; return bola(0.07 + 0.075 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.76)), -0.2 - 0.12 * Math.sin(u * 2.2), 0.36 + 0.09 * Math.sin(u * 3.6) - u * 0.72, 0.46 + 0.22 * Math.sin(u * 2.3)) })]
    case 6: return [calota(0.512), ...patilhas(), ...(tapado ? [] : Array.from({ length: 8 }, (_, i) => { const a = 0.95 + i * 0.27, h = 0.3 - Math.abs(i - 2.5) * 0.022; return pinta(new THREE.ConeGeometry(0.115, h, 10).scale(1, 1, 0.6).translate(0, h / 2, 0).rotateZ(a - Math.PI / 2 + 0.12).translate(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0), CABELO) }))]
    default: return []
  }
}
function barba(n: number): THREE.BufferGeometry[] {
  if (!n) return []
  const gs = [-1, 1].map(s => { const y = -0.112, z = s * 0.078, x = Math.sqrt(0.25 - y * y - z * z); return pinta(new THREE.SphereGeometry(1, 12, 9).scale(0.034, 0.034, 0.092).rotateX(s * 0.32).translate(x + 0.012, y, z), CABELO) })
  if (n === 1) return gs
  // uma faixa pelo maxilar, com a boca de fora
  const g = new THREE.PlaneGeometry(1, 1, 38, 9), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = -p.getX(i) * 2.9, t = p.getY(i) + 0.5, m = Math.abs(a), cima = -0.6 + suave(0.36, 0.72, m) * 0.44 + suave(0.8, 1.42, m) * 0.34, l = -1.35 + (cima + 1.35) * t
    const r = 0.494 + 0.05 * Math.min(1, (1 - t) * 4) * (1 - suave(1.2, 1.45, m) * 0.6)
    p.setXYZ(i, Math.cos(l) * Math.cos(a) * r, Math.sin(l) * r, Math.cos(l) * Math.sin(a) * r)
  }
  g.computeVertexNormals(); gs.push(pinta(g, CABELO))
  if (n === 3) gs.push(bola(1, 0.25, -0.44, 0, CABELO, [0.18, 0.27, 0.28], 20))
  return gs
}
function oculos(n: number): THREE.BufferGeometry[] {
  if (!n) return []
  const cor = ['', '#2b1220', '#120b1c', '#ff2f8d'][n], gs: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const lente = (g: THREE.BufferGeometry, c: string) => gs.push(pinta(g.rotateY(Math.PI / 2 - s * 0.32).translate(0.488, 0.025, s * 0.172), c))
    if (n === 1) lente(new THREE.TorusGeometry(0.115, 0.016, 8, 26), cor)
    else if (n === 2) { lente(new THREE.SphereGeometry(0.128, 18, 12).scale(1.02, 0.86, 0.24), cor); lente(new THREE.SphereGeometry(0.03, 8, 6).scale(1.5, 0.6, 0.3).rotateZ(0.6).translate(-0.045, 0.045, 0.026), '#9d8fc4') }
    else {
      const f = new THREE.Shape(); f.moveTo(0, -0.125); f.bezierCurveTo(-0.17, -0.01, -0.13, 0.135, -0.055, 0.115); f.bezierCurveTo(-0.02, 0.108, 0, 0.085, 0, 0.06); f.bezierCurveTo(0, 0.085, 0.02, 0.108, 0.055, 0.115); f.bezierCurveTo(0.13, 0.135, 0.17, -0.01, 0, -0.125)
      lente(new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 9 }), cor)
    }
    gs.push(tubo([0.62, 0.85, 1.1, 1.35, 1.6].map(a => V(Math.cos(a) * 0.53, 0.05, s * Math.sin(a) * 0.53)), 0.013, cor, 10))
  }
  gs.push(tubo([V(0.51, 0.04, -0.07), V(0.525, 0.055, 0), V(0.51, 0.04, 0.07)], 0.014, cor, 6))
  return gs
}
function topo(n: number, sobe: number): THREE.BufferGeometry[] {
  const OURO = '#ffc21a', ROSA = '#ff2f8d'
  const gs = ((): THREE.BufferGeometry[] => {
    switch (n) {
      case 1: return [...['#ff2f8d', '#ffe600', '#00d9ff', '#ff2f8d'].map((c, i) => pinta(new THREE.CylinderGeometry(0.23 * (1 - (i + 1) / 4), 0.23 * (1 - i / 4), 0.105, 20, 1, true).translate(0, 0.5 + i * 0.105, 0), c)), bola(0.055, 0, 0.92, 0, '#ffffff'), pinta(new THREE.TorusGeometry(0.228, 0.022, 7, 24).rotateX(Math.PI / 2).translate(0, 0.45, 0), '#ffffff')]
      case 2: return [pinta(new THREE.LatheGeometry([[0.31, 0.36], [0.35, 0.36], [0.375, 0.5], [0.345, 0.5], [0.31, 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 30), OURO), ...Array.from({ length: 8 }, (_, i) => i / 8 * Math.PI * 2).flatMap((a, i) => [pinta(new THREE.ConeGeometry(0.1, 0.17, 10).scale(1, 1, 0.35).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * 0.36, 0.565, Math.sin(a) * 0.36), OURO), bola(0.03, Math.cos(a) * 0.36, 0.66, Math.sin(a) * 0.36, OURO, [1, 1, 1], 8), bola(0.034, Math.cos(a) * 0.365, 0.435, Math.sin(a) * 0.365, i % 2 ? '#00d9ff' : ROSA, [1, 1, 1], 8)])]
      case 3: return [...[-1, 1].map(s => pinta(new THREE.ConeGeometry(0.13, 0.24, 14).scale(1, 1, 0.55).rotateZ(s * Math.PI / 2).translate(s * 0.115, 0, 0).rotateY(Math.PI / 2).rotateX(-0.45).translate(0.16, 0.5, 0.25), ROSA)), bola(0.06, 0.18, 0.505, 0.25, '#d81a72')]
      case 4: return [-1, 1].flatMap(s => [[0.095, 0.27, '#ffffff', 0], [0.055, 0.19, '#ff9ec7', 0.032]].map(([r, h, c, f]) => pinta(new THREE.SphereGeometry(1, 14, 12).scale(0.05, h as number, r as number).translate(f as number, 0.24, 0).rotateX(s * 0.2).rotateZ(0.08).translate(0, 0.45, s * 0.17), c as string)))
      case 5: return [-1, 1].flatMap(s => [0, 1, 2, 3, 4, 5].map(i => bola(0.075 - i * 0.011, 0.1, 0.44 + i * 0.048, s * (0.25 + 0.07 * Math.sin(i * 0.55)), i > 3 ? '#ff8a00' : '#ff2a2a', [1, 1, 1], 10)))
      case 6: return [pinta(new THREE.SphereGeometry(0.565, 28, 10, 0, Math.PI * 2, 0, 1.3).rotateZ(0.2), ROSA), pinta(new THREE.SphereGeometry(1, 24, 10).scale(0.34, 0.045, 0.37).rotateZ(-0.24).translate(0.6, 0.225, 0), '#7a0f49'), bola(0.045, -0.11, 0.56, 0, '#ffe600')]
      case 7: return [pinta(new THREE.TorusGeometry(0.27, 0.035, 9, 32).rotateX(Math.PI / 2).rotateZ(0.14).translate(-0.02, 0.72, 0), '#ffe04a')]
      default: return []
    }
  })()
  return sobe ? gs.map(g => g.translate(0, sobe, 0)) : gs
}

const feitos = new Map<string, THREE.BufferGeometry | null>()
/** Cabelo, barba, óculos e o que vai na cabeça, tudo numa só peça. A cor do cabelo é posta pelo material. */
export function adornos(a: Aspeto) {
  const chave = [a.corte, a.barba, a.oculos, a.topo].join()
  const ja = feitos.get(chave)
  if (ja !== undefined) return ja
  const gs = [...corte(a.corte, a.topo === 6), ...barba(a.barba), ...oculos(a.oculos), ...topo(a.topo, a.topo === 6 ? 0 : a.corte === 2 ? 0.08 : a.corte === 7 || a.corte === 1 ? -0.02 : 0)]
  const g = gs.length ? junta(gs) : null
  if (g) g.userData.fica = true
  feitos.set(chave, g)
  return g
}
/** Quanto passa para cima da cabeça, em cabeças, para o nome não ficar tapado. */
export const alturaExtra = (a: Aspeto) => Math.max([0, 0.36, 0.1, 0.08, 0.46, 0.14, 0, 0.18][a.topo], [0, 0, 0.1, 0, 0.2, 0, 0.2, 0][a.topo === 6 ? 0 : a.corte])
