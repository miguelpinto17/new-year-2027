import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Tintas que só o material sabe qual são: a pele e o cabelo de cada pessoa. As formas são iguais para todos. */
export const PELE_ = -1, NARIZ = -2, CORADO = -3, FURIA = -4, CABELO = -5, SOBR = -6, RAPADO = -7, BARBA = -8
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
/** Escurece por zonas, de 0 (nada) a 1 (preto): os vincos e os encostos. Nas tintas do material, a sombra viaja no verde. */
export function sombreia(g: THREE.BufferGeometry, quanto: (x: number, y: number, z: number) => number) {
  const p = g.attributes.position, c = g.attributes.color
  for (let i = 0; i < p.count; i++) {
    const s = Math.min(0.9, Math.max(0, quanto(p.getX(i), p.getY(i), p.getZ(i)))), r = c.getX(i)
    if (r < -0.5) c.setY(i, s); else c.setXYZ(i, r * (1 - s), c.getY(i) * (1 - s), c.getZ(i) * (1 - s))
  }
  return g
}
/** A cabeça não é uma bola: bochechas cheias em baixo e testa mais estreita. O cabelo e os óculos levam a mesma forma, para assentarem. */
export function molda(g: THREE.BufferGeometry) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = 1 + 0.075 * Math.exp(-(((y + 0.17) / 0.2) ** 2)) - 0.045 * Math.min(1, Math.max(0, (y - 0.05) / 0.45))
    p.setXYZ(i, p.getX(i) * (1 + (k - 1) * 0.6), y, p.getZ(i) * k)
  }
  return g
}
export function junta(gs: THREE.BufferGeometry[]) { const g = mergeGeometries(gs)!; gs.forEach(x => x.dispose()); return g }

/** Tecido com um contraluz suave no contorno, para o boneco se destacar do fundo. */
export interface Tintas { pele: { value: THREE.Color }; cabelo: { value: THREE.Color } }
export function tecido(t?: Tintas) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: t ? 0.58 : 0.78 })
  m.onBeforeCompile = s => {
    if (t) {
      Object.assign(s.uniforms, t)
      s.vertexShader = 'uniform vec3 pele, cabelo; varying vec3 vPelo; varying float vQual;\n' + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      { float q = vColor.r, sombra = 1. - vColor.g;
        // barba e sobrancelhas quase da cor da pele escurecem, para se verem
        float nota = mix(.5, 1., smoothstep(.12, .55, distance(sqrt(pele), sqrt(cabelo)))); if (q < -.5) vColor.rgb = sombra * (q > -1.5 ? pele : q > -2.5 ? pele * vec3(.93, .72, .72) : q > -3.5 ? pele * vec3(1.05, .58, .85) : q > -4.5 ? pele * vec3(1.08, .27, .42) : q > -5.5 ? cabelo : q > -6.5 ? cabelo * .75 * nota : q > -7.5 ? mix(pele, cabelo, .62) : cabelo * nota);
        vPelo = position; vQual = q < -7.5 ? 1. : q < -6.5 ? 2. : q < -4.5 && q > -5.5 ? 1. : q < -.5 && q > -1.5 ? 3. : 0.; }`)
    }
    // madeixas e brilho no cabelo, pontinhos no rapado e sombra debaixo do queixo
    if (t) s.fragmentShader = 'varying vec3 vPelo; varying float vQual;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 b = vPelo; float a = atan(b.z, b.x + .12);
        if (vQual > .5 && vQual < 1.5) { float m = sin(a * 34. + sin(b.y * 9.) * 1.6) * .5 + sin(a * 71. + b.y * 13.) * .28; diffuseColor.rgb *= .9 + .17 * m; diffuseColor.rgb += (diffuseColor.rgb * .55 + .05) * smoothstep(.09, .0, abs(b.y - .36 - .018 * m)) * smoothstep(.0, .25, b.x + .3); }
        else if (vQual > 1.5 && vQual < 2.5) { vec2 u = vec2(a * 26., b.y * 62.); u.x += mod(floor(u.y), 2.) * .5; diffuseColor.rgb *= mix(.8, 1.06, smoothstep(.18, .42, length(fract(u) - .5))); }
        else if (vQual > 2.5) diffuseColor.rgb *= mix(vec3(.8, .66, .68), vec3(1.), smoothstep(-.5, -.3, b.y)); }`)
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight += (diffuseColor.rgb * (.85 - .55 * dot(diffuseColor.rgb, vec3(.3, .6, .1))) + vec3(.2, .1, .24)) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.2);
      // os tons claros não rebentam debaixo dos focos: acima daqui a luz sobe devagar e a cor mantém-se
      { float forte = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (forte > .65) outgoingLight *= (.65 + (forte - .65) / (1. + (forte - .65) * .75)) / forte; }
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => (t ? 'tecido-cara' : 'tecido')
  return m
}
