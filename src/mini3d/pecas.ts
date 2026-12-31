import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Tintas que só o material sabe qual são: a pele e o cabelo de cada pessoa. As formas são iguais para todos. */
export const PELE_ = -1, NARIZ = -2, CORADO = -3, FURIA = -4, CABELO = -5, SOBR = -6
/** Pinta uma peça inteira de uma cor, para se poderem juntar várias num só objeto. */
export function pinta(g: THREE.BufferGeometry, cor: string | number) {
  const c = typeof cor === 'number' ? new THREE.Color().setRGB(cor, 0, 0) : new THREE.Color(cor), a = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  // sem textura não são precisas coordenadas; e com índice cada vértice só se calcula uma vez
  g.deleteAttribute('uv')
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
  return g
}
/** Pinta conforme a altura ou outra posição de cada vértice. */
export function pintaPor(g: THREE.BufferGeometry, cor: (x: number, y: number, z: number) => THREE.Color) {
  pinta(g, '#ffffff'); const p = g.attributes.position, c = g.attributes.color
  for (let i = 0; i < p.count; i++) { const k = cor(p.getX(i), p.getY(i), p.getZ(i)); c.setXYZ(i, k.r, k.g, k.b) }
  return g
}
export function junta(gs: THREE.BufferGeometry[]) { const g = mergeGeometries(gs)!; gs.forEach(x => x.dispose()); return g }

/** Tecido com um contraluz suave no contorno, para o boneco se destacar do fundo. */
export interface Tintas { pele: { value: THREE.Color }; cabelo: { value: THREE.Color } }
export function tecido(t?: Tintas) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 })
  m.onBeforeCompile = s => {
    if (t) {
      Object.assign(s.uniforms, t)
      s.vertexShader = 'uniform vec3 pele, cabelo;\n' + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      { float q = vColor.r; if (q < -.5) vColor.rgb = q > -1.5 ? pele : q > -2.5 ? pele * vec3(.93, .72, .72) : q > -3.5 ? pele * vec3(1.05, .58, .85) : q > -4.5 ? pele * vec3(1.08, .27, .42) : q > -5.5 ? cabelo : cabelo * .75; }`)
    }
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += (diffuseColor.rgb * .85 + vec3(.24, .12, .28)) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.2);\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => (t ? 'tecido-cara' : 'tecido')
  return m
}
