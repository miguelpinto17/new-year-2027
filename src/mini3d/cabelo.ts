import * as THREE from 'three'
import type { Aspeto } from '../engine/aspeto'
import { suave } from './palco'
import { BARBA, CABELO, junta, molda, pinta, RAPADO, sombreia } from './pecas'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const bola = (r: number, x: number, y: number, z: number, cor: string | number = CABELO, s: [number, number, number] = [1, 1, 1], n = 12) => pinta(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(...s).translate(x, y, z), cor)
const tubo = (ps: THREE.Vector3[], r: number, cor: string | number, n = 14) => pinta(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), n, r, 7), cor)
const G = Math.PI / 180
/** Ponto à volta da cabeça, em graus: altura acima do equador e volta a partir da cara (positivo para +z). */
const P = (alt: number, volta: number, r = 0.53) => V(Math.cos(alt * G) * Math.cos(volta * G) * r, Math.sin(alt * G) * r, Math.cos(alt * G) * Math.sin(volta * G) * r)
/** Valor num caminho de pontos [posição, valor], sem cantos. */
function caminho(k: number[][], x: number) { let i = 1; while (i < k.length - 1 && x > k[i][0]) i++; const [a, b] = [k[i - 1], k[i]]; return a[1] + (b[1] - a[1]) * suave(a[0], b[0], x) }

interface Mecha { cor?: string | number; n?: number; m?: number; /** para que lado fica a face larga */ fora?: (p: THREE.Vector3) => THREE.Vector3; raiz?: number }
/** Uma madeixa inteira: segue os pontos, com largura e grossura próprias em cada um, e acaba em bico. */
function mecha(ps: THREE.Vector3[], larg: number[], fundo: number[], { cor = CABELO, n = 12, m = 8, fora = p => p.clone(), raiz = 0.3 }: Mecha = {}) {
  const c = new THREE.CatmullRomCurve3(ps), pos: number[] = [], idx: number[] = [], esc: number[] = []
  const em = (k: number[], t: number) => { const x = t * (k.length - 1), i = Math.min(k.length - 2, Math.floor(x)); return k[i] + (k[i + 1] - k[i]) * (x - i) }
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c.getPoint(t), tg = c.getTangent(t), f = fora(p); f.addScaledVector(tg, -f.dot(tg)).normalize()
    const b = tg.clone().cross(f), l = em(larg, t), g = em(fundo, t)
    for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2, q = p.clone().addScaledVector(b, Math.cos(a) * l).addScaledVector(f, Math.sin(a) * g)
      pos.push(q.x, q.y, q.z); esc.push(Math.max(raiz * (1 - t * 2.2), 0.3 * Math.abs(Math.cos(a)) ** 3, Math.sin(a) < -0.5 ? 0.4 : 0))
      if (i < n) { const A = i * m + j, B = i * m + (j + 1) % m; idx.push(A, A + m, B, B, A + m, B + m) }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  let i = 0; return sombreia(pinta(g, cor), () => esc[i++])
}
/** Linha do cabelo: até onde desce, conforme a volta. Testa, têmpora, patilha, por cima da orelha e nuca. */
const LINHA = [[0, 37], [34, 35], [57, 25], [67, -1], [78, -1], [87, 15], [101, 15], [116, -14], [138, -29], [180, -33]]
/** O cabelo rente à cabeça, com a linha bem recortada e a borda arredondada. */
function casco(r = 0.532, cor = CABELO, linha = LINHA, liso = false) {
  const N = 52, V_ = [0, 0.1, 0.21, 0.32, 0.43, 0.54, 0.65, 0.76, 0.87, 0.95, 0.99, 1], pos: number[] = [], idx: number[] = []
  for (const v of V_) for (let j = 0; j < N; j++) {
    const volta = -180 + (j / N) * 360, fim = caminho(linha, Math.abs(volta)), p = P(90 - v * (90 - fim), volta, 1)
    const rr = v === 1 ? 0.49 : v > 0.98 ? (r + 0.499) / 2 + 0.004 : r + (liso ? 0 : 0.006 * Math.sin(j * Math.PI / 2 + 0.6) * v)
    pos.push(p.x * rr, p.y * rr, p.z * rr)
  }
  for (let i = 0; i < V_.length - 1; i++) for (let j = 0; j < N; j++) { const A = i * N + j, B = i * N + (j + 1) % N; idx.push(A, B, A + N, B, B + N, A + N) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  return pinta(g, cor)
}
/** Franja penteada para um dos lados, com risca. */
const franja = (s = 1) => [-52, -31, -10, 11, 32, 52].map((e, i) => mecha([P(76, s * (e - 46), 0.5), P(60, s * (e - 24), 0.532), P(43, s * (e - 6), 0.547), P(25 + (i % 2) * 4 - (i === 5 ? 7 : 0), s * (e + 8), 0.512)], [0.05, 0.095, 0.105, 0.0], [0.03, 0.04, 0.045, 0.012]))
/** Carrapito preso com um elástico. */
function carrapito(c: THREE.Vector3, r: number) {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), c.clone().normalize()), poe = (g: THREE.BufferGeometry) => g.applyQuaternion(q).translate(c.x, c.y, c.z)
  const volta = (de: number, y: number, rr: number) => mecha([0, 1, 2, 3, 4].map(i => { const a = de + i * 0.72; return V(Math.cos(a) * rr * (1 - i * 0.05), y + i * r * 0.13, Math.sin(a) * rr * (1 - i * 0.05)) }), [0, r * 0.36, r * 0.42, r * 0.34, 0], [0, r * 0.2, r * 0.22, r * 0.2, 0], { raiz: 0 })
  return [poe(bola(r * 0.93, 0, 0, 0, CABELO, [1, 0.88, 1], 16)), ...[0, 1, 2].map(i => poe(volta(i * 2.094, -r * 0.25, r * 0.86))), poe(pinta(new THREE.TorusGeometry(r * 0.58, r * 0.17, 7, 18).rotateX(Math.PI / 2).translate(0, -r * 0.78, 0), '#ff2f8d'))]
}

/** O que vai na cabeça manda no penteado: debaixo do boné não há volume e o que espeta desvia-se dos chapéus. */
function corte(n: number, topo: number): THREE.BufferGeometry[] {
  const tapado = topo === 6, livre = topo === 0 || topo === 3
  switch (n) {
    case 0: return [casco(), ...(tapado ? [] : franja())]
    case 1: return [casco(0.511, RAPADO, LINHA, true)]
    case 2: {
      const gs = [casco()]
      for (let i = 0; i < 74; i++) {
        const y = 1 - (i + 0.5) / 74 * 1.35, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * r, z = Math.sin(a) * r
        // só onde há cabelo: nunca à frente da cara nem por cima das orelhas
        if (y < (x > 0.1 ? 0.66 : x > -0.3 ? 0.3 : -0.4) || (tapado && y > 0.25)) continue
        const rb = 0.118 + 0.035 * Math.abs(Math.sin(i * 1.9)), fora = V(x, y, z), eixo = V(0, 1, 0).cross(fora).normalize()
        // cada caracol é escuro em baixo, onde encosta aos outros
        gs.push(sombreia(bola(rb, x * 0.53, y * 0.53, z * 0.53, CABELO, [1, 1, 1], 10), (px, py, pz) => { const d = V(px, py, pz).addScaledVector(fora, -0.53).divideScalar(rb), k = d.dot(fora); return 0.62 * (1 - suave(-0.1, 0.75, k)) + 0.16 * suave(0.2, 0.9, d.dot(eixo)) }))
      }
      return gs
    }
    case 3: {
      // cortina atrás e dos lados, da coroa até aos ombros, com grossura
      const k = [[0.4, 0.352], [0.5, 0.2], [0.572, 0.06], [0.59, -0.12], [0.58, -0.36], [0.545, -0.5], [0.5, -0.53], [0.475, -0.45], [0.47, -0.1], [0.45, 0.2]], N = 44, de = 58, pos: number[] = [], idx: number[] = [], m = k.length
      for (let j = 0; j <= N; j++) for (let i = 0; i < m; i++) { const a = (de + (j / N) * (360 - de * 2)) * G, baixo = suave(0.25, -0.4, k[i][1]), r = k[i][0] * (1 + 0.017 * baixo * Math.sin(j * 1.45)); pos.push(Math.cos(a) * r, k[i][1] + (i > 3 && i < 8 ? 0.016 * Math.sin(j * 0.72) : 0), Math.sin(a) * r); if (j < N && i < m - 1) { const A = j * m + i; idx.push(A, A + m, A + 1, A + 1, A + m, A + m + 1) } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
      const lados = [-1, 1].flatMap(s => [
        mecha([P(tapado ? 18 : 38, s * 48, 0.49), P(tapado ? 6 : 20, s * 60, tapado ? 0.53 : 0.545), V(0.28, -0.08, s * 0.5), V(0.26, -0.33, s * 0.49), V(0.2, -0.56, s * 0.44)], [0.06, 0.1, 0.095, 0.085, 0], [0.03, 0.045, 0.05, 0.045, 0], { n: 14 }),
        mecha([P(tapado ? 16 : 30, s * 66, 0.5), V(0.2, 0.02, s * 0.54), V(0.17, -0.26, s * 0.545), V(0.12, -0.55, s * 0.5)], [0.06, 0.1, 0.1, 0], [0.03, 0.045, 0.05, 0], { n: 12 }),
      ])
      const risca = [-1, 1].flatMap(s => [[34, 27, 0], [60, 17, 5]].map(([v, fim, d]) => mecha([P(85, s * 30, 0.505), P(66, s * (v * 0.62 + d), 0.535), P(45, s * (v * 0.86), 0.548), P(fim, s * v, 0.515)], [0.05, 0.11, 0.12, 0], [0.03, 0.036, 0.042, 0.012])))
      return [casco(), sombreia(pinta(g, CABELO), (_x, y) => 0.3 * suave(-0.25, -0.53, y)), ...lados, ...(tapado ? [] : risca)]
    }
    case 4: return [casco(), ...(tapado ? [] : [-1, 1].flatMap(s => [14, 38].map(v => mecha([P(42, s * v, 0.508), P(55, s * v * 1.15, 0.53), P(70, s * v * 1.7, 0.527), P(82, s * 130, 0.5)], [0.03, 0.09, 0.1, 0.03], [0.012, 0.03, 0.03, 0.01], { raiz: 0 })))),
      // duas pontas soltas à frente das orelhas
      ...[-1, 1].map(s => mecha([P(30, s * 60, 0.5), P(12, s * 63, 0.54), P(-8, s * 62, 0.535), P(-20, s * 55, 0.525)], [0.03, 0.04, 0.03, 0], [0.02, 0.025, 0.02, 0])),
      ...carrapito(livre ? V(-0.13, 0.635, 0) : P(tapado ? -8 : 26, 180, 0.63), livre ? 0.19 : 0.165)]
    case 5: return [casco(), ...(tapado ? [] : franja(-1)), pinta(new THREE.TorusGeometry(0.075, 0.034, 8, 16).rotateX(-0.6).translate(-0.19, 0.33, 0.44), '#ff2f8d'),
      ...[[0, 0, 1], [-0.05, -0.05, 0.8], [0.06, 0.05, 0.72]].map(([x, y, k]) => mecha([V(-0.18, 0.3, 0.39), V(-0.22 + x * 0.4, 0.4 + y * 0.3, 0.55), V(-0.25 + x, 0.27, 0.68 + y * 0.6), V(-0.26 + x * 1.3, 0.0 + y, 0.73 + y), V(-0.24 + x * 1.2, -0.24 + y * 2, 0.69 + y), V(-0.18 + x, -0.42 + y * 2.4, 0.58)], [0.045, 0.1 * k, 0.14 * k, 0.135 * k, 0.09 * k, 0], [0.045, 0.085 * k, 0.12 * k, 0.12 * k, 0.08 * k, 0], { n: 18, m: 10, fora: () => V(0.35, 0.25, 1) }))]
    case 6: return [casco(0.511, RAPADO, LINHA, true), ...(tapado ? [] : Array.from({ length: 10 }, (_, i) => 50 + i * 14)
      // o chapéu de festa ocupa o cimo e a coroa tem o aro: aí a crista abre espaço
      .filter(a => { const x = Math.abs(Math.cos(a * G) * 0.5); return !(topo === 1 && x < 0.3) && !(topo === 2 && x > 0.24 && x < 0.42) }).map((a, i) => {
        const h = (topo === 2 ? 0.7 : 1) * (0.29 - Math.abs(a - 92) * 0.0012), vai = (r: number, d: number) => V(Math.cos((a + d) * G) * r, Math.sin((a + d) * G) * r, (i % 2 ? 1 : -1) * 0.008)
        return mecha([vai(0.46, -2), vai(0.52, 0), vai(0.5 + h * 0.55, 5), vai(0.5 + h, 15)], [0.085, 0.092, 0.078, 0], [0.075, 0.085, 0.06, 0], { n: 9, fora: () => V(0, 0, 1), raiz: 0.45 })
      }))]
    default: return []
  }
}
function barba(n: number): THREE.BufferGeometry[] {
  if (!n) return []
  const f = (y: number, z: number, d: number) => V(Math.sqrt(0.25 - y * y - z * z) + d, y, z)
  const gs = [-1, 1].map(s => mecha([f(-0.108, s * 0.002, 0.004), f(-0.103, s * 0.05, 0.016), f(-0.122, s * 0.11, 0.014), f(-0.118, s * 0.16, 0.01), f(-0.09, s * 0.19, 0.004)], [0.022, 0.034, 0.029, 0.017, 0], [0.018, 0.03, 0.026, 0.015, 0], { raiz: 0.2, cor: BARBA }))
  if (n === 1) return gs
  // uma faixa pelo maxilar, com a boca de fora
  const g = new THREE.PlaneGeometry(1, 1, 44, n === 3 ? 16 : 10), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = -p.getX(i) * 2.9, t = 1 - (0.5 - p.getY(i)) ** 1.7, m = Math.abs(a), cima = -0.6 + suave(0.36, 0.72, m) * 0.44 + suave(0.8, 1.42, m) * 0.34, l = -1.35 + (cima + 1.35) * t
    const r = 0.487 + 0.055 * Math.min(1, (1 - t) * 14) ** 0.6 * (1 - suave(1.25, 1.45, m) * 0.7) + 0.004 * Math.sin(a * 22) * Math.min(1, (1 - t) * 5)
    // a comprida é a mesma barba puxada para baixo no queixo, em pontas, sem costura nenhuma
    const puxa = n === 3 ? suave(-0.52, -1.05, l) * suave(1.15, 0.1, m) : 0
    p.setXYZ(i, Math.cos(l) * Math.cos(a) * r + 0.09 * puxa, Math.sin(l) * r - puxa * (0.2 + 0.03 * Math.cos(a * 11)), Math.cos(l) * Math.sin(a) * r * (1 - 0.12 * puxa))
  }
  g.computeVertexNormals(); gs.push(pinta(g, BARBA))
  return gs
}
function oculos(n: number): THREE.BufferGeometry[] {
  if (!n) return []
  const cor = ['', '#2b1220', '#120b1c', '#ff2f8d'][n], gs: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const lente = (g: THREE.BufferGeometry, c: string) => gs.push(pinta(g.rotateY(Math.PI / 2 - s * 0.32).translate(0.488, 0.025, s * 0.172), c))
    if (n === 1) lente(new THREE.TorusGeometry(0.117, 0.019, 8, 28), cor)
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
      case 3: { // laço de frente para quem olha: duas argolas cheias, nó e pontas
        const poe = (g: THREE.BufferGeometry) => g.rotateX(-0.42).rotateZ(0.5).rotateY(-0.42).translate(0.31, 0.47, 0.24)
        const argola = (s: number) => { const g = new THREE.SphereGeometry(1, 16, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getZ(i) * s + 1) / 2; p.setXYZ(i, p.getX(i) * 0.062 * (0.6 + 0.4 * u), p.getY(i) * 0.135 * (0.3 + 0.75 * u), s * (0.02 + u * 0.235)) } g.computeVertexNormals(); return sombreia(pinta(g, ROSA), (_x, _y, z) => 0.42 * (1 - suave(0.03, 0.13, Math.abs(z)))) }
        return [argola(-1), argola(1), bola(0.055, 0.025, 0, 0, '#ff5aa6', [0.9, 1.15, 0.9]), ...[-1, 1].map(s => mecha([V(0, -0.02, 0), V(0.02, -0.1, s * 0.05), V(0.0, -0.19, s * 0.1)], [0.03, 0.045, 0.05], [0.014, 0.014, 0.004], { cor: '#e01f78', n: 6, fora: () => V(1, 0, 0) }))].map(poe)
      }
      case 4: return [-1, 1].flatMap(s => [[0.095, 0.27, '#ffffff', 0], [0.055, 0.19, '#ff9ec7', 0.032]].map(([r, h, c, f]) => pinta(new THREE.SphereGeometry(1, 14, 12).scale(0.05, h as number, r as number).translate(f as number, 0.24, 0).rotateX(s * 0.2).rotateZ(0.08).translate(0, 0.45, s * 0.17), c as string)))
      case 5: return [-1, 1].map(s => { // cornos inteiros, com anéis e a ponta clara
        const g = mecha([V(0.1, 0.4, s * 0.23), V(0.11, 0.52, s * 0.3), V(0.11, 0.63, s * 0.335), V(0.09, 0.77, s * 0.29)], [0.085, 0.074, 0.055, 0], [0.085, 0.074, 0.055, 0], { n: 14, m: 12, cor: '#ff2a2a', raiz: 0 }), c = g.attributes.color, p = g.attributes.position, a = new THREE.Color('#f01f2c'), b = new THREE.Color('#ffb02e'), k = new THREE.Color()
        for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = 1 - 0.16 * (0.5 + 0.5 * Math.sin(y * 95)); k.copy(a).lerp(b, suave(0.6, 0.72, y)).multiplyScalar(f); c.setXYZ(i, k.r, k.g, k.b) }
        return g
      })
      case 6: { // boné: copa com costuras, debrum e uma pala curva com grossura
        const pala = new THREE.PlaneGeometry(1, 1, 20, 9), p = pala.attributes.position, inc = (g: THREE.BufferGeometry) => g.rotateZ(0.31)
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) * 2, w = p.getY(i) + 0.5, v = Math.min(1, w < 0.5 ? w * 2.2 : (1 - w) * 2.2), a = u * 66 * G, l = 0.3 * Math.sqrt(Math.max(0, 1 - u * u))
          p.setXYZ(i, Math.cos(a) * 0.522 + l * v, 0.162 - (0.062 * v + 0.03 * v * v) * l / 0.3 + (w < 0.5 ? 0.014 : -0.014) * (1 - v * v * 0.8), Math.sin(a) * 0.522 * (1 + 0.05 * v))
        }
        pala.computeVertexNormals()
        return [inc(pinta(new THREE.SphereGeometry(0.553, 30, 10, 0, Math.PI * 2, 0, 1.3), ROSA)), inc(pinta(new THREE.TorusGeometry(0.534, 0.017, 7, 40).rotateX(Math.PI / 2).translate(0, 0.152, 0), '#c2186a')), inc(pinta(pala, '#c2186a')), bola(0.04, -0.11, 0.545, 0, '#ffe600', [1, 0.7, 1]),
          ...[0, 60, 120].map(d => inc(tubo([-72, -36, 0, 36, 72].map(h => V(Math.sin(h * G) * 0.554 * Math.cos(d * G), Math.cos(h * G) * 0.554, Math.sin(h * G) * 0.554 * Math.sin(d * G))), 0.006, '#d81a72', 14))),
          pinta(new THREE.SphereGeometry(1, 18, 10).scale(0.022, 0.095, 0.095).rotateZ(0.72).translate(0.416, 0.362, 0), '#fff4d6')]
      }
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
  const gs = [...corte(a.corte, a.topo), ...barba(a.barba), ...oculos(a.oculos), ...topo(a.topo, a.topo === 6 ? 0 : a.topo === 7 && a.corte === 6 ? 0.14 : a.corte === 2 ? 0.08 : a.corte === 7 || a.corte === 1 ? -0.02 : 0)]
  const g = gs.length ? molda(junta(gs)) : null
  if (g) g.userData.fica = true
  feitos.set(chave, g)
  return g
}
/** Quanto passa para cima da cabeça, em cabeças, para o nome não ficar tapado. */
export const alturaExtra = (a: Aspeto) => Math.max(a.topo === 7 && a.corte === 6 ? 0.36 : 0, [0, 0.36, 0.1, 0.08, 0.46, 0.14, 0, 0.18][a.topo], [0, 0, 0.1, 0, 0.2, 0, 0.2, 0][a.topo === 6 ? 0 : a.corte])
