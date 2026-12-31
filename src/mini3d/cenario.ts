import * as THREE from 'three'
import { Pedacos, tela } from './palco'
import { junta } from './pecas'

const acaso = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
export const FESTA = ['#ffe600', '#00d9ff', '#ff2f8d', '#b6f500', '#ff8a00', '#b98aff']

/** Céu ou parede ao fundo, a escurecer para cima. */
export const degrade = (cores: string[]) => tela(8, 512, x => { const g = x.createLinearGradient(0, 0, 0, 512); cores.forEach((c, i) => g.addColorStop(i / (cores.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, 8, 512) })

/** Clarão à volta de uma luz. */
export function clarao(cor: string, tamanho: number, forca = 0.8) {
  const t = tela(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.42)'); g.addColorStop(0.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) })
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: cor, opacity: forca, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  s.scale.setScalar(tamanho)
  return s
}
/** Luz que uma fita de néon deixa no chão, ao longo do eixo x. */
export function rasto(cor: string, comprido: number, largo: number, forca = 0.5) {
  const t = tela(8, 128, x => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,.22)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.65, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 8, 128) })
  return new THREE.Mesh(new THREE.PlaneGeometry(comprido, largo).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, color: cor, opacity: forca, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
}

/** Projetores de discoteca a varrer o ar. */
export class Feixes {
  grupo = new THREE.Group()
  private p: { g: THREE.Group; m: THREE.ShaderMaterial; i: number }[] = []
  constructor(sitios: [number, number, number][], comprido: number, abre: number, cores = FESTA, private forca = 0.3) {
    const cone = new THREE.CylinderGeometry(0.06, abre, comprido, 28, 1, true).translate(0, -comprido / 2, 0), lata = new THREE.CylinderGeometry(0.16, 0.2, 0.42, 16).translate(0, 0.05, 0)
    const preto = new THREE.MeshStandardMaterial({ color: '#15101c', roughness: 0.4, metalness: 0.6 })
    sitios.forEach(([x, y, z], i) => {
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { cor: { value: new THREE.Color(cores[i % cores.length]) }, k: { value: forca } },
        vertexShader: 'varying float u; varying vec3 n, v; void main(){ u = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform vec3 cor; uniform float k; varying float u; varying vec3 n, v; void main(){ float f = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(cor, k * pow(u, 1.8) * pow(f, 2.)); }',
      })
      const g = new THREE.Group(); g.position.set(x, y, z)
      const luz = clarao(cores[i % cores.length], 1.1, 0.9); luz.position.y = -0.15
      g.add(new THREE.Mesh(cone, m), new THREE.Mesh(lata, preto), luz); this.grupo.add(g); this.p.push({ g, m, i })
    })
  }
  passo(t: number, vivo = 1) {
    for (const { g, m, i } of this.p) {
      g.rotation.set(0.35 * Math.sin(t * 0.5 + i * 1.9) + 0.25, 0, 0.55 * Math.sin(t * 0.7 + i * 1.3))
      m.uniforms.k.value = this.forca * (0.65 + 0.35 * Math.sin(t * 1.9 + i * 2.4)) * vivo
    }
  }
}

const PELES = ['#f0c09a', '#d99a6c', '#a5673f', '#6e4128', '#e6ad84'], CABELOS = ['#2a1712', '#4a2a18', '#120c12', '#8a5a2a', '#5a2030']
/** Público às escuras, a saltar. Poucas formas e muita gente. */
export class Plateia {
  malha: THREE.InstancedMesh
  private p: { x: number; y: number; z: number; f: number; e: number }[] = []
  private o = new THREE.Object3D()
  constructor(n: number, sitio: (i: number, a: number, b: number) => [number, number, number], tom = 0.5, olha = 0) {
    // 0 é roupa, que muda de cor; 1 é pele; 2 é cabelo; 3 é a barra de luz, que só alguns trazem
    const parte = (g: THREE.BufferGeometry, q: number) => { g.setAttribute('parte', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(q), 1)); g.deleteAttribute('uv'); return g }
    const osso = (a: [number, number, number], b: [number, number, number], r: number) => {
      const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length()
      return new THREE.CylinderGeometry(r * 0.85, r, l, 7, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...p.add(new THREE.Vector3(...b)).multiplyScalar(0.5).toArray())
    }
    const pessoa = junta([
      parte(new THREE.LatheGeometry([[0.17, 0], [0.19, 0.3], [0.25, 0.72], [0.23, 0.86], [0.1, 0.96], [0, 0.98]].map(([r, y]) => new THREE.Vector2(r, y)), 12).scale(1, 1, 0.7), 0),
      parte(new THREE.SphereGeometry(0.165, 12, 9).translate(0, 1.13, 0), 1), parte(new THREE.SphereGeometry(0.178, 12, 6, 0, Math.PI * 2, 0, 1.45).rotateX(-0.35).translate(0, 1.145, -0.005), 2),
      // braços no ar, com cotovelo e mão
      ...[-1, 1].flatMap(s => [parte(osso([s * 0.2, 0.82, 0], [s * 0.36, 1.06, 0.05], 0.066), 0), parte(osso([s * 0.36, 1.05, 0.05], [s * 0.3, 1.36, 0.09], 0.052), 1), parte(new THREE.SphereGeometry(0.062, 8, 6).translate(s * 0.3, 1.41, 0.1), 1)]),
      parte(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 7).rotateZ(-0.35).translate(0.37, 1.62, 0.1), 3),
    ])
    const m = new THREE.MeshStandardMaterial({ roughness: 0.75 }), cor = (h: string, k: number) => new THREE.Color(h).multiplyScalar(k)
    const lista = (f: (i: number) => THREE.Color) => new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => f(i).toArray()).flat()), 3)
    pessoa.setAttribute('pele', lista(i => cor(PELES[Math.floor(acaso(i + 31) * PELES.length)], tom * 1.25)))
    pessoa.setAttribute('cabelo', lista(i => cor(CABELOS[Math.floor(acaso(i + 63) * CABELOS.length)], tom)))
    pessoa.setAttribute('barra', lista(i => (acaso(i + 210) < 0.36 ? cor(FESTA[Math.floor(acaso(i + 5) * FESTA.length)], 1) : new THREE.Color(0, 0, 0))))
    m.onBeforeCompile = s => {
      s.vertexShader = 'attribute float parte; attribute vec3 pele, cabelo, barra; varying vec3 vBarra;\n' + s.vertexShader
        .replace('#include <color_vertex>', '#include <color_vertex>\nvBarra = parte > 2.5 ? barra : vec3(0.); vColor.rgb = parte > 2.5 ? vec3(0.) : parte > 1.5 ? cabelo : parte > .5 ? pele : vColor.rgb;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (parte > 2.5 && barra.r + barra.g + barra.b < .01) transformed = vec3(.3, 1.4, .1);')
      s.fragmentShader = 'varying vec3 vBarra;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vBarra * 1.5;')
    }
    m.customProgramCacheKey = () => 'plateia'
    this.malha = new THREE.InstancedMesh(pessoa, m, n); this.malha.frustumCulled = false
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      const [x, y, z] = sitio(i, acaso(i), acaso(i + 500))
      this.p.push({ x, y, z, f: acaso(i + 900) * 6.28, e: 0.88 + acaso(i + 77) * 0.28 }); this.malha.setColorAt(i, c.set(FESTA[Math.floor(acaso(i + 140) * FESTA.length)]).lerp(new THREE.Color('#5a1f86'), 0.42).multiplyScalar(tom))
    }
    this.o.rotation.y = olha; this.passo(0, 0)
  }
  /** animo: 0 parados, 1 aos saltos */
  passo(t: number, animo: number) {
    this.p.forEach((q, i) => {
      const s = Math.abs(Math.sin(t * 4.4 + q.f))
      this.o.position.set(q.x, q.y + s * 0.26 * animo, q.z); this.o.rotation.z = Math.sin(t * 2.1 + q.f) * 0.09; this.o.scale.set(q.e, q.e * (1 + 0.05 * s * animo), q.e); this.o.updateMatrix(); this.malha.setMatrixAt(i, this.o.matrix)
    })
    this.malha.instanceMatrix.needsUpdate = true
  }
}

/** Treliça de palco, ao longo do eixo x. */
export function trelica(comprido: number, lado = 0.34) {
  const gs: THREE.BufferGeometry[] = [], h = lado / 2, n = Math.round(comprido / (lado * 1.5))
  for (const [y, z] of [[-h, -h], [-h, h], [h, -h], [h, h]]) gs.push(new THREE.CylinderGeometry(0.03, 0.03, comprido, 8).rotateZ(Math.PI / 2).translate(0, y, z))
  for (let i = 0; i < n; i++) { const x = -comprido / 2 + ((i + 0.5) * comprido) / n, a = i % 2 ? 0.9 : -0.9; for (const z of [-h, h]) gs.push(new THREE.CylinderGeometry(0.016, 0.016, lado * 1.6, 6).rotateZ(a).translate(x, 0, z)); gs.push(new THREE.CylinderGeometry(0.016, 0.016, lado * 1.6, 6).rotateZ(a).rotateX(Math.PI / 2).translate(x, h, 0)) }
  const m = new THREE.Mesh(junta(gs), new THREE.MeshStandardMaterial({ color: '#b9b2c6', roughness: 0.3, metalness: 0.9 })); m.castShadow = false
  return m
}

/** Ecrã de LED com o ano novo e barras de som, feito de pontos de luz. */
export class Led {
  malha: THREE.Mesh
  private barras: THREE.InstancedMesh
  private o = new THREE.Object3D()
  grupo = new THREE.Group()
  constructor(private w: number, private h: number, texto = 'Feliz 2027') {
    const t = tela(2048, Math.round((2048 * h) / w), x => {
      const W = 2048, H = x.canvas.height, g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#5a0a6e'); g.addColorStop(0.5, '#a00a74'); g.addColorStop(1, '#3a1a9a'); x.fillStyle = g; x.fillRect(0, 0, W, H)
      x.save(); x.translate(W / 2, H * 0.62); for (let i = 0; i < 28; i++) { x.rotate(Math.PI / 14); x.fillStyle = i % 2 ? 'rgba(255,230,0,.13)' : 'rgba(0,217,255,.11)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, -150); x.lineTo(W, 150); x.fill() } x.restore()
      let f = H * 0.52; do x.font = `${f}px Shrikhand, serif`; while (x.measureText(texto).width > W * 0.86 && (f -= 4))
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2a0038'; x.fillText(texto, W / 2 + 9, H * 0.44 + 9); x.fillStyle = '#ffe600'; x.fillText(texto, W / 2, H * 0.44)
      x.fillStyle = 'rgba(12,2,20,.3)'; for (let i = 0; i < W; i += 11) x.fillRect(i, 0, 3, H); for (let j = 0; j < H; j += 11) x.fillRect(0, j, W, 3)
    })
    this.malha = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: '#ffffff', toneMapped: false, fog: false }))
    this.barras = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0.02), new THREE.MeshBasicMaterial({ color: '#00d9ff', transparent: true, opacity: 0.75, fog: false }), 40); this.barras.frustumCulled = false
    const moldura = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.2).translate(0, 0, -0.12), new THREE.MeshStandardMaterial({ color: '#15101c', roughness: 0.5, metalness: 0.5 }))
    this.grupo.add(moldura, this.malha, this.barras)
  }
  passo(t: number, vivo: number) {
    for (let i = 0; i < 40; i++) { const v = 0.05 + vivo * 0.26 * Math.abs(Math.sin(t * 5.1 + i * 0.7) * Math.sin(t * 3.3 + i * 1.9)); this.o.position.set(((i + 0.5) / 40 - 0.5) * this.w, -this.h / 2, 0); this.o.scale.set((this.w / 40) * 0.7, v * this.h, 1); this.o.updateMatrix(); this.barras.setMatrixAt(i, this.o.matrix) }
    this.barras.instanceMatrix.needsUpdate = true
  }
}

/** Papelinhos a cair, de várias cores. */
export function confetes(n: number, chao: number) {
  const p = new Pedacos(n, new THREE.PlaneGeometry(1, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.06 }), chao, 1.7, 0)
  const c = new THREE.Color(); for (let i = 0; i < n; i++) p.malha.setColorAt(i, c.set(FESTA[i % FESTA.length]))
  return p
}

/** Balcão de bar desfocado, como o fundo de uma fotografia: garrafas, luz por baixo das prateleiras e um néon. */
export function fundoBar(largo: number, alto: number) {
  const W = 420, H = Math.round((W * alto) / largo), p = document.createElement('canvas'); p.width = W; p.height = H
  const x = p.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a0820'); g.addColorStop(0.7, '#3b1430'); g.addColorStop(1, '#150616'); x.fillStyle = g; x.fillRect(0, 0, W, H)
  const vidro = ['#7a3f12', '#1f6b3a', '#b8791f', '#28507a', '#8a1f3a', '#c9b48a', '#3d2a66', '#a34a12'], linhas = 3, passo = (H * 0.72) / linhas
  for (let l = 0; l < linhas; l++) {
    const y = H * 0.1 + (l + 1) * passo, luz = x.createLinearGradient(0, y - passo * 0.95, 0, y); luz.addColorStop(0, 'rgba(255,150,60,0)'); luz.addColorStop(1, 'rgba(255,170,80,.75)'); x.fillStyle = luz; x.fillRect(0, y - passo * 0.95, W, passo * 0.95)
    for (let q = 4; q < W; ) {
      const i = q * 7 + l * 91, w = 7 + acaso(i) * 6, h = passo * (0.5 + acaso(i + 1) * 0.32); x.fillStyle = vidro[Math.floor(acaso(i + 2) * vidro.length)]
      x.beginPath(); x.roundRect(q, y - h * 0.66, w, h * 0.66, 2); x.fill(); x.fillRect(q + w * 0.32, y - h, w * 0.36, h * 0.4)
      x.fillStyle = 'rgba(255,240,210,.55)'; x.fillRect(q + w * 0.16, y - h * 0.6, 1.2, h * 0.5); x.fillStyle = 'rgba(255,240,215,.5)'; x.fillRect(q + 1, y - h * 0.42, w - 2, h * 0.16); q += w + 2 + acaso(i + 3) * 5
    }
    x.fillStyle = '#ffce8a'; x.fillRect(0, y, W, 1.6); x.fillStyle = '#2a1016'; x.fillRect(0, y + 1.6, W, 4)
  }
  x.font = `${H * 0.26}px Shrikhand, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'
  for (const [f, c] of [[16, '#ff2f8d'], [7, '#ff5fae'], [0, '#ffe3f1']] as const) { x.shadowColor = '#ff2f8d'; x.shadowBlur = f; x.fillStyle = c; x.globalAlpha = f ? 0.55 : 1; x.fillText('2027', W * 0.5, H * 0.3) }
  // encolher e voltar a esticar desfoca, também nos telemóveis que não sabem desfocar
  const t = tela(1024, Math.round((1024 * H) / W), y => {
    const m = document.createElement('canvas'); m.width = W / 3; m.height = H / 3; const q = m.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(p, 0, 0, m.width, m.height)
    y.imageSmoothingEnabled = true; y.imageSmoothingQuality = 'high'; y.drawImage(m, 0, 0, y.canvas.width, y.canvas.height)
    const s = y.createRadialGradient(512, y.canvas.height / 2, 120, 512, y.canvas.height / 2, 620); s.addColorStop(0, 'rgba(10,2,14,.1)'); s.addColorStop(1, 'rgba(10,2,14,.82)'); y.fillStyle = s; y.fillRect(0, 0, 1024, y.canvas.height)
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(largo, alto), new THREE.MeshBasicMaterial({ map: t, color: '#c4bcc4', fog: false }))
}
