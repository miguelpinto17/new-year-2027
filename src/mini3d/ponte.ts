import * as THREE from 'three'
import { PARTE_MS, SALTO_S } from '../engine/grupo'
import { Boneco, CORES, type Gente } from './boneco'
import { clarao, degrade, rasto } from './cenario'
import { bokeh, limita, malha, mat, mistura, Palco, Pedacos, suave, tela, type OpcoesPalco } from './palco'

export interface EstadoPonte { fase: 'pronto' | 'escolha' | 'salto' | 'fim'; gente: Gente[]; n: number; vivos: string[]; escolhas: Record<string, 0 | 1>; parte: 0 | 1 | null; aguentou: boolean; fim: number | null }
const PASSO = 3, LADO = 1.2, VIDRO = 2.05, PASSOS = 14
/** A câmara olha para trás: o lado esquerdo do ecrã fica no x positivo. */
const xDe = (lado: 0 | 1) => (lado ? -LADO : LADO)

/** A cidade lá em baixo: prédios com janelas acesas, desenhadas no próprio material. */
function cidade() {
  const n = 230, m = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN2; varying float vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (instanceMatrix * vec4(position, 1.)).xyz; vN2 = normal; vI = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2];')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN2; varying float vI; float hz(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }').replace('#include <color_fragment>', `
      vec3 base = mix(vec3(.018, .008, .05), vec3(.07, .02, .13), smoothstep(-34., -6., vP.y));
      if (abs(vN2.y) < .5) { vec2 q = vec2((abs(vN2.x) > .5 ? vP.z : vP.x) / .5, vP.y / .7), c = floor(q), f = fract(q); float a = hz(c + floor(vI)); vec2 w = fwidth(q); float so = clamp(1.4 - max(w.x, w.y), 0., 1.);
        float j = step(.22, f.x) * step(f.x, .78) * step(.25, f.y) * step(f.y, .75); vec3 lz = a > .93 ? vec3(.2, .8, 1.) : a > .86 ? vec3(1., .3, .65) : vec3(1., .72, .36); base += lz * mix(.28, j, so) * step(.72, a) * (.1 + .3 * hz(c * 1.7)); base *= 1. - .35 * abs(vN2.x); }
      diffuseColor.rgb = base;`)
  }
  m.customProgramCacheKey = () => 'cidade'
  const g = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, n), o = new THREE.Object3D(); g.frustumCulled = false
  const r = (i: number) => { const x = Math.sin(i * 91.7 + 4.1) * 9283.3; return x - Math.floor(x) }
  for (let i = 0; i < n; i++) { const x = (r(i) - 0.5) * 84, z = -12 + r(i + 300) * 76, perto = Math.abs(x) < 14 && z < 20, alto = perto ? 5 + r(i + 600) * 6 : 9 + r(i + 600) ** 2 * 23 + Math.max(0, z - 20) * 0.12; o.position.set(x, -36 + alto / 2, z); o.scale.set(2.6 + r(i + 900) * 3, alto, 2.6 + r(i + 1200) * 3); o.updateMatrix(); g.setMatrixAt(i, o.matrix) }
  return g
}

/** Ponte de vidro por cima do escuro, com calhas de néon. As pessoas avançam na direção da câmara. */
export class Ponte3D extends Palco<EstadoPonte> {
  protected sobeNoFim = 0.02
  private gente = new Map<string, { b: Boneco; de: THREE.Vector3; em: THREE.Vector3; lugar: number; caiu: number; v: number }>()
  private vidros: { m: THREE.Mesh; aro: THREE.MeshStandardMaterial; racha: THREE.MeshBasicMaterial }[][] = []
  private cacos!: Pedacos
  private z = 0
  private partido = 0
  private abana = 0
  constructor(o: OpcoesPalco, e: EstadoPonte) { super(o, e) }

  protected montar() {
    this.cena.background = degrade(['#0a0118', '#1b0638', '#4a1050']); this.cena.fog = new THREE.Fog('#1b0638', 14, 48)
    this.ambiente(0.9, '#1c0630')
    const racha = tela(512, 512, x => {
      x.strokeStyle = '#fff'; x.lineCap = 'round'
      const ramo = (px: number, py: number, a: number, l: number, w: number) => { if (w < 0.6) return; let q = px, r = py; x.lineWidth = w; x.beginPath(); x.moveTo(q, r); for (let i = 0; i < 5; i++) { a += Math.sin(q * 3.1 + r * 1.7 + i) * 0.35; q += Math.cos(a) * l / 5; r += Math.sin(a) * l / 5; x.lineTo(q, r) } x.stroke(); ramo(q, r, a + 0.5, l * 0.6, w * 0.6); ramo(q, r, a - 0.6, l * 0.6, w * 0.6) }
      for (let i = 0; i < 9; i++) ramo(256, 256, (i / 9) * 6.283 + Math.sin(i * 5) * 0.2, 130, 5)
      for (const d of [44, 92]) { x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 18; i++) { const a = (i / 18) * 6.283, q = d * (0.85 + 0.25 * Math.abs(Math.sin(i * 7))); x.lineTo(256 + Math.cos(a) * q, 256 + Math.sin(a) * q) } x.stroke() }
    })
    const chapa = new THREE.BoxGeometry(VIDRO, 0.07, VIDRO), tampo = new THREE.PlaneGeometry(VIDRO, VIDRO).rotateX(-Math.PI / 2)
    const vidro = new THREE.MeshPhysicalMaterial({ color: '#38c4f0', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.34, envMapIntensity: 1.5, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, depthWrite: false })
    for (let k = 1; k <= PASSOS; k++) this.vidros.push(([0, 1] as const).map(l => {
      const m = new THREE.Mesh(chapa, vidro); m.position.set(xDe(l), -0.035, -k * PASSO); m.receiveShadow = true
      const aro = mat('#0b3a4a', 0.3, 0.2, { emissive: '#00d9ff', emissiveIntensity: 0.9 })
      for (const [w, d, x, z] of [[VIDRO, 0.05, 0, VIDRO / 2], [VIDRO, 0.05, 0, -VIDRO / 2], [0.05, VIDRO, VIDRO / 2, 0], [0.05, VIDRO, -VIDRO / 2, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, d), aro); b.position.set(x, 0, z); m.add(b) }
      const r = new THREE.MeshBasicMaterial({ map: racha, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), rm = new THREE.Mesh(tampo, r); rm.position.y = 0.045; m.add(rm)
      this.cena.add(m)
      return { m, aro, racha: r }
    }))
    const aco = mat('#5c2a78', 0.35, 0.6), neon = mat('#ff2f8d', 0.4, 0, { emissive: '#ff2f8d', emissiveIntensity: 2.2 }), comp = PASSO * PASSOS + 4
    for (const x of [-LADO * 2 - 0.1, 0, LADO * 2 + 0.1]) { const v = malha(new THREE.BoxGeometry(0.12, 0.22, comp), aco); v.position.set(x, -0.16, -comp / 2 + 2); const n = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, comp), neon); n.position.set(x, -0.03, -comp / 2 + 2); const r = rasto('#ff2f8d', comp, 0.75, 0.6); r.rotation.y = Math.PI / 2; r.position.set(x, 0.0, -comp / 2 + 2); this.cena.add(v, n, r) }
    const topo = tela(1024, 704, x => {
      x.fillStyle = '#3a1058'; x.fillRect(0, 0, 1024, 704); x.strokeStyle = 'rgba(12,2,20,.8)'; x.lineWidth = 5; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo((i * 1024) / 6, 0); x.lineTo((i * 1024) / 6, 704); x.stroke() } for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(0, i * 176); x.lineTo(1024, i * 176); x.stroke() }
      x.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 24; i++) x.fillRect(((i % 6) + 0.08) * 170.6, (Math.floor(i / 6) + 0.1) * 176, 9, 9)
      for (const y of [0, 652]) { x.save(); x.beginPath(); x.rect(0, y, 1024, 52); x.clip(); for (let i = -1; i < 22; i++) { x.fillStyle = i % 2 ? '#ffe600' : '#1c0528'; x.beginPath(); x.moveTo(i * 52, y + 52); x.lineTo(i * 52 + 52, y + 52); x.lineTo(i * 52 + 104, y); x.lineTo(i * 52 + 52, y); x.fill() } x.restore() }
    })
    const lados = mat('#4a0f66', 0.4, 0.4), base = malha(new THREE.BoxGeometry(6.4, 0.6, 4.4), [lados, lados, mat('#ffffff', 0.4, 0.2, { map: topo }), lados, lados, lados] as unknown as THREE.Material); base.position.set(0, -0.3, 0.9); this.cena.add(base)
    this.cacos = new Pedacos(260, new THREE.TetrahedronGeometry(1).scale(1, 0.25, 1), new THREE.MeshPhysicalMaterial({ color: '#c8f4ff', roughness: 0.05, transparent: true, opacity: 0.75, emissive: '#00d9ff', emissiveIntensity: 0.25 }), -30, 9.8, 0); this.cena.add(this.cacos.malha)
    const fundo = bokeh(40, 34, 16, 14, 0); fundo.children.forEach(s => { (s as THREE.Sprite).material.opacity *= 0.35 }); fundo.position.y = 3; const lua = clarao('#ffd9f2', 9, 0.5); lua.position.set(-13, 2, 34); fundo.add(cidade(), lua); this.cena.add(fundo); this.fundo = fundo
    this.luz = this.foco('#fff0dc', 190, [2, 8, -6], [0, 0, 0], 0.7); this.cena.add(new THREE.HemisphereLight('#cfe9ff', '#5a1478', 0.8))
    this.por()
  }
  private fundo!: THREE.Group
  private luz!: THREE.SpotLight
  /** Dentro de um vidro, cada um tem o seu canto, para ninguém tapar ninguém. */
  private canto(i: number, total: number) {
    const c = Math.ceil(Math.sqrt(total * 1.4)), l = Math.ceil(total / c), y = Math.floor(i / c), nesta = y === l - 1 ? total - y * c : c, d = Math.min(0.62, 1.75 / Math.max(1, c - 1))
    return { x: ((i % c) - (nesta - 1) / 2) * d + (y % 2 ? d * 0.22 : 0), z: (y - (l - 1) / 2) * Math.min(0.72, 1.6 / Math.max(1, l - 1)) }
  }
  private por() {
    for (const p of this.gente.values()) this.cena.remove(p.b.grupo)
    this.gente.clear()
    const { e } = this
    e.gente.forEach((g, i) => {
      const b = new Boneco(g, CORES[i % CORES.length], 0.23), n = e.gente.length, c = this.canto(i, n), vivo = e.vivos.includes(g.id)
      const k = e.fase === 'pronto' ? 0 : e.n - 1, em = new THREE.Vector3(c.x * (k ? 1.2 : 1.6), 0, k ? -k * PASSO + c.z : 0.2 + c.z)
      b.grupo.rotation.y = Math.PI / 2; b.grupo.position.copy(em); b.grupo.visible = vivo; b.nome.position.y = 1.42 + b.alto
      this.cena.add(b.grupo); this.gente.set(g.id, { b, de: em.clone(), em, lugar: i, caiu: vivo ? 0 : 1, v: 0 })
    })
    this.vidros.flat().forEach(v => { v.m.visible = true; v.racha.opacity = 0; v.aro.emissive.set('#00d9ff') })
    this.partido = 0; this.z = e.fase === 'pronto' ? 0 : -(e.n - 1) * PASSO
  }
  protected mudou(a: EstadoPonte) {
    const { e } = this
    if ((e.fase === 'pronto' && a.fase !== 'pronto') || e.gente.map(g => g.id).join() !== a.gente.map(g => g.id).join()) return this.por()
    if (e.fase === 'salto' && a.fase !== 'salto') {
      this.partido = 0
      for (const l of [0, 1] as const) {
        const ids = e.vivos.filter(id => e.escolhas[id] === l)
        ids.forEach((id, i) => { const p = this.gente.get(id); if (!p) return; const c = this.canto(i, ids.length); p.de.copy(p.em); p.em.set(xDe(l) + c.x * 0.95, 0, -e.n * PASSO + c.z) })
      }
    }
    if (e.fase !== 'salto') for (const [id, p] of this.gente) if (!e.vivos.includes(id) && !p.caiu) { p.caiu = 1; p.b.grupo.visible = false }
  }
  protected passo(dt: number) {
    const { e, tempo: T } = this, t = e.fase === 'salto' && e.fim !== null ? SALTO_S * 1000 - (e.fim - Date.now()) : e.fase === 'salto' ? 0 : -1
    const par = this.vidros[e.n - 1]
    if (t >= 0 && par) {
      const k = suave(900, PARTE_MS - 100, t)
      par.forEach((v, l) => {
        const cai = l === e.parte
        v.racha.opacity = t < PARTE_MS ? k * 0.85 : cai && !e.aguentou ? 0 : cai ? 0.9 : v.racha.opacity * Math.exp(-dt * 3)
        if (t < PARTE_MS) { v.aro.emissive.set(Math.sin(T * (8 + k * 26) + l * 3) > 0 ? '#ff8a00' : '#00d9ff'); v.m.position.y = -0.035 + Math.sin(T * 60 + l) * 0.008 * k }
        else { v.aro.emissive.set(cai && !e.aguentou ? '#ff2f4d' : '#b6f500'); v.m.position.y = -0.035 }
      })
      if (t >= PARTE_MS && !this.partido && e.parte !== null) {
        this.partido = e.n; this.abana = 1
        if (!e.aguentou) { const p = par[e.parte]; p.m.visible = false; for (let i = 0; i < 230; i++) this.cacos.solta(p.m.position.x + (Math.random() - 0.5) * VIDRO, 0, p.m.position.z + (Math.random() - 0.5) * VIDRO, [0, 0.8, 0], 1.5, 0.1, 2.2) }
      }
    } else if (e.fase === 'escolha' && par) par.forEach((v, l) => { v.aro.emissiveIntensity = 0.9 + 0.8 * Math.max(0, Math.sin(T * 4 + l * Math.PI)) })
    this.abana *= Math.exp(-dt * 5)
    for (const [id, p] of this.gente) {
      const { b } = p, vivo = e.vivos.includes(id)
      b.gira = 0
      if (e.fase === 'salto' && vivo) {
        const atraso = (p.lugar % 5) * 45, q = limita((t - 150 - atraso) / 560, 0, 1)
        const cai = !e.aguentou && e.escolhas[id] === e.parte && t > PARTE_MS
        if (cai) {
          p.v += 9.8 * dt; p.caiu = Math.max(p.caiu, 0.001); b.grupo.position.y -= p.v * dt
          b.pose({ be: 2.6 + Math.sin(T * 24) * 0.5, bd: 2.6 + Math.cos(T * 23) * 0.5, abre: -0.5, pe: Math.sin(T * 20) * 0.7, pd: -Math.sin(T * 20) * 0.7 }); b.humor = 'susto'; b.gira = Math.sin(T * 9 + p.lugar) * 0.7; b.nome.visible = b.grupo.position.y > -1.2
          if (b.grupo.position.y < -16) b.grupo.visible = false
        } else {
          b.grupo.position.set(mistura(p.de.x, p.em.x, q), Math.sin(q * Math.PI) * 0.75, mistura(p.de.z, p.em.z, q))
          if (q > 0 && q < 1) b.pose({ be: 2.2, bd: 2.2, abre: -0.4, pe: 0.7, pd: -0.5, inclina: 0.2 })
          else if (t > PARTE_MS + 500) b.festeja(T)
          else { const k = suave(900, PARTE_MS, t); b.pose({ be: 0.5 * k, bd: 0.5 * k, abre: 0.15 + 0.7 * k + Math.sin(T * 14 + p.lugar) * 0.12 * k, salta: 0 }); if (k > 0.25) b.humor = p.lugar % 3 ? 'susto' : 'esforco'; b.gira = Math.sin(T * 31 + p.lugar) * 0.05 * k }
        }
      } else if (vivo) { p.v = 0; b.grupo.position.copy(p.em); if (e.fase === 'fim') b.festeja(T); else b.parado(T + p.lugar) }
    }
    this.cacos.passo(dt)
    const alvoZ = e.fase === 'pronto' ? 0 : e.fase === 'fim' ? -e.n * PASSO : -(e.n - (t >= 0 ? 0.35 : 0.62)) * PASSO
    this.z += (alvoZ - this.z) * (1 - Math.exp(-dt * 2.2))
    const perto = e.fase === 'fim' && e.vivos.length < 4 ? 0.68 : 1
    this.enquadrar(6.6 * perto, 4.5 * perto, 7.6)
    this.cam.position.set(Math.sin(T * 0.3) * 0.5 + Math.sin(T * 47) * 0.05 * this.abana, 5.5 + Math.sin(T * 53) * 0.06 * this.abana, this.z - 5.7); this.cam.lookAt(0, 0.45, this.z)
    this.cam.updateMatrixWorld(); this.fundo.position.z = this.z
    this.luz.position.set(2.5, 8, this.z - 4); this.luz.target.position.set(0, 0, this.z)
    for (const p of this.gente.values()) if (p.b.grupo.visible) p.b.encara(this.cam)
  }
}
