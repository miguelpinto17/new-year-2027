import * as THREE from 'three'
import { Cavalo3D, modelos } from './cavalo'
import { sorteio } from './malha'
import { LARGURA, META, NEVOA, SOL, lugar, pista, type Pista3D } from './pista'

export interface Naipe { g: string; nome: string; cor: string; cavalo: string }
export interface Estado { fase: 'apostas' | 'corrida' | 'fim'; pos: number[]; feitos: number; passos: number; ritmo: number; recuou: number | null; vencedor: number | null }
export interface Opcoes { canvas: HTMLCanvasElement; naipes: readonly Naipe[]; /** cavalo visto de cima da sela; null é a transmissão da TV */ meu: number | null; chegada: number; /** perdido: o aparelho tirou-nos a placa gráfica (ecrã bloqueado, outra aplicação); senão, é lento demais */ lento: (perdido?: boolean) => void; pronto: () => void }

/** 60 km/h, a velocidade de um puro-sangue. */
const V = 16.6
/** metros que vale cada carta de avanço */
const CASA = 2.3
const FOCINHO = 1.8
const FAIXA = [-6.6, -4.5, -2.4, -0.3]
const NOME = 0.055

const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const suave = (a: number, b: number, x: number) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** metros percorridos ao fim de t segundos, com o arranque das boxes */
const andado = (t: number) => (t <= 0 ? 0 : V * (t - 1.5 * (1 - Math.exp(-t / 1.5))))

function placa(n: Naipe) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96
  const x = c.getContext('2d')!
  x.font = '46px Shrikhand, serif'
  const w = Math.min(370, x.measureText(n.cavalo).width + 104)
  x.fillStyle = n.cor; x.beginPath(); x.roundRect(192 - w / 2, 8, w, 66, 20); x.fill()
  x.beginPath(); x.moveTo(176, 72); x.lineTo(208, 72); x.lineTo(192, 94); x.fill()
  x.fillStyle = '#22062e'; x.textBaseline = 'middle'; x.fillText(n.cavalo, 192 - w / 2 + 66, 42)
  x.font = '46px "Segoe UI Symbol", "Apple Symbols", sans-serif'; x.fillText(n.g, 192 - w / 2 + 18, 43)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, fog: false, toneMapped: false, transparent: true }))
  s.center.set(0.5, 0); s.renderOrder = 10
  return s
}

/** Tufos de relva que acompanham a câmara: só existem onde se veem de perto. */
function tufos(n: number, lado: number) {
  const pos: number[] = [], nor: number[] = [], t: number[] = [], r = sorteio(11)
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.3, x = (r() - 0.5) * 0.11, z = (r() - 0.5) * 0.11, h = 0.05 + r() * 0.06, l = 0.006, dx = Math.cos(a) * l, dz = Math.sin(a) * l, cx = (r() - 0.5) * 0.06, cz = (r() - 0.5) * 0.06
    pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + cx, h, z + cz); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); t.push(0, 0, 1)
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('ponta', new THREE.Float32BufferAttribute(t, 1))
  const o = new Float32Array(n * 3); for (let i = 0; i < o.length; i++) o[i] = r()
  g.setAttribute('onde', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = n
  const u = { uCentro: { value: new THREE.Vector3() }, uLado: { value: lado } }
  const m = new THREE.MeshStandardMaterial({ color: '#46601a', roughness: 0.9, side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 onde; attribute float ponta; uniform vec3 uCentro; uniform float uLado; varying float vP; varying float vO;')
      .replace('#include <begin_vertex>', `vec2 c = mod(onde.xy * uLado - uCentro.xz, uLado) - .5 * uLado; float d = length(c) / (.5 * uLado);
      vec3 transformed = position * (1. - smoothstep(.55, 1., d)) * (.7 + onde.z * .7); transformed.xz += c + uCentro.xz; vP = ponta; vO = onde.z;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vP; varying float vO;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(.05,.095,.018), mix(vec3(.17,.26,.055), vec3(.28,.3,.1), vO * vO), vP);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
  }
  const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.receiveShadow = true
  return { malha: x, centro: u.uCentro.value }
}

/** Torrões de relva e terra atirados pelos cascos. */
class Torroes {
  malha: THREE.InstancedMesh
  private p: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; e: number }[]
  private i = 0
  private o = new THREE.Object3D()
  constructor(n: number) {
    this.malha = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#3b2b18', roughness: 1 }), n)
    this.malha.frustumCulled = false; this.malha.castShadow = false
    this.p = Array.from({ length: n }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, t: 9, e: 0 }))
    const c = new THREE.Color(); for (let k = 0; k < n; k++) this.malha.setColorAt(k, c.set(k % 3 ? '#ffffff' : '#9fc25a'))
  }
  solta(x: number, z: number, rumo: number, v: number, n: number) {
    for (let k = 0; k < n; k++) {
      const q = this.p[this.i = (this.i + 1) % this.p.length], a = rumo + Math.PI + (Math.random() - 0.5) * 0.9, f = 1 + Math.random() * 3.5
      Object.assign(q, { x: x + (Math.random() - 0.5) * 0.2, y: 0.05, z: z + (Math.random() - 0.5) * 0.2, vx: Math.cos(a) * f + Math.cos(rumo) * v * 0.35, vz: -Math.sin(a) * f - Math.sin(rumo) * v * 0.35, vy: 1.6 + Math.random() * 3, t: 0, e: 0.008 + Math.random() ** 3 * 0.034 })
    }
  }
  passo(dt: number) {
    this.p.forEach((q, i) => {
      if (q.t < 1.6) { q.t += dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.01) { q.y = 0.01; q.vx = q.vz = q.vy = 0 } }
      this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.t * 9 + i, q.t * 7, 0); this.o.scale.setScalar(q.t < 1.6 ? q.e : 0); this.o.updateMatrix(); this.malha.setMatrixAt(i, this.o.matrix)
    })
    this.malha.instanceMatrix.needsUpdate = true
  }
}

type Plano = 'arranque' | 'lateral' | 'frente' | 'heli' | 'rasteiro' | 'tele' | 'grua' | 'meta' | 'vencedor'
const PLANOS: [Plano, number][] = [['lateral', 7], ['heli', 6], ['frente', 6], ['rasteiro', 5], ['grua', 7], ['tele', 5]]

export class Corrida3D {
  private r: THREE.WebGLRenderer
  private cena = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(40, 1, 0.08, 1600)
  private sol = new THREE.DirectionalLight('#ffd3a0', 4.4)
  private pista!: Pista3D
  private cavalos: Cavalo3D[] = []
  private placas: THREE.Sprite[] = []
  private relva!: ReturnType<typeof tufos>
  private torroes!: Torroes
  private e: Estado
  private rel = 0
  /** segundos que faltam acertar com a TV; gastam-se a andar um pouco mais depressa ou devagar, nunca aos saltos */
  private desvio = 0
  private visto = -1
  private atraso = [0, 0, 0, 0]
  private velAtraso = [0, 0, 0, 0]
  private s = [0, 0, 0, 0]
  private quadro = 0
  private antes = 0
  private tempo = 0
  private depois = 0
  private taxa = 1
  private vivo = true
  private plano: Plano = 'arranque'
  private foco = new THREE.Vector3()
  private novoPlano = true
  private olhar = { x: 0, y: 0, ax: 0, ay: 0, preso: false }
  private medida = { n: 0, t: 0, escala: 1, maus: 0, passos: 0, inicio: 0 }
  private tira: (() => void)[] = []
  private o: Opcoes

  constructor(o: Opcoes, e: Estado) {
    this.o = o; this.e = e
    const tv = o.meu === null
    this.r = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: 'high-performance' })
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.3
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap
    this.cena.fog = new THREE.Fog(NEVOA, 60, 900)
    const m = tv ? 2048 : 1024, c = this.sol.shadow.camera, q = tv ? 17 : 11
    this.sol.castShadow = true; this.sol.shadow.mapSize.set(m, m); this.sol.shadow.bias = -0.0004; this.sol.shadow.normalBias = 0.02
    Object.assign(c, { left: -q, right: q, top: q, bottom: -q, near: 1, far: 90 })
    this.cena.add(this.sol, this.sol.target, new THREE.HemisphereLight('#bcd3ee', '#6b6a3a', 0.7))
    const perdeu = (ev: Event) => { ev.preventDefault(); o.lento(true) }
    o.canvas.addEventListener('webglcontextlost', perdeu); this.tira.push(() => o.canvas.removeEventListener('webglcontextlost', perdeu))
    if (!tv) this.dedo()
    void this.montar().catch(() => { if (this.vivo) o.lento() })
  }

  private async montar() {
    const { o } = this, tv = o.meu === null
    const [m] = await Promise.all([modelos(), document.fonts?.load('46px Shrikhand').catch(() => null)])
    if (!this.vivo) return
    this.pista = pista(!tv); this.cena.add(this.pista.grupo)
    const g = new THREE.PMREMGenerator(this.r), ceu = new THREE.Scene()
    const copia = this.pista.ceu.clone(); ceu.add(copia)
    const chao = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2).translate(0, -0.6, 0), new THREE.MeshBasicMaterial({ color: '#39431d' })); ceu.add(chao)
    this.cena.environment = g.fromScene(ceu, 0.02).texture; this.cena.environmentIntensity = 0.55; g.dispose()
    this.cavalos = o.naipes.map((n, i) => new Cavalo3D(m, n, i, tv || i === o.meu))
    this.cavalos.forEach(c => this.cena.add(c.grupo))
    this.placas = o.naipes.map(n => { const s = placa(n); this.cena.add(s); return s })
    this.relva = tufos(tv ? 9000 : 4500, tv ? 26 : 15); this.torroes = new Torroes(tv ? 220 : 110)
    this.cena.add(this.relva.malha, this.torroes.malha)
    this.acertar(true)
    this.medir()
    this.simular(0)
    this.filmar(0)
    await this.r.compileAsync(this.cena, this.cam)
    if (!this.vivo) return
    const ro = new ResizeObserver(() => this.medir()); ro.observe(o.canvas); this.tira.push(() => ro.disconnect())
    this.antes = performance.now()
    this.ciclo(this.antes)
    o.pronto()
  }

  estado(e: Estado) {
    const a = this.e
    this.e = e
    // da última carta à meta passa exatamente o tempo que a TV espera para anunciar o vencedor
    if (e.fase === 'fim' && a.fase === 'corrida') this.taxa = limita((this.total - this.rel) / (this.o.chegada / 1000), 0.7, 1.5)
    else if (e.fase !== 'fim') this.taxa = 1
    if (!this.cavalos.length) return
    if (e.recuou !== null && e.feitos !== a.feitos) this.cavalos[e.recuou].tropeco = 1
    this.acertar(e.feitos < a.feitos || (e.fase === 'apostas') !== (a.fase === 'apostas') || Math.abs(e.feitos - a.feitos) > 3)
  }

  /** O relógio da corrida segue as cartas que já saíram; se houver soluços na rede, acerta aos poucos. */
  private acertar(salta: boolean) {
    const { e } = this, certo = e.fase === 'apostas' ? 0 : (e.feitos * e.ritmo) / 1000
    if (salta) {
      this.total = this.previsto; this.rel = certo; this.desvio = 0; this.depois = 0; this.visto = e.feitos; this.plano = 'arranque'; this.novoPlano = true
      const l = Math.max(...e.pos); this.atraso = e.pos.map(p => (p - l) * CASA); this.velAtraso = [0, 0, 0, 0]
      if (e.fase === 'fim') this.rel = this.total
    } else if (e.feitos !== this.visto) { this.visto = e.feitos; this.desvio = limita(certo - this.rel, -1.5, 1.5) }
  }
  /** Se mudar o que falta correr, a meta ajusta-se devagar, sem saltos. */
  private total = 0
  private get previsto() { return (this.e.passos * this.e.ritmo + this.o.chegada) / 1000 }

  private medir() {
    const c = this.o.canvas, w = c.clientWidth || 2, h = c.clientHeight || 2
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5) * this.medida.escala)
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
    // ao alto, o cavalo sobe um pouco para se lhe ver o pescoço
    if (this.o.meu !== null && h > w) this.cam.setViewOffset(w, h, 0, h * 0.05, w, h); else this.cam.clearViewOffset()
  }
  /** Baixa a resolução, depois a relva e as sombras, e por fim desiste: mais vale a corrida simples do que aos solavancos. */
  private vigiar(dt: number) {
    const m = this.medida
    if (dt > 0.4) return
    m.n++; m.t += dt
    if (m.t < 0.8) return
    const media = m.t / m.n; m.n = m.t = 0
    // há telemóveis presos a 30 imagens por segundo para poupar bateria: se baixar a qualidade não adianta, repõe-se
    if (m.passos === 3 && media > m.inicio * 0.92 && media < 1 / 26) { m.passos = 9; m.escala = 1; this.relva.malha.visible = this.sol.castShadow = true; this.medir(); return }
    if (media > 1 / 50 && m.passos < 3) {
      if (!m.passos) m.inicio = media
      if (++m.passos === 2) this.relva.malha.visible = false
      m.escala = [1, 0.8, 0.8, 0.62][m.passos]; this.medir()
    } else if (media > 1 / 38 && m.escala > 0.5 && m.passos < 9) { m.escala = 0.5; this.medir() }
    else if (media > 1 / 26 && this.sol.castShadow) this.sol.castShadow = false
    else if (media > 1 / 14) { if (++m.maus >= 3) this.o.lento() } else m.maus = 0
  }

  private ciclo = (agora: number) => {
    if (!this.vivo) return
    this.quadro = requestAnimationFrame(this.ciclo)
    const real = (agora - this.antes) / 1000
    this.antes = agora
    if (document.hidden) return
    this.vigiar(real)
    let dt = Math.min(real, 0.1)
    // câmara lenta ao cruzar a meta
    if (this.e.fase === 'fim' && this.depois > 0 && this.depois < 1.1) dt *= 0.3
    this.simular(dt); this.filmar(dt); this.r.render(this.cena, this.cam)
  }

  /** Para o ensaio: avança e desenha um instante. */
  avancar(dt: number) { this.simular(dt); this.filmar(dt); this.r.render(this.cena, this.cam) }

  private simular(dt: number) {
    const { e } = this
    this.tempo += dt
    if (e.fase === 'corrida') this.total += (this.previsto - this.total) * (1 - Math.exp(-dt * 0.8))
    const { total } = this
    if (e.fase !== 'apostas') {
      if (this.rel < total) {
        // não passa muito à frente das cartas nem cruza a meta antes de haver vencedor
        // uma carta que tarde a chegar abranda-os aos poucos, em vez de os parar de repente
        const teto = Math.min(((e.feitos + 1) * e.ritmo) / 1000 + 1.6, total - 0.2)
        const acerto = e.fase === 'fim' ? 0 : dt * limita(this.desvio * 0.6, -0.12, 0.12)
        this.desvio -= acerto
        this.rel += (dt * this.taxa + acerto) * (e.fase === 'fim' ? 1 : limita((teto - this.rel) / 0.9, 0, 1))
        if (e.fase === 'fim') this.rel = Math.min(this.rel, total)
        if (e.fase === 'fim' && this.rel >= total) this.rel = total
      } else this.depois += dt
    }
    const v0 = e.fase === 'apostas' ? 0 : V * (1 - Math.exp(-this.rel / 1.5)), d = this.depois, trava = 5
    const extra = V * trava * (1 - Math.exp(-d / trava)), v = v0 * Math.exp(-d / trava)
    const frente = META - FOCINHO - andado(total) + andado(this.rel) + extra
    const l = Math.max(...e.pos)
    this.cavalos.forEach((c, i) => {
      const alvo = (e.pos[i] - l) * CASA - (e.fase === 'fim' && i !== e.vencedor ? 0.9 : 0)
      const a = (alvo - this.atraso[i]) * 2.6 - this.velAtraso[i] * 3.1
      this.velAtraso[i] += a * dt; this.atraso[i] += this.velAtraso[i] * dt
      const s = frente + this.atraso[i] + (v > 3 ? Math.sin(this.tempo * 0.7 + i * 2) * 0.12 * (1 - suave(total - 2, total, this.rel)) : 0)
      this.s[i] = s
      const lado = FAIXA[i] + Math.sin(this.tempo * 0.31 + i * 1.9) * 0.22 * suave(2, 5, this.rel), p = lugar(s, lado)
      const vi = Math.max(0, v + this.velAtraso[i]), antes = c.fase
      c.grupo.position.set(p.x, 0, p.z); c.grupo.rotation.set(0, p.rumo, 0)
      c.passo(dt, vi, this.tempo + i * 3)
      if (vi > 6) for (const [f, x, z] of [[0, 0, 0.15], [0.13, 0.05, -0.15], [0.36, 0.95, 0.15], [0.51, 1, -0.15]]) {
        if ((antes <= f && c.fase > f) || (antes > c.fase && (f >= antes || f < c.fase))) { const h = lugar(s + x - 0.5, lado + z); this.torroes.solta(h.x, h.z, p.rumo, vi, 3) }
      }
    })
    this.torroes.passo(dt)
    this.pista.tempo.value.set(this.tempo, suave(total - 12, total - 3, this.rel) * (e.fase === 'apostas' ? 0 : 1))
  }

  private ponto(s: number, lado: number, y: number, v = new THREE.Vector3()) { const p = lugar(s, lado); return v.set(p.x, y, p.z) }

  private filmar(dt: number) {
    const { e, cam } = this, meu = this.o.meu, treme = (f: number, k: number) => Math.sin(this.tempo * f) * k + Math.sin(this.tempo * f * 2.3 + 1) * k * 0.5
    const lider = Math.max(...this.s), fila = Math.min(...this.s), acabou = this.depois > 0
    let fov = 40
    const alvo = new THREE.Vector3()
    if (meu !== null) {
      const c = this.cavalos[meu], fim = suave(1.2, 2.6, this.depois), parado = e.fase === 'apostas' ? 1 : 0
      const f = Math.cos(2 * Math.PI * (c.fase - 0.5)) * c.forca
      const L = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(c.grupo.matrixWorld)
      c.grupo.updateMatrixWorld()
      const o = this.olhar
      if (!o.preso) { o.x *= Math.exp(-dt * 1.6); o.y *= Math.exp(-dt * 1.6) }
      const guina = o.x, sobe = o.y
      // cabeça do jóquei: sobe e desce com a passada, mas os olhos ficam presos ao fundo da pista
      const olho = L(0.43 + f * 0.05, 2.3 + (c.joquei.position.y + 0.07) * 1.1 + f * 0.015, treme(3.1, 0.012) * c.forca)
      const dist = 9
      alvo.copy(L(0.43 + Math.cos(guina) * dist, 2.3 - 3.7 + sobe * dist + f * 0.1, Math.sin(guina) * dist))
      fov = this.cam.aspect < 1 ? 74 : 58
      if (fim > 0 || parado) {
        const k = Math.max(fim, parado), a = 0.55 + this.depois * 0.12
        olho.lerp(L(1 + Math.cos(a) * 4.6, 1.75, Math.sin(a) * 4.6), k); alvo.lerp(L(0.5, 1.35, 0), k); fov += (50 - fov) * k
      }
      c.naSela(fim < 0.05 && !parado)
      cam.position.copy(olho); cam.up.set(0, 1, 0); cam.lookAt(alvo)
      cam.rotateZ(treme(2.2, 0.006) * c.forca - (lugar(this.s[meu], 0).rumo % Math.PI > 0.01 ? 0.03 : 0))
    } else {
      // realização: corta de plano em plano; na reta final fica na frente e depois na linha de meta
      const falta = this.total - this.rel
      let p: Plano
      if (e.fase === 'apostas' || this.rel < 5) p = 'arranque'
      else if (acabou && this.depois > 1.3) p = 'vencedor'
      else if (falta < 3.4) p = 'meta'
      else if (falta < 9) p = 'frente'
      else { let t = (this.rel - 5) % 36; p = 'lateral'; for (const [q, d] of PLANOS) { if (t < d) { p = q; break } t -= d } }
      if (p !== this.plano) { this.plano = p; this.novoPlano = true }
      const meio = Math.max(lider - 5, (lider + fila) / 2) + 0.4, larg = Math.min(18, lider - fila)
      const pos = cam.position
      switch (p) {
        case 'arranque': this.ponto(lider + 5.5 - this.rel * 0.9, 5.4, 1.5 + this.rel * 0.12, pos); this.ponto(meio, -3, 1.2, alvo); fov = 42; break
        case 'lateral': this.ponto(meio + 1.5 + treme(0.4, 0.8), 9.2, 1.9, pos); this.ponto(meio + 0.5, -3.4, 1.15, alvo); fov = 32 + larg * 1.5; break
        case 'heli': this.ponto(meio - 13, 11, 8, pos); this.ponto(meio + 3, -3, 0.8, alvo); fov = 34; break
        case 'frente': this.ponto(lider + 9.5, -1.4 + treme(0.3, 1.1), 1.55, pos); this.ponto(lider - 3, -3.4, 1.3, alvo); fov = 40; break
        case 'rasteiro': this.ponto(lider + 4.6, 3.4, 0.45, pos); this.ponto(lider - 1.6, -3, 1.3, alvo); fov = 50; break
        case 'grua': this.ponto(Math.max(fila, lider - 17) - 6.5, 1.6 + treme(0.25, 1.2), 3.3, pos); this.ponto(meio + 4, -3.4, 0.9, alvo); fov = 44; break
        case 'tele': this.ponto(lider + 58, 3, 3.4, pos); this.ponto(lider - 1, -3.2, 1.35, alvo); fov = 10; break
        case 'meta': this.ponto(META + 2.2, LARGURA / 2 - 1.2, 1.75, pos); this.ponto(Math.min(META + 0.5, Math.max(meio + 2, META - 16)), -3, 1.35, alvo); fov = 15 + 31 * suave(2.2, 0.3, falta); break
        case 'vencedor': { const w = e.vencedor ?? 0, a = this.depois * 0.13; this.ponto(this.s[w] + 4.6 * Math.cos(a), FAIXA[w] + 3.4 + 0.6 * Math.sin(a), 1.7, pos); this.ponto(this.s[w] + 0.4, FAIXA[w], 1.55, alvo); fov = 40 }
      }
      if (this.novoPlano || dt === 0) { this.foco.copy(alvo); this.novoPlano = false } else this.foco.lerp(alvo, 1 - Math.exp(-dt * (p === 'meta' ? 8 : 30)))
      cam.position.y += treme(7, 0.008)
      cam.lookAt(this.foco)
    }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix() }
    cam.updateMatrixWorld()
    this.relva.centro.copy(cam.position)
    const c = meu !== null ? this.ponto(this.s[meu] + 4, FAIXA[meu], 0) : this.ponto(this.plano === 'vencedor' ? this.s[e.vencedor ?? 0] : (lider + Math.max(fila, lider - 16)) / 2, -3, 0)
    this.sol.target.position.copy(c); this.sol.position.copy(c).addScaledVector(SOL, 45)
    const k = NOME * Math.tan((cam.fov * Math.PI) / 360) * 2
    this.placas.forEach((s, i) => {
      const p = this.cavalos[i].grupo.position
      s.position.set(p.x, 2.75, p.z); s.visible = e.fase !== 'apostas' && i !== meu && this.plano !== 'vencedor'
      const h = meu !== null ? k * 1.05 : k * 1.15
      s.scale.set(h * 4, h, 1)
      ;(s.material as THREE.SpriteMaterial).opacity = suave(1.5, 4, cam.position.distanceTo(p))
    })
  }

  /** Arrastar o dedo vira a cabeça; ao largar, volta a olhar em frente. */
  private dedo() {
    const c = this.o.canvas, o = this.olhar
    const baixo = (e: PointerEvent) => { o.preso = true; o.ax = e.clientX; o.ay = e.clientY; c.setPointerCapture(e.pointerId) }
    const mexe = (e: PointerEvent) => { if (!o.preso) return; o.x = limita(o.x - (e.clientX - o.ax) * 0.008, -2.7, 2.7); o.y = limita(o.y + (e.clientY - o.ay) * 0.003, -0.25, 0.45); o.ax = e.clientX; o.ay = e.clientY }
    const cima = () => { o.preso = false }
    c.addEventListener('pointerdown', baixo); c.addEventListener('pointermove', mexe); c.addEventListener('pointerup', cima); c.addEventListener('pointercancel', cima)
    this.tira.push(() => { c.removeEventListener('pointerdown', baixo); c.removeEventListener('pointermove', mexe); c.removeEventListener('pointerup', cima); c.removeEventListener('pointercancel', cima) })
  }

  fechar() {
    this.vivo = false
    cancelAnimationFrame(this.quadro)
    this.tira.forEach(f => f())
    this.cena.traverse(x => {
      const m = x as THREE.Mesh
      if (m.material) for (const k of [m.material].flat()) { const t = (k as THREE.MeshStandardMaterial).map; if (t) t.dispose(); k.dispose() }
      if (m.geometry) m.geometry.dispose()
    })
    this.cena.environment?.dispose()
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
