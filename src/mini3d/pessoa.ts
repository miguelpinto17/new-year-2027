import * as THREE from 'three'
import { autocolante } from './boneco'
import type { Aspeto } from '../engine/aspeto'
import { Cabeca, tomDe } from './cabeca'
import { lerMalha } from '../corrida3d/malha'
import uCamisola from './pessoa-camisola.bin?url'
import uCalcoes from './pessoa-calcoes.bin?url'
import uPele from './pessoa-pele.bin?url'
import uCabelo from './pessoa-cabelo.bin?url'
import uMeias from './pessoa-meias.bin?url'
import uBotas from './pessoa-botas.bin?url'
import uLuvas from './pessoa-luvas.bin?url'

type Peca = 'camisola' | 'calcoes' | 'pele' | 'cabelo' | 'meias' | 'botas' | 'luvas'
export type Osso = 'quadril' | 'tronco' | 'cabeca' | 'bracoE' | 'anteE' | 'bracoD' | 'anteD' | 'coxaE' | 'pernaE' | 'peE' | 'coxaD' | 'pernaD' | 'peD'
let pedido: Promise<Record<Peca, THREE.BufferGeometry>> | null = null
export const pecas = () => (pedido ??= Promise.all([uCamisola, uCalcoes, uPele, uCabelo, uMeias, uBotas, uLuvas].map(lerMalha))
  .then(([camisola, calcoes, pele, cabelo, meias, botas, luvas]) => {
    const p = { camisola, calcoes, pele, cabelo, meias, botas, luvas }
    for (const g of Object.values(p)) g.userData.fica = true
    return p
  }).catch(e => { pedido = null; throw e }))

/** Onde cada osso começa, na pose em que a pessoa foi esculpida. A ordem é a dos ficheiros. */
const ESQ: [Osso, Osso | null, number, number, number][] = [
  ['quadril', null, 0, 0.96, 0], ['tronco', 'quadril', 0, 1.08, 0], ['cabeca', 'tronco', -0.01, 1.53, 0],
  ['bracoE', 'tronco', 0, 1.42, 0.185], ['anteE', 'bracoE', 0, 1.17, 0.29], ['bracoD', 'tronco', 0, 1.42, -0.185], ['anteD', 'bracoD', 0, 1.17, -0.29],
  ['coxaE', 'quadril', 0, 0.92, 0.09], ['pernaE', 'coxaE', 0.012, 0.5, 0.11], ['peE', 'pernaE', -0.005, 0.09, 0.115],
  ['coxaD', 'quadril', 0, 0.92, -0.09], ['pernaD', 'coxaD', 0.012, 0.5, -0.11], ['peD', 'pernaD', -0.005, 0.09, -0.115],
]
const GRAO = /* glsl */ `
float az(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float ruido(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(az(i),az(i+vec3(1,0,0)),f.x),mix(az(i+vec3(0,1,0)),az(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(az(i+vec3(0,0,1)),az(i+vec3(1,0,1)),f.x),mix(az(i+vec3(0,1,1)),az(i+vec3(1,1,1)),f.x),f.y),f.z); }`
/** Material das peças esculpidas: sombra própria, relevo do tecido ou da pele e pinturas à medida (b é a posição na escultura). */
export function materia(cor: string, roughness: number, relevo: number, escala: [number, number, number], pinta = '', estampa?: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness })
  if (estampa) m.addEventListener('dispose', () => estampa.dispose())
  m.onBeforeCompile = s => {
    if (estampa) s.uniforms.estampa = { value: estampa }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float luz; varying vec3 vB; varying float vLuz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position; vLuz = luz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; varying float vLuz; ${estampa ? 'uniform sampler2D estampa;' : ''} ${GRAO}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 b = vB; ${pinta} diffuseColor.rgb *= mix(.45, 1., vLuz); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 q = vB * vec3(${escala.map(x => x.toFixed(1)).join(',')}); float h = ${relevo.toFixed(5)} * (ruido(q) + .5 * ruido(q * 2.7)); vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - gr); }`)
  }
  m.customProgramCacheKey = () => `materia-${relevo}-${escala}-${pinta}`
  return m
}
const ESTAMPA = `
  { vec2 u = vec2((b.x > 0. ? -b.z : b.z), b.y - 1.27) / .27 + .5; vec4 t = texture2D(estampa, clamp(u, 0., 1.)); if (abs(u.x - .5) < .5 && abs(u.y - .5) < .5) diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb, smoothstep(.4, .6, t.a)); }`
export const PELES = ['#c98a66', '#a8694a']
const ROSTO = `
  // por baixo da camisola não há pele que espreite
  if (b.y > 1.25 && b.y < 1.43 && abs(b.z) > .1) discard;
  float olho = 0.; vec3 c = vec3(b.x, b.y, abs(b.z));
  if (b.x > .06) {
    float d = length((c.yz - vec2(1.694, .032)) / vec2(.0085, .0145));
    if (d < 1.) { olho = 1.; diffuseColor.rgb = vec3(.86, .84, .8); float i = length(c.yz - vec2(1.694, .031)); if (i < .0072) diffuseColor.rgb = vec3(.13, .07, .035); if (i < .0034) diffuseColor.rgb = vec3(.005); if (c.y > 1.7) diffuseColor.rgb *= .5; }
    float s = length((c.yz - vec2(1.721 - (c.z - .034) * .12, .034)) / vec2(.0052, .019)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .025, .015), 1. - smoothstep(.75, 1.1, s));
    float l = length((c.yz - vec2(1.628, 0.)) / vec2(.0085, .024)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.82, .5, .48), 1. - smoothstep(.7, 1.1, l));
    if (abs(c.y - 1.6285) < .0011 && c.z < .021) diffuseColor.rgb *= .35;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, .82, .8), .5 * (1. - smoothstep(.01, .03, length(c.yz - vec2(1.655, .045)))));
  }
  diffuseColor.rgb *= .94 + .12 * ruido(b * 60.);`

export class Pessoa {
  grupo = new THREE.Group()
  osso = {} as Record<Osso, THREE.Bone>
  /** com emoji, tem cara de boneco e o emoji estampado na camisola, à frente e atrás */
  cabeca: Cabeca | null = null
  private rest = {} as Record<Osso, THREE.Vector3>
  constructor(p: Record<Peca, THREE.BufferGeometry>, cor: string, qual: number, o: { luvas?: boolean; emoji?: string; aspeto?: Aspeto } = {}) {
    const abs = {} as Record<Osso, THREE.Vector3>
    for (const [n, pai, x, y, z] of ESQ) {
      const b = this.osso[n] = new THREE.Bone(); abs[n] = new THREE.Vector3(x, y, z)
      b.position.copy(abs[n]); if (pai) b.position.sub(abs[pai])
      this.rest[n] = b.position.clone(); (pai ? this.osso[pai] : this.grupo).add(b)
    }
    this.grupo.updateMatrixWorld(true)
    const esq = new THREE.Skeleton(ESQ.map(([n]) => this.osso[n]))
    const mats: Record<Peca, THREE.Material> = {
      camisola: materia(cor, 0.78, 0.01, [9, 15, 9], 'if (abs(b.z) > .2 && b.y < 1.275 || b.y > 1.485) diffuseColor.rgb = vec3(.92, .9, .88); if (abs(b.z) < .16 && fract(b.z * 14. + .5) < .16) diffuseColor.rgb *= .72;' + (o.emoji ? ESTAMPA : ''), o.emoji ? autocolante(o.emoji) : undefined),
      calcoes: materia('#ece8e4', 0.8, 0.012, [10, 16, 10], `if (abs(b.z) > .165) diffuseColor.rgb = vec3(${new THREE.Color(cor).toArray().map(x => x.toFixed(3)).join(',')});`),
      pele: materia(o.emoji ? tomDe(o.aspeto) : PELES[qual % 2], 0.55, 0.00025, [90, 90, 90], (o.emoji ? 'if (b.y > 1.53) discard;' : '') + ROSTO),
      cabelo: materia(qual % 2 ? '#120c0a' : '#3a2113', 0.62, 0.006, [30, 160, 160]),
      meias: materia(cor, 0.9, 0.002, [90, 160, 90], 'if (b.y > .4 && b.y < .43) diffuseColor.rgb = vec3(.92);'),
      botas: materia('#17151a', 0.35, 0.001, [40, 40, 40], 'if (b.y < .018) diffuseColor.rgb = vec3(.75);'),
      luvas: materia('#f3f1ea', 0.7, 0.002, [80, 80, 80], 'if (b.y > .915) diffuseColor.rgb = vec3(.06);'),
    }
    for (const n of Object.keys(p) as Peca[]) {
      if (n === 'luvas' && !o.luvas) { mats.luvas.dispose(); continue }
      if (n === 'cabelo' && o.emoji) { mats.cabelo.dispose(); continue }
      const m = new THREE.SkinnedMesh(p[n], mats[n])
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false
      this.grupo.add(m); m.bind(esq, new THREE.Matrix4())
    }
    if (o.emoji) { this.cabeca = new Cabeca(0.4, { aspeto: o.aspeto }); this.cabeca.malha.position.set(0.02, 0.19, 0); this.osso.cabeca.add(this.cabeca.malha) }
  }
  /** Ângulos em radianos: frente (para diante), lado (para fora) e giro. O que não vier volta ao repouso. */
  pose(p: Partial<Record<Osso, [number, number?, number?]>>, altura = 0) {
    for (const n of Object.keys(this.osso) as Osso[]) {
      const [f, l = 0, g = 0] = p[n] ?? [0], s = n.endsWith('D') ? -1 : 1
      this.osso[n].rotation.set(-s * l, s * g, f)
      this.osso[n].position.copy(this.rest[n])
    }
    this.osso.quadril.position.y += altura
  }
  /** Aponta o braço para um ponto do mundo. */
  aponta(n: 'bracoE' | 'bracoD', alvo: THREE.Vector3) {
    const b = this.osso[n], filho = n === 'bracoE' ? 'anteE' : 'anteD'
    b.rotation.set(0, 0, 0); this.grupo.updateWorldMatrix(true, true)
    const v = b.parent!.worldToLocal(alvo.clone()).sub(b.position).normalize()
    b.quaternion.setFromUnitVectors(this.rest[filho].clone().normalize(), v)
  }
}
