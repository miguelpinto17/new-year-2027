import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const N = 220, CORPO = 168
/** Contornos de um carácter na letra do site, tirados do desenho. encolhe afasta-os para dentro. */
function contornos(letra: string, encolhe = 0): THREE.Vector2[][] {
  const c = document.createElement('canvas'); c.width = c.height = N
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.font = `${CORPO}px Shrikhand, serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(letra, N / 2, N * 0.8)
  if (encolhe) { x.globalCompositeOperation = 'destination-out'; x.lineWidth = encolhe * 2; x.lineJoin = 'round'; x.strokeText(letra, N / 2, N * 0.8) }
  const d = x.getImageData(0, 0, N, N).data, v = (i: number, j: number) => d[(j * N + i) * 4 + 3] / 255
  // cada célula liga dois lados; seguindo as ligações fecha-se a volta
  const segue = new Map<number, number>(), onde = new Map<number, THREE.Vector2>()
  const T = 0, R = 1, B = 2, L = 3
  const TABELA: Record<number, [number, number][]> = { 1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[R, T]], 5: [[L, B], [R, T]], 6: [[B, T]], 7: [[L, T]], 8: [[T, L]], 9: [[T, B]], 10: [[T, L], [B, R]], 11: [[T, R]], 12: [[R, L]], 13: [[R, B]], 14: [[B, L]] }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const a = v(i, j), b = v(i + 1, j), e = v(i + 1, j + 1), f = v(i, j + 1), q = (a > 0.5 ? 8 : 0) + (b > 0.5 ? 4 : 0) + (e > 0.5 ? 2 : 0) + (f > 0.5 ? 1 : 0)
    if (!TABELA[q]) continue
    const corta = (p: number, s: number) => (0.5 - p) / (s - p)
    const lado = (l: number) => {
      const chave = l === T ? (j * N + i) * 2 : l === B ? ((j + 1) * N + i) * 2 : l === L ? (j * N + i) * 2 + 1 : (j * N + i + 1) * 2 + 1
      if (!onde.has(chave)) { const [px, py] = l === T ? [i + corta(a, b), j] : l === B ? [i + corta(f, e), j + 1] : l === L ? [i, j + corta(a, f)] : [i + 1, j + corta(b, e)]; onde.set(chave, new THREE.Vector2((px - N / 2) / CORPO, (N * 0.8 - py) / CORPO)) }
      return chave
    }
    for (const [de, para] of TABELA[q]) segue.set(lado(de), lado(para))
  }
  const voltas: THREE.Vector2[][] = []
  while (segue.size) {
    const inicio = segue.keys().next().value!, volta: THREE.Vector2[] = []
    for (let k: number | undefined = inicio; k !== undefined;) { volta.push(onde.get(k)!); const s: number | undefined = segue.get(k); segue.delete(k); k = s === inicio ? undefined : s }
    if (volta.length > 12) voltas.push(volta)
  }
  return voltas
}

/** Um algarismo em relevo, com a altura das maiúsculas perto de 0,75, e os sítios das lâmpadas na face. */
export function algarismo(letra: string, fundo = 0.24): { geo: THREE.BufferGeometry; luzes: THREE.Vector2[] } {
  const voltas = contornos(letra).map(v => v.filter((_, i) => i % 3 === 0)), fora = voltas.filter(v => THREE.ShapeUtils.area(v) < 0), furos = voltas.filter(v => THREE.ShapeUtils.area(v) > 0)
  const formas = fora.map(v => { const s = new THREE.Shape(v), caixa = new THREE.Box2().setFromPoints(v); for (const f of furos) if (caixa.containsPoint(f[0])) s.holes.push(new THREE.Path(f)); return s })
  const g = new THREE.ExtrudeGeometry(formas, { depth: fundo, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 4, curveSegments: 1 }).translate(0, 0, -fundo / 2)
  const luzes: THREE.Vector2[] = []
  for (const v of contornos(letra, 9)) {
    const comp = v.reduce((s, p, i) => s + p.distanceTo(v[(i + 1) % v.length]), 0), n = Math.round(comp / 0.082)
    if (n < 4) continue
    for (let i = 0, anda = 0, k = 0; i < v.length && k < n; i++) { const a = v[i], b = v[(i + 1) % v.length], d = a.distanceTo(b); while (k < n && anda + d >= (k * comp) / n) { luzes.push(a.clone().lerp(b, d ? ((k * comp) / n - anda) / d : 0)); k++ } anda += d }
  }
  return { geo: toCreasedNormals(g, 0.7), luzes }
}
