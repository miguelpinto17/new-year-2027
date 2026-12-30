import * as THREE from 'three'
import type { EstadoMini, OpcoesMini } from './estado'
import { limita, malha, mat, mistura, Palco, suave, tela } from './palco'
import { pecas, Pessoa } from './pessoa'

const BALIZA = 11, LARG = 7.32, ALT = 2.44, RB = 0.11, CHUTO = 1.05, VOO = 0.42
type Lance = { quem: 0 | 1; r: number; d: number; golo: boolean }
const acaso = (n: number) => { const x = Math.sin(n * 127.1 + 3) * 43758.5; return x - Math.floor(x) }

export class Penaltis3D extends Palco<EstadoMini> {
  private bola!: THREE.Mesh
  private p: [Pessoa, Pessoa][] = []
  private rede: { m: THREE.Mesh; base: Float32Array }[] = []
  private t = 99
  private lance: Lance | null = null
  private n = 0
  private olha = new THREE.Vector3(0, 1.1, -BALIZA)
  private giro = 0
  private op: OpcoesMini
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  protected async montar() {
    const { op } = this, p = await pecas()
    this.cena.background = new THREE.Color('#141a48'); this.cena.fog = new THREE.Fog('#0b1030', 30, 95); this.ambiente(0.45, '#0a1030')
    const relva = tela(1024, 1024, x => {
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#2f7a2c' : '#266a26'; x.fillRect(0, i * 128, 1024, 128) }
      for (let i = 0; i < 60000; i++) { x.globalAlpha = 0.12; x.fillStyle = i % 2 ? '#a6e06a' : '#06280a'; x.fillRect((i * 7919) % 1024, (i * 104729) % 1021, 1.5, 4) }
      x.globalAlpha = 1
    })
    relva.wrapS = relva.wrapT = THREE.RepeatWrapping; relva.repeat.set(5, 5)
    const chao = malha(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), mat('#ffffff', 0.95, 0, { map: relva }), false); this.cena.add(chao)
    const cal = mat('#f4f6f2', 0.9, 0, { polygonOffset: true, polygonOffsetFactor: -2 })
    const risca = (x: number, z: number, w: number, d: number) => { const m = malha(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), cal, false); m.position.set(x, 0.006, z); this.cena.add(m) }
    risca(0, -BALIZA, 60, 0.12); risca(0, -BALIZA + 5.5, 18.3, 0.12); risca(-9.15, -BALIZA + 2.75, 0.12, 5.5); risca(9.15, -BALIZA + 2.75, 0.12, 5.5); risca(0, 5.5, 40.3, 0.12)
    const marca = malha(new THREE.CircleGeometry(0.12, 24).rotateX(-Math.PI / 2), cal, false); marca.position.y = 0.007; this.cena.add(marca)
    this.estadio(); this.baliza()
    this.bola = malha(this.geoBola(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.5 })); this.cena.add(this.bola)
    // cada um tem a sua versão de marcador e de guarda-redes, sempre com a mesma cor
    this.p = op.cores.map((c, i) => [new Pessoa(p, c, i, { emoji: op.gente?.[i]?.avatar, aspeto: op.gente?.[i]?.aspeto }), new Pessoa(p, c, i, { luvas: true, emoji: op.gente?.[i]?.avatar, aspeto: op.gente?.[i]?.aspeto })] as [Pessoa, Pessoa])
    this.p.flat().forEach(x => this.cena.add(x.grupo))
    const sol = new THREE.DirectionalLight('#eaf1ff', 3.2); sol.position.set(9, 17, 8); sol.target.position.set(0, 0, -5); sol.castShadow = true
    sol.shadow.mapSize.set(op.perto ? 1024 : 2048, op.perto ? 1024 : 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02
    Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 10, bottom: -9, near: 1, far: 45 })
    const contra = new THREE.DirectionalLight('#dfe8ff', 3); contra.position.set(-12, 14, -22)
    this.cena.add(sol, sol.target, contra, new THREE.HemisphereLight('#9db4ff', '#1d3a18', 0.7))
    this.n = this.e.pen?.n ?? 0
  }
  private geoBola() {
    const g = new THREE.IcosahedronGeometry(RB, 14), v = new THREE.Vector3(), cor = new Float32Array(g.attributes.position.count * 3)
    const c: THREE.Vector3[] = [], f = (1 + Math.sqrt(5)) / 2
    for (const a of [-1, 1]) for (const b of [-f, f]) c.push(new THREE.Vector3(0, a, b), new THREE.Vector3(a, b, 0), new THREE.Vector3(b, 0, a))
    c.forEach(x => x.normalize())
    for (let i = 0; i < cor.length / 3; i++) { v.fromBufferAttribute(g.attributes.position, i).normalize(); const k = Math.max(...c.map(x => x.dot(v))), q = k > 0.936 ? 0.03 : 0.93; cor.fill(q, i * 3, i * 3 + 3) }
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3)); g.computeVertexNormals()
    return g
  }
  private estadio() {
    const cores = ['#ffffff', '#ff8a00', '#00d9ff', '#ffe600', '#e00a74', '#8d97c4', '#39406b', '#262c52']
    const gente = tela(2048, 512, x => {
      x.fillStyle = '#0a0e26'; x.fillRect(0, 0, 2048, 512)
      for (let l = 0; l < 22; l++) for (let c = 0; c < 150; c++) {
        const a = acaso(l * 151 + c), X = c * 13.7 + (l % 2) * 6, Y = 20 + l * 22
        if (a < 0.1) continue
        x.fillStyle = cores[Math.floor(a * 977) % cores.length]; x.globalAlpha = 0.55 + 0.35 * acaso(a * 99); x.beginPath(); x.roundRect(X, Y + 7, 10, 15, 4); x.fill()
        x.fillStyle = a > 0.5 ? '#c08a68' : '#8a5a40'; x.beginPath(); x.arc(X + 5, Y + 3, 4.2, 0, 7); x.fill()
      }
    })
    const b = (x: number, z: number, ry: number, w: number) => {
      const t = gente.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(w / 42, 1); t.needsUpdate = true
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 11), new THREE.MeshBasicMaterial({ map: t, color: '#c3c8e6' })); m.position.set(x, 6.2, z); m.rotation.set(-0.42, ry, 0, 'YXZ'); this.cena.add(m)
      const an = tela(1024, 64, q => { q.fillStyle = '#e00a74'; q.fillRect(0, 0, 1024, 64); q.fillStyle = '#ffe600'; q.font = '44px Shrikhand, serif'; q.textBaseline = 'middle'; for (let i = 0; i < 3; i++) q.fillText('Feliz 2027', 40 + i * 340, 34) })
      an.wrapS = THREE.RepeatWrapping; an.repeat.set(w / 16, 1)
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.95), new THREE.MeshBasicMaterial({ map: an, color: '#d8d8d8' })), f = new THREE.Vector3(0, 0, 3).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); p.position.set(x + f.x, 0.48, z + f.z); p.rotation.y = ry; this.cena.add(p)
    }
    b(0, -BALIZA - 11, 0, 60); b(-27, 0, Math.PI / 2, 60); b(27, 0, -Math.PI / 2, 60); b(0, 34, Math.PI, 60)
    const luz = tela(128, 128, x => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(0.18, 'rgba(230,240,255,.75)'); g.addColorStop(1, 'rgba(140,170,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) })
    for (const [x, z] of [[-19, -27], [19, -27], [-24, 24], [24, 24]]) for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: luz, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.position.set(x + ((i % 3) - 1) * 1.5, 16 + Math.floor(i / 3) * 1.4, z); s.scale.setScalar(5); this.cena.add(s)
    }
  }
  private baliza() {
    const ferro = mat('#f7f8fa', 0.3, 0.1), g = new THREE.Group(); g.position.z = -BALIZA
    const poste = (a: [number, number, number], b: [number, number, number], r = 0.06) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = malha(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 16), ferro); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); g.add(m)
    }
    const w = LARG / 2 + 0.06, h = ALT + 0.06
    poste([-w, 0, 0], [-w, h, 0]); poste([w, 0, 0], [w, h, 0]); poste([-w - 0.06, h, 0], [w + 0.06, h, 0]); poste([-w, h, -0.05], [-w, h, -1], 0.025); poste([w, h, -0.05], [w, h, -1], 0.025); poste([-w, 0.03, -2], [w, 0.03, -2], 0.025)
    const malhaT = tela(128, 128, x => { x.clearRect(0, 0, 128, 128); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 9; x.strokeRect(0, 0, 128, 128) })
    malhaT.wrapS = malhaT.wrapT = THREE.RepeatWrapping; malhaT.generateMipmaps = true
    const pano = (L: number, A: number, nx: number, ny: number, ponto: (u: number, v: number) => [number, number, number]) => {
      const ge = new THREE.PlaneGeometry(1, 1, nx, ny), pos = ge.attributes.position, uv = ge.attributes.uv
      for (let i = 0; i < pos.count; i++) { const u = uv.getX(i), v = uv.getY(i); pos.setXYZ(i, ...ponto(u, v)); uv.setXY(i, (u * L) / 0.13, (v * A) / 0.13) }
      const m = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ map: malhaT, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; g.add(m)
      this.rede.push({ m, base: new Float32Array(pos.array) })
    }
    pano(LARG, 2.7, 40, 16, (u, v) => [mistura(-w, w, u), v * h, mistura(-2, -1, v)])
    pano(LARG, 1, 24, 5, (u, v) => [mistura(-w, w, u), h - 0.05 * Math.sin(v * 3.14), -v])
    for (const s of [-w, w]) pano(1.5, 2.44, 6, 10, (u, v) => [s, v * h, -u * mistura(2, 1, v)])
    this.cena.add(g)
  }
  protected mudou(a: EstadoMini) {
    const p = this.e.pen, l = p?.lances ?? []
    if (l.length > (a.pen?.lances.length ?? 0)) { this.lance = l[l.length - 1]; this.t = 0; this.n = l.length - 1 }
    else if (p && p.fase === 'escolha' && p.n !== this.n) { this.n = p.n; this.lance = null; this.t = 99 }
  }
  protected passo(dt: number) {
    const { op, tempo: T, lance: l } = this
    // câmara lenta no instante em que a bola chega à baliza, só na TV
    const lento = op.meu === null && l && this.t > CHUTO + 0.18 && this.t < CHUTO + VOO + 0.22 ? 0.42 : 1
    this.t += dt * lento
    const t = l ? this.t : 99, quem = (l ? l.quem : this.n % 2) as 0 | 1, [marca] = this.p[quem], gr = this.p[1 - quem][1]
    this.p.forEach(([m, g], i) => { m.grupo.visible = i === quem && op.meu !== quem; g.grupo.visible = i !== quem && op.meu !== 1 - quem })
    // ---- marcador: balanço, corrida, remate e reação
    const corre = l ? limita(t / CHUTO, 0, 1) : 0, passa = Math.sin(corre * Math.PI * 4), depois = l ? suave(CHUTO, CHUTO + 0.45, t) : 0, k = l ? suave(CHUTO - 0.24, CHUTO - 0.1, t) : 0, bate = l ? suave(CHUTO - 0.09, CHUTO + 0.1, t) : 0
    const fim = l && t > CHUTO + VOO + 0.35, festa = fim ? Math.min(1, (t - CHUTO - VOO - 0.35) * 4) : 0
    marca.grupo.position.set(mistura(-1.15, -0.2, corre), 0, mistura(2.3, 0.18, corre) - depois * 0.5); marca.grupo.rotation.y = Math.PI / 2 - mistura(0.42, 0.12, corre)
    const an = l && t < CHUTO ? 1 : 0, resp = Math.sin(T * 2.4) * 0.02
    if (festa && l!.golo) marca.pose({ tronco: [0.12], bracoE: [0.2, 2.5 * festa], bracoD: [0.2, 2.5 * festa], anteE: [0.4], anteD: [0.4], coxaE: [0.25], pernaE: [-0.3], cabeca: [0.25] }, Math.abs(Math.sin((t - CHUTO) * 7)) * 0.22)
    else if (festa) marca.pose({ tronco: [-0.35], cabeca: [-0.45], bracoE: [0.5, 1.9], bracoD: [0.5, 1.9], anteE: [2.35], anteD: [2.35], coxaE: [0.12], pernaE: [-0.12], coxaD: [0.1], pernaD: [-0.1] })
    else marca.pose({
      tronco: [-0.1 - an * 0.12 + bate * 0.05 + resp, 0, bate * 0.25], cabeca: [-0.12],
      bracoD: [passa * 0.6 * an + k * 0.3, 0.12 + k * 0.7], bracoE: [-passa * 0.6 * an - k * 0.7, 0.12 + k * 0.3], anteE: [0.35 + an * 0.8], anteD: [0.35 + an * 0.8],
      coxaD: [-passa * 0.75 * an * (1 - k) + k * 0.12], pernaD: [-(0.15 + an * 0.7 * Math.max(0, passa)) * (1 - k) - k * 0.2],
      coxaE: [passa * 0.75 * an * (1 - k) - k * (1 - bate) * 0.85 + bate * 1.15 * (1 - depois * 0.5)], pernaE: [-(0.15 + an * 0.7 * Math.max(0, -passa)) * (1 - k) - k * (1 - bate) * 1.5 - bate * 0.12], peE: [-k * 0.6],
    })
    // ---- bola
    const lado = l ? l.r - 1 : 0, s = l ? l.d - 1 : 0, alto = l ? (lado ? 0.45 + acaso(this.n * 3 + 1) * 1.35 : 0.9 + acaso(this.n * 3 + 1) * 0.7) : 0, X = lado * 2.75, defende = l && !l.golo
    const b = this.bola.position, v = l ? (t - CHUTO) / VOO : -1
    if (v <= 0) b.set(0, RB, 0)
    else if (v <= 1) { const z = -BALIZA * v; b.set(X * v + Math.sin(v * Math.PI) * lado * 0.25, RB + (alto - RB) * v + Math.sin(v * Math.PI) * 0.35, z) }
    else if (defende) { const q = (v - 1) * VOO, y = alto + 1.6 * q - 4.9 * q * q; b.set(X + lado * 1.6 * q + (lado ? 0 : 0.7 * q), y > RB ? y : RB + 0.12 * Math.abs(Math.sin(q * 6)) * Math.exp(-q * 2), -BALIZA + 0.35 + 3.4 * q * Math.exp(-q * 0.4)) }
    else { const q = (v - 1) * VOO, z = Math.min(1.45, 14 * q * Math.exp(-q * 5) + 1.1 * suave(0.05, 0.4, q)); b.set(X, Math.max(RB, alto - 4.9 * Math.max(0, q - 0.08) ** 2), -BALIZA - z) }
    if (v > 0 && v < 5) { this.giro += dt * lento * 16 * Math.exp(-Math.max(0, v - 1) * 0.8); this.bola.rotation.set(-this.giro, this.giro * 0.3, 0) }
    // ---- rede: estica onde a bola entra e volta a cair
    const q = l?.golo ? Math.max(0, (v - 1) * VOO) : 0, puxa = q ? 0.75 * Math.exp(-q * 2.6) * Math.min(1, q * 16) : 0
    this.rede.forEach(({ m, base }) => {
      const a = m.geometry.attributes.position
      for (let i = 0; i < a.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], d = Math.hypot(x - X, y - alto); a.setZ(i, base[i * 3 + 2] - puxa * Math.exp(-d * d * 1.1) - 0.02 * puxa * Math.sin(d * 9 - q * 20) + 0.012 * Math.sin(T * 1.7 + x * 2 + y)) }
      a.needsUpdate = true
    })
    // ---- guarda-redes: dança na linha e atira-se
    const m = l ? suave(CHUTO - 0.12, CHUTO + VOO + 0.02, t) : 0, cai = l ? suave(CHUTO + VOO, CHUTO + VOO + 0.42, t) : 0, danca = Math.sin(T * 5.2) * (1 - m), G = gr.grupo
    const alcance = defende ? alto : 0.9 + acaso(this.n * 5) * 0.8
    const chega = s * (defende ? Math.abs(X) - 1.05 : 1.75)
    const incl = s * m * mistura(1.25, 0.95, limita((alcance - 0.4) / 1.4, 0, 1)) + s * cai * 0.35
    G.position.set(danca * 0.12 + chega * m + s * cai * 0.35, Math.max(0.0, Math.sin(m * Math.PI * 0.55) * (alcance - 0.35) * 0.62 * Math.abs(s)) * (1 - cai) + Math.abs(s) * cai * 0.17, -BALIZA + 0.3)
    // olha para a bola (+z); inclina-se para o lado em que se atira
    G.rotation.set(0, -Math.PI / 2, 0); G.rotateX(-incl)
    const sobe = Math.abs(s) * m, meio = s === 0 ? m : 0, triste = festa && l!.golo ? festa : 0
    gr.pose({
      tronco: [-0.38 * (1 - sobe) - triste * 0.2, 0], cabeca: [0.22 * (1 - sobe) - triste * 0.5],
      bracoE: [0.65 * (1 - sobe) + meio * 0.75, 0.75 * (1 - sobe) * (1 - meio) + 2.55 * sobe], bracoD: [0.65 * (1 - sobe) + meio * 0.75, 0.75 * (1 - sobe) * (1 - meio) + 2.55 * sobe],
      anteE: [0.75 * (1 - sobe) + 0.1], anteD: [0.75 * (1 - sobe) + 0.1],
      coxaE: [0.62 * (1 - sobe) + 0.1 * sobe, 0.18 + 0.25 * sobe], coxaD: [0.62 * (1 - sobe) + 0.55 * sobe, 0.18], pernaE: [-0.95 * (1 - sobe) - 0.15 * sobe], pernaD: [-0.95 * (1 - sobe) - 0.75 * sobe], peE: [0.33 * (1 - sobe)], peD: [0.33 * (1 - sobe)],
    }, -0.115 * (1 - sobe) + 0.03 * Math.abs(danca))
    this.filmar(dt, t, quem, b, G.position.x, m, cai)
    this.cam.updateMatrixWorld()
    if (marca.cabeca) marca.cabeca.humor = !festa ? (corre > 0.1 && corre < 1 ? 'esforco' : 'feliz') : l!.golo ? 'riso' : 'triste'
    if (gr.cabeca) gr.cabeca.humor = festa ? (l!.golo ? 'triste' : 'riso') : m > 0.05 ? 'susto' : 'serio'
    for (const x of this.p.flat()) if (x.cabeca && x.grupo.visible) x.cabeca.encara(this.cam)
    if (gr.cabeca) gr.cabeca.gira = -incl * 0.8
  }
  private filmar(dt: number, t: number, quem: number, b: THREE.Vector3, gx: number, m: number, cai: number) {
    const { cam, op, lance } = this, k = 1 - Math.exp(-dt * 5), voa = lance && t > CHUTO
    if (op.meu === quem) {
      // pelos olhos de quem remata
      const corre = lance ? limita(t / CHUTO, 0, 1) : 0
      this.enquadrar(8.6, 4.2, 13.6)
      cam.position.set(mistura(-0.5, -0.12, corre), 1.66 + 0.035 * Math.abs(Math.sin(corre * Math.PI * 4)), mistura(3, 1.7, corre))
      this.olha.lerp(new THREE.Vector3(voa ? b.x * 0.4 : 0, voa ? 1.1 : 0.75, -BALIZA), k); cam.lookAt(this.olha)
    } else if (op.meu !== null) {
      // e pelos de quem defende: vê a bola vir e atira-se com ela
      this.enquadrar(3.4, 3.6, 9)
      cam.position.set(gx * 0.8, mistura(1.55, 1.0, m * (Math.abs(gx) > 0.4 ? 1 : 0)) - cai * 0.45, -BALIZA + 0.1); cam.up.set(-gx * 0.05 * m, 1, 0)
      this.olha.lerp(new THREE.Vector3(voa && t < CHUTO + 1.2 ? b.x * limita((b.z + BALIZA) / 6, 0, 1) : 0, voa ? limita(b.y, 0.6, 1.3) : 1, voa ? Math.max(b.z, -BALIZA + 6) : 0.6), 1 - Math.exp(-dt * 9)); cam.lookAt(this.olha)
    } else {
      const z = suave(CHUTO, CHUTO + VOO, voa ? t : 0) * (lance ? 1 : 0)
      this.enquadrar(mistura(15.5, 9, z), mistura(8.4, 5, z), mistura(19, 15.5, z))
      cam.position.lerp(new THREE.Vector3(mistura(1, 1.6, z) + Math.sin(this.tempo * 0.3) * 0.2, mistura(1.95, 1.8, z), mistura(7.8, 4.4, z)), dt ? 1 - Math.exp(-dt * 2.6) : 1)
      this.olha.lerp(new THREE.Vector3(z * b.x * 0.3, 1.15, -BALIZA), k); cam.lookAt(this.olha)
    }
  }
}
