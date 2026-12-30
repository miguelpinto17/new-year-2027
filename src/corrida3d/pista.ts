import * as THREE from 'three'
import { sorteio } from './malha'

/**
 * Pista de relva em forma de estádio: duas retas ligadas por curvas. A distância s é medida pelo meio, a partir do início da
 * reta da meta, e cresce no sentido da corrida; lado > 0 é para fora da pista.
 */
export const RETA = 420
export const RAIO = 105
const CURVA = Math.PI * RAIO
export const VOLTA = 2 * RETA + 2 * CURVA
export const META = 340
export const LARGURA = 20

export interface Lugar { x: number; z: number; rumo: number }
/** rumo é a rotação em y de quem corre (0 olha para +x). */
export function lugar(s: number, lado: number, o: Lugar = { x: 0, z: 0, rumo: 0 }): Lugar {
  s = ((s % VOLTA) + VOLTA) % VOLTA
  // corre-se com a cerca de dentro à esquerda: a bancada fica do lado de fora (+z) da reta da meta
  if (s < RETA) { o.x = s; o.z = lado; o.rumo = 0; return o }
  s -= RETA
  if (s < CURVA) { const a = s / RAIO; o.x = RETA + Math.sin(a) * (RAIO + lado); o.z = -RAIO + Math.cos(a) * (RAIO + lado); o.rumo = a; return o }
  s -= CURVA
  if (s < RETA) { o.x = RETA - s; o.z = -2 * RAIO - lado; o.rumo = Math.PI; return o }
  s -= RETA
  const a = s / RAIO
  o.x = -Math.sin(a) * (RAIO + lado); o.z = -RAIO - Math.cos(a) * (RAIO + lado); o.rumo = Math.PI + a
  return o
}

const RUIDO2 = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float r2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`

/** Faixa que acompanha a pista entre dois lados; uv = (s, lado) em metros. */
function fita(l0: number, l1: number, y0: number, y1: number, passo: number): THREE.BufferGeometry {
  const n = Math.ceil(VOLTA / passo), pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * VOLTA
    for (const [l, y] of [[l0, y0], [l1, y1]]) { const p = lugar(s === VOLTA ? 0 : s, l); pos.push(p.x, y, p.z); uv.push(s, l); const v = Math.hypot(l1 - l0, y1 - y0), a = -(y1 - y0) / v, q = p.rumo; nor.push(Math.sin(q) * a, Math.abs(l1 - l0) / v, Math.cos(q) * a) }
    if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

/** Relva com riscas do corte, manchas e terra pisada junto à cerca de dentro. */
function relva(corrida: boolean) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; varying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = uv; vMundo = (modelMatrix * vec4(position, 1.)).xyz;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vS; varying vec3 vMundo;${RUIDO2}`)
      .replace('#include <color_fragment>', `
      float d = length(vViewPosition); vec2 q = mat2(.829, .559, -.559, .829) * vMundo.xz;
      float perto = 1. - smoothstep(6., 45., d);
      float grao = r2(q * 38.) * .55 + r2(q * 95.) * .45, medio = r2(q * 5.), largo = r2(q * .22) * .6 + r2(q * .9) * .4;
      vec3 cor = mix(vec3(.075, .135, .028), vec3(.15, .21, .05), largo);
      cor = mix(cor, vec3(.2, .22, .075), smoothstep(.55, .9, medio) * .35);
      cor *= mix(1., .5 + .95 * grao, perto * .9);
      ${corrida ? `
      float risca = smoothstep(-.12, .12, sin(vS.x * 3.14159 / 9.)); cor *= mix(.86, 1.12, risca);
      float pisado = smoothstep(.5, .78, r2(vec2(vS.x * .35, vS.y * 1.2)) * .5 + r2(vec2(vS.x * 2.5, vS.y * 4.)) * .5) * (1. - smoothstep(-7., 7., vS.y));
      cor = mix(cor, vec3(.12, .082, .045) * (.6 + .8 * grao), pisado * .75);` : 'cor *= .82;'}
      diffuseColor.rgb = cor;`)
  }
  m.customProgramCacheKey = () => `relva${corrida}`
  return m
}

function ceu() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sol: { value: SOL } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sol; ${RUIDO2}
      float nuvem(vec2 p){ float a = .5, v = 0.; for (int i = 0; i < 5; i++) { v += a * r2(p); p = p * 2.07 + 3.1; a *= .5; } return v; }
      void main(){ vec3 n = normalize(d); float y = max(n.y, 0.), c = max(dot(n, normalize(sol)), 0.);
        vec3 alto = vec3(.07, .2, .5), baixo = vec3(.72, .62, .5); vec3 cor = mix(baixo, alto, pow(smoothstep(0., .62, y), .55));
        cor = mix(cor, vec3(1., .66, .34), pow(c, 5.) * .45 * (1. - y)); cor += vec3(1., .8, .55) * (pow(c, 60.) * .5 + pow(c, 900.) * 9.);
        if (n.y > .015) { vec2 p = n.xz / (n.y + .09) * .75; float k = nuvem(p + 4.), l = nuvem(p + 4. + normalize(sol.xz) * .12);
          float t = smoothstep(.54, .8, k) * smoothstep(.015, .16, n.y); vec3 luz = mix(vec3(.52, .47, .5), vec3(1.18, 1.02, .84), clamp(.55 + (k - l) * 3.2 + pow(c, 3.) * .3, 0., 1.)); cor = mix(cor, luz, t * .85); }
        gl_FragColor = vec4(cor, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const x = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m)
  x.frustumCulled = false; x.renderOrder = -1
  return x
}
export const SOL = new THREE.Vector3(-0.62, 0.42, 0.66).normalize()
export const NEVOA = '#c9b193'

const auxM = new THREE.Matrix4(), auxQ = new THREE.Quaternion(), auxE = new THREE.Euler(), auxP = new THREE.Vector3(), auxS = new THREE.Vector3()
const por = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry: number, sx = 1, sy = 1, sz = 1, rz = 0) => m.setMatrixAt(i, auxM.compose(auxP.set(x, y, z), auxQ.setFromEuler(auxE.set(0, ry, rz)), auxS.set(sx, sy, sz)))

/** Copa de folhas: cartões com folhagem recortada, iluminados como um volume redondo. */
function arvores(n: number, r: () => number, simples: boolean): THREE.Object3D[] {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!
  for (let i = 0; i < 520; i++) {
    const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 112, t = 0.55 + r() * 0.45
    x.fillStyle = `rgb(${112 * t},${146 * t},${58 * t})`; x.beginPath(); x.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 4 + r() * 8, 3 + r() * 4, r() * 3, 0, 7); x.fill()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const N = simples ? 16 : 34
  for (let i = 0; i < N; i++) {
    const a = i * 2.4, h = 1 - (2 * (i + 0.5)) / N, q = Math.sqrt(1 - h * h), o = new THREE.Vector3(Math.cos(a) * q * 0.72, h * 0.62, Math.sin(a) * q * 0.72)
    const e = new THREE.Euler(r() * 3, r() * 6, r() * 3), k = 0.5 + r() * 0.24
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = new THREE.Vector3(u * k, v * k, 0).applyEuler(e).add(o); pos.push(p.x, p.y, p.z); const w = p.clone().normalize(); nor.push(w.x, w.y, w.z); uv.push(u / 2 + 0.5, v / 2 + 0.5) }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: '#1c2a0e', emissiveIntensity: 0.5 })
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') }
  const copa = new THREE.InstancedMesh(g, mat, n), tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.3, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#4a3a2b', roughness: 1 }), n)
  const cor = new THREE.Color()
  for (let i = 0; i < n; i++) {
    let px = 0, pz = 0
    // à volta da pista por fora (menos na zona das bancadas) e alguns grupos lá dentro
    if (i % 5) { let s = r() * VOLTA; if (s > 90 && s < 400) s += 420; const p = lugar(s, 42 + r() * 90); px = p.x; pz = p.z } else { px = 40 + r() * 340; pz = -70 - r() * 80 }
    const k = 0.75 + r() * 0.75, h = 5.5 * k, larg = 4 * k
    por(copa, i, px, h + 2.2 * k, pz, r() * 6, larg, 5.4 * k, larg); por(tronco, i, px, 0, pz, 0, k * 1.3, h, k * 1.3)
    copa.setColorAt(i, cor.setHSL(0.2 + r() * 0.07, 0.3 + r() * 0.2, 0.62 + r() * 0.25))
  }
  copa.castShadow = tronco.castShadow = false
  return [copa, tronco]
}

/** Pessoas nas bancadas: silhuetas desenhadas, cada uma com as suas cores, que saltam no fim. */
function publico(n: number, r: () => number, tempo: { value: THREE.Vector2 }) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128
  const x = c.getContext('2d')!
  for (let k = 0; k < 4; k++) {
    const o = k * 64 + 32
    x.fillStyle = '#fff'
    x.beginPath(); x.roundRect(o - 13, 42, 26, 52, 9); x.fill()
    x.lineWidth = 8; x.lineCap = 'round'; x.strokeStyle = '#fff'
    x.beginPath(); if (k % 2) { x.moveTo(o - 11, 48); x.lineTo(o - 22, 16); x.moveTo(o + 11, 48); x.lineTo(o + 20, k === 1 ? 14 : 72) } else { x.moveTo(o - 13, 50); x.lineTo(o - 18, 82); x.moveTo(o + 13, 50); x.lineTo(o + 18, k ? 20 : 82) } x.stroke()
    x.fillStyle = '#2c2a33'; x.fillRect(o - 11, 90, 22, 38)
    x.fillStyle = ['#c99272', '#e0b090', '#8d5a3c', '#d8a585'][k]; x.beginPath(); x.ellipse(o, 28, 9, 11.5, 0, 0, 7); x.fill()
    x.fillStyle = ['#2a1a12', '#7a5328', '#120c0a', '#4a2c18'][k]; x.beginPath(); x.ellipse(o, 22, 10, 8.5, 0, Math.PI, 0); x.fill()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.PlaneGeometry(0.85, 1.75).translate(0, 0.87, 0)
  const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide })
  const p = new THREE.InstancedMesh(g, m, n), qual = new Float32Array(n)
  m.onBeforeCompile = s => {
    s.uniforms.uT = tempo
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float qual; uniform vec2 uT;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x + floor(qual * 4.)) / 4., uv.y);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += abs(sin(uT.x * (5. + fract(qual * 37.) * 4.) + qual * 40.)) * (.03 + uT.y * .3) * step(.35, fract(qual * 91.));')
  }
  for (let i = 0; i < n; i++) qual[i] = r()
  g.setAttribute('qual', new THREE.InstancedBufferAttribute(qual, 1))
  return p
}

function letreiro(texto: string, fundo: string, cor: string, w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d')!; x.fillStyle = fundo; x.fillRect(0, 0, w, h); x.fillStyle = cor; x.font = `${Math.round(h * 0.68)}px Shrikhand, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(texto, w / 2, h * 0.54, w * 0.94)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

export interface Pista3D { grupo: THREE.Group; ceu: THREE.Mesh; tempo: { value: THREE.Vector2 } }
export function pista(simples: boolean): Pista3D {
  const grupo = new THREE.Group(), r = sorteio(2027), tempo = { value: new THREE.Vector2() }
  const add = (g: THREE.BufferGeometry, m: THREE.Material, sombra = false, recebe = true) => { const x = new THREE.Mesh(g, m); x.castShadow = sombra; x.receiveShadow = recebe; grupo.add(x); return x }
  const base = new THREE.PlaneGeometry(2400, 2000).rotateX(-Math.PI / 2).translate(RETA / 2, -0.06, -RAIO)
  add(base, relva(false)); add(fita(-LARGURA / 2 - 1, LARGURA / 2 + 1, 0, 0, 5), relva(true))

  // cercas brancas de um lado e do outro
  const branco = new THREE.MeshStandardMaterial({ color: '#f2f1ec', roughness: 0.45 })
  const postes = Math.floor(VOLTA / (simples ? 5 : 2.5)), poste = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.04, 1.1, 6).translate(0, 0.55, 0), branco, postes * 2)
  for (const [k, l] of [-LARGURA / 2, LARGURA / 2].entries()) {
    for (let i = 0; i < postes; i++) { const p = lugar((i / postes) * VOLTA, l + (k ? 0.25 : -0.25)); por(poste, i + k * postes, p.x, 0, p.z, p.rumo) }
    const n = 420, forma: number[] = [], nor: number[] = [], idx: number[] = []
    for (let i = 0; i <= n; i++) for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2, p = lugar(((i % n) / n) * VOLTA, l + Math.cos(a) * 0.055), cs = Math.cos(a); forma.push(p.x, 1.1 + Math.sin(a) * 0.075, p.z); nor.push(Math.sin(p.rumo) * cs, Math.sin(a), Math.cos(p.rumo) * cs) }
    for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = i * 8 + j, b = i * 8 + ((j + 1) % 8); idx.push(a, a + 8, b, b, a + 8, b + 8) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(forma, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
    add(g, new THREE.MeshStandardMaterial({ color: '#f2f1ec', roughness: 0.4, side: THREE.DoubleSide }), !simples)
  }
  poste.castShadow = !simples; grupo.add(poste)

  // sebe aparada por dentro
  add(fita(-LARGURA / 2 - 3.2, -LARGURA / 2 - 2.2, 0.95, 0.95, 8), new THREE.MeshStandardMaterial({ color: '#5d8434', roughness: 1, side: THREE.DoubleSide }))
  add(fita(-LARGURA / 2 - 2.2, -LARGURA / 2 - 2.19, 0.95, 0, 8), new THREE.MeshStandardMaterial({ color: '#4f7430', emissive: '#16240c', roughness: 1, side: THREE.DoubleSide }))

  // caminho e bancadas ao longo da reta da meta
  const betao = new THREE.MeshStandardMaterial({ color: '#a79f94', roughness: 0.9 }), escuro = new THREE.MeshStandardMaterial({ color: '#4b4652', roughness: 0.7 })
  add(new THREE.BoxGeometry(330, 0.1, 9).translate(265, 0, LARGURA / 2 + 6), betao)
  const FILAS = 12, blocos = [[150, 84], [245, 84], [340, 84], [425, 64]]
  const lugares: [number, number, number][] = []
  for (const [cx, w] of blocos) {
    for (let f = 0; f < FILAS; f++) {
      const y = 1.2 + f * 0.62, z = LARGURA / 2 + 11 + f * 0.95
      add(new THREE.BoxGeometry(w, y, 0.95).translate(cx, y / 2, z), betao)
      for (let q = -w / 2 + 0.6; q < w / 2 - 0.4; q += simples ? 1.15 : 0.66) if (r() < 0.9) lugares.push([cx + q + (r() - 0.5) * 0.25, y, z + (r() - 0.5) * 0.2])
    }
    const zt = LARGURA / 2 + 11 + FILAS * 0.95
    add(new THREE.BoxGeometry(w, 15, 0.6).translate(cx, 7.5, zt + 0.6), escuro)
    const teto = add(new THREE.BoxGeometry(w + 3, 0.35, 15).rotateX(-0.1).translate(cx, 14.6, zt - 6), branco); teto.castShadow = !simples
    for (let q = -w / 2 + 2; q <= w / 2 - 1; q += 13) add(new THREE.CylinderGeometry(0.16, 0.16, 13, 8).translate(cx + q, 7.4, LARGURA / 2 + 13), branco)
    const faixa = add(new THREE.PlaneGeometry(w, 1.15).rotateY(Math.PI).translate(cx, 0.62, LARGURA / 2 + 10.45), new THREE.MeshStandardMaterial({ map: letreiro('GRANDE PRÉMIO DE ANO NOVO  2027', '#3a0a4d', '#ffe600', 2048, 64), roughness: 0.6 })); faixa.receiveShadow = false
  }
  // quem está de pé junto à cerca
  for (let i = 0; i < (simples ? 170 : 420); i++) lugares.push([110 + r() * 340, 0.06, LARGURA / 2 + 1.6 + r() * r() * 5])
  const gente = publico(lugares.length, r, tempo), cor = new THREE.Color()
  lugares.forEach(([x, y, z], i) => { por(gente, i, x, y, z, Math.PI + (r() - 0.5) * 0.5, 0.92 + r() * 0.16, 0.9 + r() * 0.2); gente.setColorAt(i, r() < 0.45 ? cor.setHSL(r(), 0.12, 0.35 + r() * 0.55) : cor.setHSL(r(), 0.65, 0.45 + r() * 0.2)) })
  gente.frustumCulled = false; grupo.add(gente)

  // meta: linha no chão, dois postes com alvo e pórtico
  add(new THREE.PlaneGeometry(0.5, LARGURA).rotateX(-Math.PI / 2).translate(META, 0.015, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }))
  for (const l of [-1, 1]) add(new THREE.CylinderGeometry(0.16, 0.16, 7.2, 12).translate(META, 3.6, l * (LARGURA / 2 + 0.7)), new THREE.MeshStandardMaterial({ color: '#d81b3a', roughness: 0.4 }), true)
  const portico = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, LARGURA + 1.4), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial(i < 2 ? { map: letreiro('META', '#d81b3a', '#ffffff', 1024, 96), roughness: 0.5 } : { color: '#d81b3a' })))
  portico.position.set(META, 6.6, 0); portico.castShadow = true; grupo.add(portico)

  for (const a of arvores(simples ? 110 : 300, r, simples)) grupo.add(a)
  // serras ao fundo
  for (const [d, h, c] of [[900, 60, '#8f8a86'], [700, 34, '#75795f']] as const) {
    const pos: number[] = [], idx: number[] = []; const f = r() * 9
    for (let i = 0; i <= 160; i++) { const a = (i / 160) * Math.PI * 2, y = h * (0.45 + 0.3 * Math.sin(a * 5 + f) + 0.18 * Math.sin(a * 11 + f * 2) + 0.07 * Math.sin(a * 31)); pos.push(210 + Math.cos(a) * d, -4, -105 + Math.sin(a) * d, 210 + Math.cos(a) * d, y, -105 + Math.sin(a) * d); if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
    grupo.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false })))
  }
  const c = ceu(); grupo.add(c)
  return { grupo, ceu: c, tempo }
}
