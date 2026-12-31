import * as THREE from 'three'

export const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const suave = (a: number, b: number, x: number) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const mistura = (a: number, b: number, t: number) => a + (b - a) * t

/** Quanto tempo passou desde o fotograma anterior, para o que se move por si. */
export const relogio = { dt: 0 }

export interface OpcoesPalco { canvas: HTMLCanvasElement; /** visto por quem está a jogar no telemóvel */ perto: boolean; lento: (perdido?: boolean) => void; pronto: () => void }

/** O que todas as cenas têm em comum: desenhar, medir o ecrã, baixar a qualidade quando o aparelho não aguenta e desistir a tempo. */
export abstract class Palco<E> {
  r: THREE.WebGLRenderer
  cena = new THREE.Scene()
  cam = new THREE.PerspectiveCamera(36, 1, 0.02, 300)
  e: E
  tempo = 0
  aspeto = 1
  protected tira: (() => void)[] = []
  /** no fim do jogo a imagem sobe esta parte do ecrã, para o resultado não tapar quem ganhou */
  protected sobeNoFim = 0.08
  private subiu = 0
  private vivo = true
  private feito = false
  private quadro = 0
  private antes = 0
  private medida = { n: 0, t: 0, escala: 1, maus: 0, /** fluidez antes de baixar a nitidez */ antes: 0, fixa: false }

  constructor(protected o: OpcoesPalco, e: E) {
    this.e = e
    const { canvas } = o
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap
    const perdeu = (ev: Event) => { ev.preventDefault(); if (this.vivo) o.lento(true) }
    canvas.addEventListener('webglcontextlost', perdeu); this.tira.push(() => canvas.removeEventListener('webglcontextlost', perdeu))
    void this.abrir().catch(() => { if (this.vivo) o.lento() })
  }
  protected abstract montar(): void | Promise<void>
  protected abstract passo(dt: number): void
  /** chamado sempre que chega um estado novo, com o anterior */
  protected mudou(_antes: E) { /* nem todas precisam */ }

  private async abrir() {
    await document.fonts?.load('46px Shrikhand').catch(() => null)
    if (!this.vivo) return
    await this.montar()
    if (!this.vivo) return
    this.feito = true
    this.medir(); this.passo(0)
    await this.r.compileAsync(this.cena, this.cam)
    if (!this.vivo) return
    // mudar o tamanho apaga a imagem: desenha-se logo outra vez, para não piscar
    const ro = new ResizeObserver(() => { this.medir(); this.r.render(this.cena, this.cam) }); ro.observe(this.o.canvas); this.tira.push(() => ro.disconnect())
    this.antes = performance.now()
    this.ciclo(this.antes)
    this.o.pronto()
  }
  estado(e: E) { const a = this.e; this.e = e; if (this.feito) this.mudou(a) }
  private medir() {
    const { canvas, perto } = this.o, w = canvas.clientWidth || 1, h = canvas.clientHeight || 1
    this.r.setPixelRatio(Math.min(devicePixelRatio, perto ? 2 : 1.5) * this.medida.escala)
    this.r.setSize(w, h, false)
    this.aspeto = this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
  }
  private vigiar(dt: number) {
    const m = this.medida
    if (dt > 0.4) return
    m.n++; m.t += dt
    if (m.t < 1.2) return
    const media = m.t / m.n; m.n = m.t = 0
    if (media > 1 / 38 && m.escala > 0.5 && !m.fixa) {
      // se já se baixou duas vezes e não se ganhou nada, o travão é outro (bateria fraca, ecrã a 30): volta a ficar nítido
      if (m.escala < 0.7 && media > m.antes * 0.93) { m.escala = 1; m.fixa = true } else { if (m.escala === 1) m.antes = media; m.escala = Math.max(0.5, m.escala * 0.8) }
      this.medir()
    }
    else if (media > 1 / 26 && this.r.shadowMap.enabled) { this.r.shadowMap.enabled = false; this.cena.traverse(x => { if (x instanceof THREE.Light) x.castShadow = false }) }
    else if (media > 1 / 14) { if (++m.maus >= 3) this.o.lento() } else m.maus = 0
  }
  private ciclo = (agora: number) => {
    if (!this.vivo) return
    this.quadro = requestAnimationFrame(this.ciclo)
    // o primeiro fotograma pode vir datado de antes do arranque: o tempo nunca anda para trás
    const real = Math.max(0, agora - this.antes) / 1000
    this.antes = agora
    if (document.hidden) return
    this.vigiar(real)
    this.avancar(Math.min(real, 0.1))
  }
  /** Avança e desenha um instante; o ensaio também a usa. */
  avancar(dt: number) { this.tempo += dt; relogio.dt = dt; this.passo(dt); this.subir(dt); this.r.render(this.cena, this.cam) }
  private subir(dt: number) {
    const alvo = (this.e as { fase?: string } | null)?.fase === 'fim' && !this.o.perto ? this.sobeNoFim : 0
    if (!alvo && !this.subiu) return
    this.subiu = Math.abs(alvo - this.subiu) < 0.0005 ? alvo : mistura(this.subiu, alvo, 1 - Math.exp(-dt * 2.4))
    const w = this.cam.aspect * 1000
    // a largura segue a proporção do ecrã, porque o setViewOffset volta a calculá-la
    if (this.subiu) this.cam.setViewOffset(w, 1000, 0, this.subiu * 1000, w, 1000); else this.cam.clearViewOffset()
  }
  parar() { cancelAnimationFrame(this.quadro); this.ciclo = () => {} }
  fechar() {
    this.vivo = false; cancelAnimationFrame(this.quadro)
    this.tira.forEach(f => f())
    this.cena.traverse(x => {
      const m = x as THREE.Mesh
      if (m.geometry && !m.geometry.userData.fica) m.geometry.dispose()
      for (const k of m.material ? [m.material].flat() : []) { for (const v of Object.values(k)) if (v instanceof THREE.Texture) v.dispose(); k.dispose() }
    })
    this.cena.environment?.dispose(); this.r.dispose(); this.r.forceContextLoss()
  }

  /** Aproxima a câmara até caber esta largura e esta altura à distância pedida, seja qual for o ecrã. */
  protected enquadrar(largura: number, altura: number, dist: number) {
    const t = Math.max(altura / 2 / dist, largura / 2 / dist / this.aspeto)
    const f = (2 * Math.atan(t) * 180) / Math.PI
    if (Math.abs(f - this.cam.fov) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix() }
  }
  protected foco(cor: string, forca: number, de: [number, number, number], para: [number, number, number], angulo: number, sombra = true) {
    const l = new THREE.SpotLight(cor, forca, 0, angulo, 0.7, 1.6)
    l.position.set(...de); l.target.position.set(...para)
    l.castShadow = sombra
    const m = this.o.perto ? 1024 : 2048
    l.shadow.mapSize.set(m, m); l.shadow.bias = -0.0003; l.shadow.normalBias = 0.004; l.shadow.radius = 4
    l.shadow.camera.near = 0.2; l.shadow.camera.far = 30
    this.cena.add(l, l.target)
    return l
  }
  /** Um bar à noite, só para os reflexos: painéis de luz quentes, rosa e ciano. */
  protected ambiente(forca = 0.6, fundo = '#120819') {
    const s = new THREE.Scene(); s.background = new THREE.Color(fundo)
    const p = (cor: string, i: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(i), side: THREE.DoubleSide }))
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
    }
    p('#ffd9a8', 9, 0, 6, 1, 4, 2); p('#ffb46a', 5, 5, 3, 3, 1.2, 4); p('#ff3f9b', 2, -6, 1.5, -1, 1.5, 4); p('#36c9ff', 4, 6, 1.5, -3, 1.2, 4); p('#ffe9cf', 5, -2, 3, 6, 3, 1); p('#7a4a24', 0.7, 0, -4, 0, 14, 14)
    const g = new THREE.PMREMGenerator(this.r)
    this.cena.environment = g.fromScene(s, 0.03).texture; this.cena.environmentIntensity = forca; g.dispose()
  }
}

export function tela(w: number, h: number, f: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  f(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
/** Tábuas de madeira envernizada, com veio e nós. */
export function madeira(claro: string, escuro: string, tabuas = 4) {
  return tela(1024, 1024, x => {
    x.fillStyle = claro; x.fillRect(0, 0, 1024, 1024)
    const h = 1024 / tabuas
    for (let t = 0; t < tabuas; t++) {
      x.save(); x.beginPath(); x.rect(0, t * h, 1024, h); x.clip()
      x.globalAlpha = 0.1 + 0.22 * Math.abs(Math.sin(t * 7.3)); x.fillStyle = escuro; x.fillRect(0, t * h, 1024, h)
      const f = 1 + t * 2.7
      for (let i = 0; i < 90; i++) {
        const y0 = t * h + (i / 90) * h * 1.2 - 10
        x.globalAlpha = 0.08 + 0.3 * Math.abs(Math.sin(i * 12.9 + t * 4)) ** 3; x.strokeStyle = escuro; x.lineWidth = 0.6 + 2.2 * Math.abs(Math.sin(i * 3.7 + t))
        x.beginPath()
        for (let q = 0; q <= 1024; q += 16) { const y = y0 + 9 * Math.sin(q * 0.0061 * Math.round(1 + (t % 3)) + f + i * 0.03) + 4 * Math.sin(q * 0.0184 + i * 0.21 + f); if (q) x.lineTo(q, y); else x.moveTo(q, y) }
        x.stroke()
      }
      x.restore(); x.globalAlpha = 0.75; x.fillStyle = '#120703'; x.fillRect(0, t * h - 1.5, 1024, 3)
    }
    x.globalAlpha = 1
  })
}
/** Luzes desfocadas ao fundo, como numa fotografia de noite. */
export function bokeh(n: number, larg: number, alt: number, z: number, y: number, cores = ['#ffb14a', '#ff4fa3', '#36c9ff', '#ffe39a', '#b06bff']) {
  const t = tela(128, 128, x => {
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.82, 'rgba(255,255,255,.62)'); g.addColorStop(0.93, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  })
  const g = new THREE.Group()
  for (let i = 0; i < n; i++) {
    const a = Math.abs(Math.sin(i * 91.7)), b = Math.abs(Math.sin(i * 47.3 + 1)), c = Math.abs(Math.sin(i * 23.1 + 2))
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: cores[i % cores.length], transparent: true, opacity: 0.2 + 0.5 * c, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    s.position.set((a - 0.5) * larg, y + (b - 0.5) * alt, z - c * 1.5); s.scale.setScalar((0.3 + b * 0.7) * larg * 0.062); g.add(s)
  }
  return g
}
export const torno = (pts: [number, number][], n = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n)
export function malha(g: THREE.BufferGeometry, m: THREE.Material, sombra = true) { const x = new THREE.Mesh(g, m); x.castShadow = sombra; x.receiveShadow = true; return x }
export const mat = (color: string, roughness = 0.6, metalness = 0, mais: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...mais })

/** Pedaços soltos: vidros, espuma, gotas. Caem, saltam no chão e desaparecem. */
export class Pedacos {
  malha: THREE.InstancedMesh
  private p: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; vida: number; e: number }[]
  private i = 0
  private o = new THREE.Object3D()
  constructor(private n: number, geo: THREE.BufferGeometry, m: THREE.Material, private chao: number, private g = 9.8, private salta = 0.3) {
    this.malha = new THREE.InstancedMesh(geo, m, n); this.malha.frustumCulled = false
    this.p = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 9, vida: 0, e: 0 }))
  }
  solta(x: number, y: number, z: number, v: [number, number, number], abre: number, e: number, vida = 1.6) {
    const q = this.p[this.i = (this.i + 1) % this.n], r = () => (Math.random() - 0.5) * 2 * abre
    Object.assign(q, { x, y, z, vx: v[0] + r(), vy: v[1] + r() * 0.6, vz: v[2] + r(), t: 0, vida: vida * (0.6 + Math.random() * 0.4), e: e * (0.4 + Math.random()) })
  }
  passo(dt: number) {
    this.p.forEach((q, i) => {
      if (q.t < q.vida) {
        q.t += dt; q.vy -= this.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt
        if (q.y < this.chao && q.vy < 0) { q.y = this.chao; q.vy *= -this.salta; q.vx *= 0.6; q.vz *= 0.6 }
      }
      this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.t * 9 + i, q.t * 7 + i * 2, 0)
      this.o.scale.setScalar(q.t < q.vida ? q.e * Math.min(1, (q.vida - q.t) * 5) : 0); this.o.updateMatrix(); this.malha.setMatrixAt(i, this.o.matrix)
    })
    this.malha.instanceMatrix.needsUpdate = true
  }
}
