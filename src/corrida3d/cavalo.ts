import * as THREE from 'three'
import { esqueleto, galopar, type Esqueleto } from './galope'
import { lerMalha, sorteio } from './malha'
import urlCavalo from './cavalo.bin?url'
import urlLonge from './cavaloLonge.bin?url'
import uCasaca from './joquei-casaca.bin?url'
import uCalcas from './joquei-calcas.bin?url'
import uBotas from './joquei-botas.bin?url'
import uPele from './joquei-pele.bin?url'
import uLuvas from './joquei-luvas.bin?url'
import uCapacete from './joquei-capacete.bin?url'

/** Pelagens verdadeiras: preto, alazão, palomino e ruço. Meias: dianteira esquerda, direita, traseira esquerda, direita. */
const PELAGENS = [
  { pelo: '#241a17', escuro: '#0d0a0a', crina: '#0a0808', meias: [0, 0, 0.3, 0], lista: 0.35, pontas: 0.7, rodado: 0 },
  { pelo: '#8a3f1c', escuro: '#54230f', crina: '#6b2c12', meias: [0.34, 0, 0.36, 0.3], lista: 1, pontas: 0.15, rodado: 0 },
  { pelo: '#c08a48', escuro: '#8c5c2a', crina: '#e6d5b0', meias: [0, 0.28, 0.32, 0.32], lista: 0.7, pontas: 0.1, rodado: 0.1 },
  { pelo: '#b9b6b1', escuro: '#59565a', crina: '#d3cfc9', meias: [0, 0, 0, 0], lista: 0, pontas: 0.75, rodado: 1 },
]

export interface Modelos { perto: THREE.BufferGeometry; longe: THREE.BufferGeometry; joquei: Record<string, THREE.BufferGeometry> }
let pedido: Promise<Modelos> | null = null
export function modelos(): Promise<Modelos> {
  return (pedido ??= Promise.all([urlCavalo, urlLonge, uCasaca, uCalcas, uBotas, uPele, uLuvas, uCapacete].map(lerMalha))
    .then(([perto, longe, casaca, calcas, botas, pele, luvas, capacete]) => ({ perto, longe, joquei: { casaca, calcas, botas, pele, luvas, capacete } }))
    .catch(e => { pedido = null; throw e }))
}

function manta(glifo: string, cor: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = '#f4efe8'; x.fillRect(0, 0, 256, 256)
  x.fillStyle = cor; x.fillRect(14, 14, 228, 228)
  x.fillStyle = '#1b0a26'; x.font = '190px "Segoe UI Symbol", "Apple Symbols", sans-serif'
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(glifo, 128, 140)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

const RUIDO = /* glsl */ `
float az(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float ruido(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(az(i),az(i+vec3(1,0,0)),f.x),mix(az(i+vec3(0,1,0)),az(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(az(i+vec3(0,0,1)),az(i+vec3(1,0,1)),f.x),mix(az(i+vec3(0,1,1)),az(i+vec3(1,1,1)),f.x),f.y),f.z); }
`

function pele(n: number, glifo: string, cor: string) {
  const p = PELAGENS[n]
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, side: THREE.DoubleSide })
  const u = {
    uPelo: { value: new THREE.Color(p.pelo) }, uEscuro: { value: new THREE.Color(p.escuro) }, uMeias: { value: new THREE.Vector4(...p.meias) },
    uLista: { value: p.lista }, uPontas: { value: p.pontas }, uRodado: { value: p.rodado }, uManta: { value: manta(glifo, cor) }, uCor: { value: new THREE.Color(cor) },
  }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float luz; varying vec3 vB; varying float vLuz;')
      .replace('#include <begin_vertex>', `vB = position; vLuz = luz; vec3 transformed = vec3(position);
        float pano = step(-.36, position.x) * step(position.x, .2) * step(1.1, position.y); transformed += normal.xyz * pano * .008;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vB; varying float vLuz; uniform vec3 uPelo, uEscuro, uCor; uniform vec4 uMeias; uniform float uLista, uPontas, uRodado; uniform sampler2D uManta;
      float gBrilho; float gSeco;
      ${RUIDO}
      float faixa(float a, float b, float x){ float w = fwidth(x) + .0008; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }`)
      .replace('#include <color_fragment>', `
      vec3 b = vB; float az_ = abs(b.z);
      float manchas = ruido(b * 7.) * .6 + ruido(b * 19.) * .4;
      float fio = ruido(vec3(b.x * 60., b.y * 160., b.z * 160.));
      vec3 cor = mix(uPelo, uEscuro, smoothstep(.45, .95, manchas) * .28);
      cor *= .9 + .2 * fio;
      // ventre e virilhas mais claros ou escuros, lombo mais carregado
      cor = mix(cor, uEscuro, smoothstep(1.42, 1.62, b.y) * step(b.x, .5) * .35);
      if (uRodado > 0.) { float r = ruido(b * 24.); float rod = smoothstep(.38, .72, r) * smoothstep(.8, 1.1, b.y) * step(b.x, .7);
        cor = mix(cor, mix(uEscuro, uPelo, .45), (1. - rod) * uRodado * .55 * smoothstep(.75, 1.15, b.y) * (1. - smoothstep(.55, 1.05, b.x))); }
      // extremidades escuras
      cor = mix(cor, uEscuro * .55, uPontas * (1. - smoothstep(.42, .82, b.y)));
      float focinho = 1. - smoothstep(.05, .2, distance(b.xy, vec2(1.78, 1.53)));
      cor = mix(cor, uEscuro * .5, focinho * .75);
      // lista na testa
      vec2 eixo = normalize(vec2(.3, -.255)); vec2 q = b.xy - vec2(1.42, 1.82);
      float ao = dot(q, eixo), perp = dot(q, vec2(-eixo.y, eixo.x));
      float lista = step(1.33, b.x) * smoothstep(.0, .02, perp) * (1. - smoothstep(.014, .02, az_ - .012 * sin(ao * 21.) )) * smoothstep(-.03, .0, ao) * (1. - smoothstep(.12 + uLista * .16, .14 + uLista * .2, ao));
      cor = mix(cor, vec3(.86, .83, .8), lista * step(.01, uLista));
      // meias brancas
      float alt = b.x > 0. ? (b.z > 0. ? uMeias.x : uMeias.y) : (b.z > 0. ? uMeias.z : uMeias.w);
      cor = mix(cor, vec3(.84, .81, .77), (1. - smoothstep(alt - .012, alt + .012, b.y + (manchas - .5) * .05)) * step(.01, alt));
      gBrilho = 1.; gSeco = .46 + .14 * fio;
      // cascos
      float inclina = b.y + (b.x > 0. ? (b.x - .505) : (b.x + .7)) * .28;
      float casco = 1. - smoothstep(.082, .088, inclina);
      cor = mix(cor, mix(vec3(.085, .07, .06), vec3(.2, .16, .12), ruido(vec3(b.x * 8., b.y * 90., b.z * 8.))), casco); gBrilho *= 1. - casco;
      // olhos, narinas e boca
      float olho = distance(vec3(b.xy, az_), vec3(1.5, 1.787, .082));
      cor = mix(cor, uEscuro * .35, 1. - smoothstep(.022, .036, olho));
      if (olho < .0215) { cor = vec3(.012, .007, .005); gSeco = .04; gBrilho = 0.; }
      float nar = distance(vec3(b.xy, az_) * vec3(1., .75, 1.), vec3(1.787, 1.56 * .75, .047));
      cor = mix(cor, vec3(.03, .012, .012), 1. - smoothstep(.012, .021, nar));
      float boca = abs(perp + .1 + .02 * smoothstep(.3, .42, ao)); cor *= 1. - .7 * (1. - smoothstep(.0015, .005, boca)) * smoothstep(.27, .3, ao);
      cor *= mix(.32, 1., smoothstep(.1, .95, vLuz));
      // cabeçada, focinheira e cilha
      float couro = 0.;
      if (b.x > 1.28 && b.y < 1.93) { couro = max(faixa(.222, .246, ao), faixa(-.075, -.055, ao + perp * .25)); couro = max(couro, faixa(-.012, .008, perp + .045) * step(-.06, ao) * step(ao, .34) * step(.02, az_)); }
      cor = mix(cor, vec3(.035, .02, .015), couro); gSeco = mix(gSeco, .35, couro); gBrilho *= 1. - couro;
      float cilha = faixa(.12, .19, b.x) * step(b.y, 1.2) * step(.8, b.y);
      cor = mix(cor, vec3(.88), cilha); gBrilho *= 1. - cilha;
      // manta com o naipe
      vec2 uvm = vec2((b.x + .36) / .56, (b.y - 1.1) / .4);
      if (uvm.x > 0. && uvm.x < 1. && uvm.y > 0.) {
        vec2 st = vec2(b.z > 0. ? uvm.x : 1. - uvm.x, min(uvm.y * .95, .93));
        cor = uvm.y > 1. ? uCor : texture2D(uManta, st).rgb; cor *= mix(.55, 1., vLuz) * (.93 + .07 * sin(b.x * 900.) * sin(b.y * 900.)); gSeco = .85; gBrilho = 0.;
        if (b.y > 1.44 && b.x > -.24 && b.x < .17) { cor = vec3(.03, .022, .02); gSeco = .4; }
      }
      diffuseColor.rgb = cor;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gSeco;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float h = fio * .0011 * gBrilho + manchas * .002 * gBrilho; vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
        vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - gr); }`)
      .replace('#include <opaque_fragment>', `{ float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += fr * gBrilho * (.05 + diffuseColor.rgb * .5) * .35 * vLuz; }
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'cavalo'
  return m
}

let fios: THREE.CanvasTexture | null = null
/** Madeixa desenhada fio a fio. */
function texturaFios() {
  if (fios) return fios
  const c = document.createElement('canvas'), r = sorteio(7)
  c.width = 128; c.height = 256
  const x = c.getContext('2d')!
  for (let i = 0; i < 90; i++) {
    const a = 8 + r() * 112, b = a + (r() - 0.5) * 34, fim = 110 + r() * 146, t = Math.round(120 + r() * 135)
    x.strokeStyle = `rgb(${t},${t},${t})`; x.lineWidth = 0.8 + r() * 1.8
    x.beginPath(); x.moveTo(a, -4); x.quadraticCurveTo(a + (r() - 0.5) * 18, fim * 0.5, b, fim); x.stroke()
  }
  fios = new THREE.CanvasTexture(c)
  fios.colorSpace = THREE.SRGBColorSpace; fios.anisotropy = 4
  return fios
}

/** Crina, topete e cauda: tiras com fios, presas aos ossos e sopradas pelo vento. */
function pelos(longe: boolean) {
  const r = sorteio(3), pos: number[] = [], uv: number[] = [], nor: number[] = [], si: number[] = [], sw: number[] = [], solto: number[] = [], idx: number[] = []
  const tira = (o: number[], dirs: (t: number) => number[], larg: number[], larg0: number, n: number, normal: number[], pele: [number, number][], leve: number) => {
    const base = pos.length / 3, f = r()
    for (let i = 0; i <= n; i++) {
      const t = i / n, d = dirs(t), w = larg0 * (1 - 0.35 * t)
      for (const s of [-1, 1]) {
        pos.push(o[0] + d[0] + larg[0] * w * s, o[1] + d[1] + larg[1] * w * s, o[2] + d[2] + larg[2] * w * s)
        uv.push(s * 0.5 + 0.5, 1 - t); nor.push(...normal); solto.push(t * leve, f)
        const [a, b] = [pele[0], pele[1] ?? [0, 0]]
        si.push(a[0], b[0], 0, 0); sw.push(a[1], b[1], 0, 0)
      }
      if (i) { const q = base + i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q) }
    }
  }
  const crista = (t: number): [number, number] => [1.36 - 0.8 * t, 1.945 - 0.375 * t - 0.03 * Math.sin(Math.PI * t)]
  const N = longe ? 34 : 230
  for (let i = 0; i < N; i++) {
    const t = i / N, [x, y] = crista(t), L = (0.2 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.2)) + r() * 0.05) * (1 - 0.3 * t), z = i % 8 === 0 ? -1 : 1
    const cam = t * 3.2, ossos: [number, number][] = t < 0.06 ? [[4, 1]] : t < 0.5 ? [[3, 1 - Math.max(0, cam - 1.1)], [2, Math.max(0, cam - 1.1)]] : [[2, Math.max(0, 1 - (t - 0.5) * 1.4)], [1, Math.min(1, (t - 0.5) * 1.4)]]
    const tras = 0.45 + r() * 0.4
    tira([x, y + 0.004, (r() - 0.5) * 0.02], k => [-L * tras * k, 0.022 * Math.sin(k * 2.6) - L * 0.85 * k * k, z * ((0.055 + 0.02 * t) * Math.sqrt(k) + (0.045 + 0.075 * t) * k)], [0.8, 0.42, 0], longe ? 0.045 : 0.017 + r() * 0.01, longe ? 2 : 5, [-0.1, 0.65, z * 0.75], ossos, 1)
  }
  for (let i = 0; i < (longe ? 4 : 14); i++) tira([1.375, 1.925, (i / 13 - 0.5) * 0.05], k => [0.05 * k + 0.02 * Math.sin(k * 3), 0.02 * Math.sin(k * 3) - 0.13 * k * k, (r() - 0.5) * 0.01], [0, 0, 1], 0.022, 3, [0.6, 0.6, 0], [[4, 1]], 0.5)
  const C = longe ? 16 : 60
  for (let i = 0; i < C; i++) {
    const a = r() * Math.PI * 2, e = 0.03 + r() * 0.03, L = 0.75 + r() * 0.3
    tira([-0.92 - r() * 0.03, 1.4 + Math.sin(a) * e * 0.6, Math.cos(a) * e], k => [-L * (0.72 * k + 0.1 * Math.sin(k * 3)), 0.1 * Math.sin(k * 2.4) - L * 0.62 * k * k, Math.cos(a) * 0.1 * k], [Math.sin(a) * 0.5, 0.5, Math.cos(a + 1)], longe ? 0.07 : 0.04, longe ? 4 : 9, [-0.3, 0.8, Math.cos(a) * 0.6], [[0, 1]], 2.4)
  }
  const g = new THREE.BufferGeometry()
  const a = (n: string, v: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, k))
  a('position', pos, 3); a('normal', nor, 3); a('uv', uv, 2); a('skinWeight', sw, 4); a('solto', solto, 2)
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(idx)
  return g
}
const pelosDe: Record<string, THREE.BufferGeometry> = {}

function materialPelos(cor: string, vento: { value: THREE.Vector2 }) {
  const m = new THREE.MeshStandardMaterial({ color: cor, map: texturaFios(), alphaMap: null, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.55, transparent: false })
  m.onBeforeCompile = s => {
    s.uniforms.uVento = vento
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 solto; uniform vec2 uVento; varying float vT;')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position); vT = solto.x;
      { float t = solto.x, f = solto.y * 6.283; float k = t * t;
        transformed.y += k * (.03 * sin(uVento.x * 9. + f * .5 - t * 3.) * uVento.y + .035 * uVento.y) ;
        transformed.z += k * .022 * sin(uVento.x * 11. + f - t * 4.) * (uVento.y + .15);
        transformed.x -= k * .05 * uVento.y * (1. + .4 * sin(uVento.x * 7. + f)); }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 1.1; diffuseColor.rgb *= mix(.75, 1.25, smoothstep(0., .5, vT));')
  }
  m.customProgramCacheKey = () => 'pelos'
  return m
}

/** Farda de corrida: casaca às cores do cavalo com mangas claras, dobras no tecido e óculos. */
function tecido(nome: string, cor: string, aspereza: number, n: number, sela: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza })
  const pinta = {
    casaca: `float manga = smoothstep(.155, .165, abs(b.z)) * step(.36, b.x) + step(.56, b.x); vec3 claro = vec3(.9, .88, .84);
      diffuseColor.rgb = mix(diffuseColor.rgb, claro, clamp(manga, 0., 1.));
      ${n % 2 ? 'diffuseColor.rgb = mix(diffuseColor.rgb, claro, faixa(.13, .23, b.x) * (1. - clamp(manga, 0., 1.)));' : 'diffuseColor.rgb = mix(diffuseColor.rgb, claro, faixa(-.055, .055, b.z) * (1. - clamp(manga, 0., 1.)));'}
      diffuseColor.rgb = mix(diffuseColor.rgb, uCor, faixa(1.95, 2.02, b.y) * manga);`,
    capacete: `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .88, .84), ${n % 2 ? 'faixa(-.03, .03, b.z)' : '0.'}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), step(b.y, 2.205));`,
    pele: 'if (b.x > .6) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .014, .018), faixa(2.195, 2.25, b.y)); } diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), step(b.y, 2.135) * step(b.x, .6));',
    calcas: 'diffuseColor.rgb *= .92 + .08 * smoothstep(.3, .7, ruido(b * 14.));',
  }[nome] ?? ''
  const corta = nome === 'casaca' ? 'if (uSela > .5 && vB.x < .6) discard;' : ''
  const dobras = nome === 'casaca' ? 0.012 : nome === 'calcas' ? 0.006 : 0
  m.onBeforeCompile = s => {
    s.uniforms.uCor = { value: new THREE.Color(cor) }; s.uniforms.uSela = sela
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float luz; varying vec3 vB; varying float vLuz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position; vLuz = luz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vB; varying float vLuz; uniform vec3 uCor; uniform float uSela; ${RUIDO}
      float faixa(float a, float b, float x){ float w = fwidth(x) + .0005; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${corta} vec3 b = vB; ${pinta} diffuseColor.rgb *= mix(.4, 1., vLuz); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float h = ${dobras.toFixed(4)} * (ruido(vec3(vB.x * 9., vB.y * 22., vB.z * 9.)) + .5 * ruido(vec3(vB.x * 30., vB.y * 38., vB.z * 24.))); vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - gr); }`)
  }
  m.customProgramCacheKey = () => `tecido-${nome}-${n % 2}`
  return m
}

export class Cavalo3D {
  grupo = new THREE.Group()
  joquei = new THREE.Group()
  esq: Esqueleto
  corpo: THREE.SkinnedMesh
  fase = Math.random()
  forca = 0
  tropeco = 0
  private vento = { value: new THREE.Vector2(0, 0) }
  private redeas: THREE.Mesh[] = []
  private sela = { value: 0 }

  constructor(m: Modelos, naipe: { g: string; cor: string }, n: number, perto: boolean) {
    this.esq = esqueleto()
    this.fase = (n * 0.27) % 1
    const caixa = new THREE.Sphere(new THREE.Vector3(0.3, 1.1, 0), 2.6)
    const geo = perto ? m.perto : m.longe
    geo.boundingSphere ??= caixa
    this.corpo = new THREE.SkinnedMesh(geo, pele(n, naipe.g, naipe.cor))
    this.corpo.add(this.esq.raiz)
    this.corpo.updateMatrixWorld(true)
    const sk = new THREE.Skeleton(this.esq.ossos)
    this.corpo.bind(sk, new THREE.Matrix4())
    const chave = perto ? 'perto' : 'longe'
    const pg = (pelosDe[chave] ??= pelos(!perto))
    pg.boundingSphere ??= caixa
    const pelo = new THREE.SkinnedMesh(pg, materialPelos(PELAGENS[n].crina, this.vento))
    pelo.bind(sk, new THREE.Matrix4())
    for (const x of [this.corpo, pelo]) { x.boundingSphere = caixa; x.castShadow = true; x.receiveShadow = true }
    const cores: Record<string, [string, number]> = { casaca: [naipe.cor, 0.42], calcas: ['#f3f0ea', 0.7], botas: ['#120d0c', 0.28], pele: ['#c58c6c', 0.65], luvas: ['#161214', 0.6], capacete: [naipe.cor, 0.3] }
    for (const [nome, g] of Object.entries(m.joquei)) {
      const x = new THREE.Mesh(g, tecido(nome, cores[nome][0], cores[nome][1], n, this.sela))
      x.castShadow = true; x.receiveShadow = true; x.name = nome
      this.joquei.add(x)
    }
    this.grupo.add(this.corpo, pelo, this.joquei)
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BufferGeometry(), idx: number[] = []
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(12 * 9), 3))
      for (let k = 0; k < 11; k++) for (let j = 0; j < 3; j++) { const a = k * 3 + j, b = k * 3 + ((j + 1) % 3); idx.push(a, a + 3, b, b, a + 3, b + 3) }
      g.setIndex(idx)
      const l = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#2b1a12', roughness: 0.5, side: THREE.DoubleSide }))
      l.frustumCulled = false; this.redeas.push(l); this.grupo.add(l)
    }
  }

  /** Visto da sela, só se veem as próprias mãos. */
  naSela(sim: boolean) {
    this.sela.value = sim ? 1 : 0
    this.joquei.children.forEach(x => { if (x.name !== 'casaca' && x.name !== 'luvas') x.visible = !sim })
  }

  /** v em m/s; a passada acompanha a velocidade para os cascos não patinarem. */
  passo(dt: number, v: number, tempo: number) {
    const alvo = Math.min(1, v / 11)
    this.forca += (alvo - this.forca) * Math.min(1, dt * 2.5)
    this.fase = (this.fase + dt * (0.9 + v * 0.082) * Math.min(1, v / 3)) % 1
    this.tropeco = Math.max(0, this.tropeco - dt * 1.4)
    const tr = Math.sin(Math.PI * Math.min(1, this.tropeco))
    galopar(this.esq, this.fase, this.forca, tr, tempo)
    this.vento.value.set(tempo, Math.min(1.1, v / 15))
    // o jóquei vai em pé nos estribos: o corpo quase não mexe, os braços seguem a boca do cavalo
    const c = Math.cos(2 * Math.PI * (this.fase - 0.5)) * this.forca, g = this.esq.por.garupa
    this.joquei.position.set(c * 0.035, (g.position.y - 1.3) * 0.75 + (1 - this.forca) * 0.02 - 0.07, 0)
    this.joquei.rotation.z = (g.rotation.z + this.esq.por.tronco.rotation.z) * 0.45 - c * 0.02
    const boca = new THREE.Vector3(), mao = new THREE.Vector3()
    this.grupo.updateMatrixWorld(true)
    this.redeas.forEach((l, i) => {
      const s = i ? -1 : 1, a = l.geometry.attributes.position as THREE.BufferAttribute
      boca.set(1.69 - 1.33, 1.55 - 1.83, 0.055 * s).applyMatrix4(this.esq.por.cabeca.matrixWorld); this.grupo.worldToLocal(boca)
      mao.set(0.83, 1.81, 0.07 * s).applyAxisAngle(new THREE.Vector3(0, 0, 1), this.joquei.rotation.z).add(this.joquei.position)
      const nn = l.geometry.attributes.normal as THREE.BufferAttribute
      for (let k = 0; k < 12; k++) { const t = k / 11, z = Math.sin(Math.PI * t); for (let j = 0; j < 3; j++) { const q = j * 2.094, y = Math.cos(q), w = Math.sin(q); a.setXYZ(k * 3 + j, mao.x + (boca.x - mao.x) * t, mao.y + (boca.y - mao.y) * t - 0.03 * z + y * 0.007, mao.z + (boca.z - mao.z) * t + 0.07 * s * z + w * 0.005); nn.setXYZ(k * 3 + j, 0, y, w) } }
      nn.needsUpdate = true
      a.needsUpdate = true
    })
  }
}
