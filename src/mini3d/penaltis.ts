import * as THREE from 'three'
import type { EstadoMini, OpcoesMini } from './estado'
import { confetes, Plateia } from './cenario'
import { limita, malha, mat, mistura, Palco, Pedacos, suave, tela } from './palco'
import { pecas, Pessoa } from './pessoa'

const BALIZA = 11, LARG = 7.32, ALT = 2.44, RB = 0.11, CHUTO = 1.05, VOO = 0.42
/** Na TV: quanto dura o plano de quem vai rematar e quando se corta para quem festeja. */
const APRESENTA = 1.5, CORTE = CHUTO + VOO + 0.5, RASTO = 18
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
  /** segundos desde que começou a escolha e desde que se sabe quem ganhou */
  private tEsc = 0
  private tFim = 0
  private rasto!: THREE.InstancedMesh
  private terra!: Pedacos
  private papeis!: Pedacos
  private plateia!: Plateia
  private flashes!: THREE.ShaderMaterial
  private paineis: THREE.Texture[] = []
  private animo = 0.15
  /** o que já aconteceu neste lance: 1 rematou, 2 a bola chegou, 3 mudou-se de plano */
  private golpe = 0
  private readonly o3 = new THREE.Object3D()
  private readonly va = new THREE.Vector3()
  private readonly vb = new THREE.Vector3()
  private readonly giroA = new THREE.Quaternion()
  private readonly giroB = new THREE.Quaternion()
  constructor(o: OpcoesMini, e: EstadoMini) { super(o, e); this.op = o }

  protected async montar() {
    const { op } = this, p = await pecas()
    this.cena.background = new THREE.Color('#141a48'); this.cena.fog = new THREE.Fog('#0b1030', 30, 95); this.ambiente(0.45, '#0a1030')
    // cada mosaico tem duas faixas: a máquina passa para lá e para cá
    const relva = tela(1024, 1024, x => {
      for (let i = 0; i < 2; i++) { x.fillStyle = i ? '#2c6a1c' : '#205215'; x.fillRect(0, i * 512, 1024, 512) }
      for (let i = 0; i < 70000; i++) { const a = acaso(i), b = acaso(i + 0.37); x.globalAlpha = 0.05 + 0.08 * acaso(i + 0.71); x.fillStyle = i % 2 ? '#9bd45e' : '#03200a'; x.fillRect(a * 1024, b * 1024, 1.6, 2.6) }
      x.globalAlpha = 1
    })
    relva.wrapS = relva.wrapT = THREE.RepeatWrapping; relva.repeat.set(90 / 5.5, 90 / 5.5); relva.offset.y = 0.182
    const chao = malha(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), mat('#ffffff', 1, 0, { map: relva, envMapIntensity: 0.25 }), false); this.cena.add(chao)
    const cal = mat('#e9ede6', 0.95, 0, { polygonOffset: true, polygonOffsetFactor: -2 })
    const risca = (x: number, z: number, w: number, d: number) => { const m = malha(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), cal, false); m.position.set(x, 0.006, z); this.cena.add(m) }
    risca(0, -BALIZA, 60, 0.12); risca(0, -BALIZA + 5.5, 18.3, 0.12); risca(0, 5.5, 40.3, 0.12)
    for (const s of [-1, 1]) { risca(s * 9.15, -BALIZA + 2.75, 0.12, 5.5); risca(s * 20.15, -BALIZA + 8.25, 0.12, 16.5) }
    const meiaLua = malha(new THREE.RingGeometry(9.09, 9.21, 48, 1, -Math.PI / 2 - 0.926, 1.852).rotateX(-Math.PI / 2), cal, false); meiaLua.position.y = 0.006; this.cena.add(meiaLua)
    // relva gasta onde o guarda-redes salta e onde se remata
    const gasta = tela(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(74,72,30,.5)'); g.addColorStop(0.6, 'rgba(66,78,28,.25)'); g.addColorStop(1, 'rgba(80,90,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) })
    for (const [z, w, d] of [[-BALIZA + 0.45, 5.4, 1.7], [0.5, 1.9, 2.2]]) { const m = malha(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat('#ffffff', 1, 0, { map: gasta, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), false); m.position.set(0, 0.004, z); this.cena.add(m) }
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
    this.rasto = new THREE.InstancedMesh(new THREE.SphereGeometry(RB, 12, 8), new THREE.MeshBasicMaterial({ color: '#dfeaff', transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false }), RASTO); this.rasto.frustumCulled = false; this.rasto.visible = false
    this.terra = new Pedacos(60, new THREE.TetrahedronGeometry(1), mat('#3c6b2a', 1), 0.01, 9.8, 0.1); this.papeis = confetes(op.perto ? 90 : 220, 0.012)
    this.cena.add(this.rasto, this.terra.malha, this.papeis.malha)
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
    const cores = ['#c9cfe6', '#d9771a', '#1fa5c4', '#d8c43a', '#b01a66', '#6a74a6', '#39406b', '#262c52']
    const gente = tela(2048, 512, x => {
      x.fillStyle = '#070a1c'; x.fillRect(0, 0, 2048, 512)
      for (let l = 0; l < 22; l++) for (let c = 0; c < 150; c++) {
        const a = acaso(l * 151 + c), X = c * 13.7 + (l % 2) * 6, Y = 20 + l * 22
        if (a < 0.1) continue
        x.fillStyle = cores[Math.floor(a * 977) % cores.length]; x.globalAlpha = 0.45 + 0.4 * acaso(a * 99); x.beginPath(); x.roundRect(X, Y + 7, 10, 15, 4); x.fill()
        x.fillStyle = a > 0.5 ? '#a87858' : '#74492f'; x.beginPath(); x.arc(X + 5, Y + 3, 4.2, 0, 7); x.fill()
      }
      // as filas de cima perdem-se no escuro
      x.globalAlpha = 1; const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(5,8,24,.94)'); g.addColorStop(0.55, 'rgba(5,8,24,.45)'); g.addColorStop(1, 'rgba(5,8,24,.08)'); x.fillStyle = g; x.fillRect(0, 0, 2048, 512)
    })
    const painel = tela(1024, 64, q => { const g = q.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, '#b0085c'); g.addColorStop(0.5, '#5a1aa0'); g.addColorStop(1, '#b0085c'); q.fillStyle = g; q.fillRect(0, 0, 1024, 64); q.fillStyle = '#ffe600'; q.font = '44px Shrikhand, serif'; q.textBaseline = 'middle'; for (let i = 0; i < 3; i++) q.fillText('Feliz 2027', 40 + i * 341, 34) })
    const eixo = new THREE.Vector3(0, 1, 0)
    const b = (x: number, z: number, ry: number, w: number, sobe = 0, recua = 0) => {
      const t = gente.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(w / 42, 1); t.needsUpdate = true
      const tr = new THREE.Vector3(0, 0, -recua).applyAxisAngle(eixo, ry), m = new THREE.Mesh(new THREE.PlaneGeometry(w, 11), new THREE.MeshBasicMaterial({ map: t, color: '#a3aad2' })); m.position.set(x + tr.x, 6.2 + sobe, z + tr.z); m.rotation.set(-0.42, ry, 0, 'YXZ'); this.cena.add(m)
      const an = painel.clone(); an.wrapS = THREE.RepeatWrapping; an.repeat.set(w / 16, 1); an.needsUpdate = true; this.paineis.push(an)
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.95), new THREE.MeshBasicMaterial({ map: an, color: '#c4c4c4' })), f = new THREE.Vector3(0, 0, 3).applyAxisAngle(eixo, ry); p.position.set(x + f.x, 0.48, z + f.z); p.rotation.y = ry; this.cena.add(p)
    }
    b(0, -BALIZA - 11, 0, 60, this.op.perto ? 1.6 : 2.9, this.op.perto ? 2.6 : 4.6); b(-27, 0, Math.PI / 2, 60); b(27, 0, -Math.PI / 2, 60); b(0, 34, Math.PI, 60)
    painel.dispose(); gente.dispose()
    // atrás da baliza as primeiras filas são gente a sério, que salta com os golos
    const filas = this.op.perto ? 3 : 5, porFila = this.op.perto ? 30 : 42, z0 = -BALIZA - 8.5
    const degraus = new THREE.Mesh(new THREE.PlaneGeometry(60, 6.2).rotateX(-Math.PI / 2 + 0.56), new THREE.MeshStandardMaterial({ color: '#10142e', roughness: 1 })); degraus.position.set(0, 2.1, z0 - 2.5); this.cena.add(degraus)
    this.plateia = new Plateia(filas * porFila, (i, a, q) => { const l = Math.floor(i / porFila); return [((i % porFila) + 0.5 - porFila / 2) * 0.78 + (a - 0.5) * 0.3 + (l % 2) * 0.39, 0.62 + l * 0.6, z0 - l * 0.95 - q * 0.2] }, 0.22)
    this.cena.add(this.plateia.malha)
    // telemóveis a piscar pelas bancadas
    const n = this.op.perto ? 50 : 120, pos = new Float32Array(n * 3), fase = new Float32Array(n), ponto = new THREE.BufferGeometry()
    for (let i = 0; i < n; i++) { const h = acaso(i + 400), x = (acaso(i + 700) - 0.5) * 50; pos.set(i % 2 ? [x, 4.4 + h * 7, -BALIZA - 13 - h * 3.6] : [x, 1.6 + h * 8, 31 + h * 3.2], i * 3); fase[i] = acaso(i + 50) * 40 }
    ponto.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ponto.setAttribute('fase', new THREE.BufferAttribute(fase, 1))
    this.flashes = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0.4 }, e: { value: this.op.perto ? 1.4 : 1 } },
      vertexShader: 'attribute float fase; uniform float t, k, e; varying float f; void main(){ f = pow(max(0., sin(t * 2.3 + fase * 7.)), 26.) * k; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = e * 620. * f / max(1., -p.z); }',
      fragmentShader: 'varying float f; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.86, .92, 1., f * pow(max(0., 1. - d), 2.)); }',
    })
    const pts = new THREE.Points(ponto, this.flashes); pts.frustumCulled = false; this.cena.add(pts)
    const luz = tela(128, 128, x => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(0.18, 'rgba(230,240,255,.75)'); g.addColorStop(1, 'rgba(140,170,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) })
    const brilho = new THREE.SpriteMaterial({ map: luz, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    for (const [x, z] of [[-19, -31], [19, -31], [-13, 38], [13, 38]]) for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(brilho); s.position.set(x + ((i % 3) - 1) * 2, 13.6 + Math.floor(i / 3) * 1.9, z); s.scale.setScalar(2.9); this.cena.add(s) }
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
    if (l.length > (a.pen?.lances.length ?? 0)) { this.golpe = 0; this.lance = l[l.length - 1]; this.t = 0; this.n = l.length - 1 }
    else if (p && p.fase === 'escolha' && p.n !== this.n) { this.n = p.n; this.lance = null; this.t = 99; this.tEsc = 0 }
  }
  /** Onde está a bola, v voos depois do remate (0 na marca, 1 na baliza). */
  private poeBola(b: THREE.Vector3, v: number, X: number, alto: number, lado: number, defende: boolean) {
    if (v <= 0) return b.set(0, RB, 0)
    if (v <= 1) return b.set(X * v + Math.sin(v * Math.PI) * lado * 0.25, RB + (alto - RB) * v + Math.sin(v * Math.PI) * 0.35, (defende ? 0.35 - BALIZA : -BALIZA) * v)
    const q = (v - 1) * VOO
    if (defende) { const y = alto + 1.6 * q - 4.9 * q * q; return b.set(X + lado * 1.6 * q + (lado ? 0 : 0.7 * q), y > RB ? y : RB + 0.12 * Math.abs(Math.sin(q * 6)) * Math.exp(-q * 2), -BALIZA + 0.35 + 3.4 * q * Math.exp(-q * 0.4)) }
    // entra, estica a rede, cai e ainda salta uma vez
    const y = alto - 4.9 * Math.max(0, q - 0.08) ** 2
    return b.set(X, y > RB ? y : RB + 0.16 * Math.abs(Math.sin(q * 7)) * Math.exp(-q * 3.2), -BALIZA - Math.min(1.45, 14 * q * Math.exp(-q * 5) + 1.1 * suave(0.05, 0.4, q)))
  }
  private rebenta(n: number, x: number, y: number, z: number, abre: number) { for (let i = 0; i < n; i++) this.papeis.solta(x, y, z, [0, 1.5, 0], abre, 0.05, 3.4) }
  protected passo(dt: number) {
    const { op, tempo: T, lance: l } = this, tv = op.meu === null, final = tv && this.e.ganha !== null
    // câmara lenta no instante em que a bola chega à baliza, só na TV
    const lento = tv && l && this.t > CHUTO + 0.18 && this.t < CHUTO + VOO + 0.22 ? 0.42 : 1
    this.t += dt * lento; this.tEsc += dt; this.tFim = final ? this.tFim + dt : 0
    const t = l ? this.t : 99, quem = (l ? l.quem : this.n % 2) as 0 | 1, [marca] = this.p[quem], gr = this.p[1 - quem][1], corta = tv && !!l && t > CORTE
    this.p.forEach(([m, g], i) => { m.grupo.visible = final || (i === quem && op.meu !== quem); g.grupo.visible = !final && i !== quem && op.meu !== 1 - quem })
    // ---- marcador: balanço, corrida a acelerar, remate e reação
    const u = l ? limita(t / CHUTO, 0, 1) : 0, corre = u ** 1.3, passa = Math.sin(corre * Math.PI * 4), depois = l ? suave(CHUTO, CHUTO + 0.45, t) : 0, k = l ? suave(CHUTO - 0.24, CHUTO - 0.1, t) : 0, bate = l ? suave(CHUTO - 0.09, CHUTO + 0.1, t) : 0
    const festa = !l ? 0 : corta ? 1 : tv ? 0 : limita((t - CHUTO - VOO - 0.35) * 4, 0, 1), ja = Math.max(0, t - CORTE)
    marca.grupo.position.set(mistura(-1.7, -0.2, corre), 0, mistura(3.1, 0.18, corre) - depois * 0.5); marca.grupo.rotation.y = Math.PI / 2 - mistura(0.42, 0.12, corre)
    const an = l && t < CHUTO ? 1 : 0, resp = Math.sin(T * 2.4) * 0.02, peso = l ? 0 : Math.sin(T * 1.9)
    if (festa && l!.golo) this.festeja(marca, t, festa, corta ? ja : -1)
    else if (festa) marca.pose({ tronco: [-0.35], cabeca: [-0.45], bracoE: [0.5, 1.9], bracoD: [0.5, 1.9], anteE: [2.35], anteD: [2.35], coxaE: [0.12], pernaE: [-0.12], coxaD: [0.1], pernaD: [-0.1] })
    else marca.pose({
      tronco: [-0.1 - an * (0.08 + 0.12 * u) * (1 - k) + k * (1 - bate) * 0.22 - bate * 0.2 * (1 - depois) + resp, k * (1 - bate) * 0.12, passa * 0.12 * an * (1 - k) - k * (1 - bate) * 0.4 + bate * 0.35 * (1 - depois * 0.6)], cabeca: [-0.12 - k * (1 - depois) * 0.14],
      bracoD: [passa * 0.75 * an + k * 0.5 * (1 - depois) + peso * 0.05, 0.12 + k * 1.0 * (1 - depois * 0.6)], bracoE: [-passa * 0.75 * an - k * 0.8 * (1 - depois), 0.12 + k * 0.45], anteE: [0.35 + an * 0.9 * (1 - k * 0.7)], anteD: [0.35 + an * 0.9 * (1 - k * 0.7)],
      coxaD: [-passa * 0.85 * an * (1 - k) + k * 0.2 + Math.max(0, peso) * 0.16], pernaD: [-(0.15 + an * 0.9 * Math.max(0, passa)) * (1 - k) - k * (0.34 - bate * 0.2) - Math.max(0, peso) * 0.3],
      coxaE: [passa * 0.85 * an * (1 - k) - k * (1 - bate) * 0.95 + bate * 1.35 * (1 - depois * 0.75) + Math.max(0, -peso) * 0.16], pernaE: [-(0.15 + an * 0.9 * Math.max(0, -passa)) * (1 - k) - k * (1 - bate) * 1.7 - bate * 0.12 - Math.max(0, -peso) * 0.3], peE: [-k * 0.6 * (1 - depois)],
    }, an * 0.05 * Math.abs(Math.cos(corre * Math.PI * 4)) * u * (1 - k) - k * (1 - depois) * 0.03)
    // ---- bola, com rasto enquanto voa
    const lado = l ? l.r - 1 : 0, s = l ? l.d - 1 : 0, alto = l ? (lado ? 0.45 + acaso(this.n * 3 + 1) * 1.35 : 0.9 + acaso(this.n * 3 + 1) * 0.7) : 0, X = lado * 2.75, defende = !!l && !l.golo
    const v = l ? (t - CHUTO) / VOO : -1, b = this.poeBola(this.bola.position, v, X, alto, lado, defende)
    if (v > 0 && v < 5) { this.giro += dt * lento * 16 * Math.exp(-Math.max(0, v - 1) * 0.8); this.bola.rotation.set(-this.giro, this.giro * 0.3, 0) }
    this.rasto.visible = v > 0.02 && v < 1.5
    if (this.rasto.visible) {
      const o = this.o3; o.rotation.set(0, 0, 0)
      for (let i = 0; i < RASTO; i++) { const w = v - (i + 1) * 0.015; this.poeBola(o.position, w, X, alto, lado, defende); o.scale.setScalar(w > 0 ? (1 - i / RASTO) * 0.92 * limita((1.5 - v) * 2, 0, 1) : 0); o.updateMatrix(); this.rasto.setMatrixAt(i, o.matrix) }
      this.rasto.instanceMatrix.needsUpdate = true
    }
    // ---- rede: estica onde a bola entra e volta a cair
    const q = l?.golo ? Math.max(0, (v - 1) * VOO) : 0, puxa = q ? 0.95 * Math.exp(-q * 2.4) * Math.min(1, q * 16) * (0.8 + 0.2 * Math.cos(q * 15)) : 0
    this.rede.forEach(({ m, base }) => {
      const a = m.geometry.attributes.position
      for (let i = 0; i < a.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; let z = base[i * 3 + 2] + 0.012 * Math.sin(T * 1.7 + x * 2 + y); if (puxa > 0.002) { const d = Math.hypot(x - X, y - alto); z -= puxa * Math.exp(-d * d * 0.9) + 0.05 * puxa * Math.sin(d * 7 - q * 20) } a.setZ(i, z) }
      a.needsUpdate = true
    })
    // ---- guarda-redes: saltita na linha, agacha-se, atira-se e, se defendeu, levanta-se a festejar
    const m = l ? suave(CHUTO - 0.12, CHUTO + VOO + 0.02, t) : 0, cai = l ? suave(CHUTO + VOO, CHUTO + VOO + 0.42, t) : 0, danca = Math.sin(T * 5.2) * (1 - m), G = gr.grupo
    const carga = l ? suave(CHUTO - 0.42, CHUTO - 0.12, t) * (1 - m) : 0, ergue = defende ? (tv ? (corta ? 1 : 0) : suave(CHUTO + VOO + 0.55, CHUTO + VOO + 0.95, t)) : 0
    const alcance = defende ? alto : 0.9 + acaso(this.n * 5) * 0.8
    const chega = s * (defende ? Math.abs(X) - 1.62 : 1.75), bat = cai * (1 - cai) * 4
    const incl = (s * m * mistura(1.25, 0.95, limita((alcance - 0.4) / 1.4, 0, 1)) + s * cai * 0.35) * (1 - ergue)
    G.position.set(danca * 0.16 * (1 - carga) + chega * m + s * cai * 0.35, (Math.max(0.0, Math.sin(m * Math.PI * 0.55) * (alcance - 0.35) * 0.62 * Math.abs(s)) * (1 - cai) + Math.abs(s) * (cai * 0.17 + bat * 0.04)) * (1 - ergue), -BALIZA + 0.3 + ergue * 0.7 - (defende && !s ? 0.36 * m * (1 - ergue) : 0))
    // olha para a bola (+z); inclina-se para o lado em que se atira
    G.rotation.set(0, -Math.PI / 2, 0); G.rotateX(-incl)
    const sobe = Math.abs(s) * m, meio = s === 0 ? m : 0, triste = festa && l!.golo ? festa : 0, baixo = 1 + carga * 0.35
    if (ergue > 0.5) { const f = Math.abs(Math.sin((t - CHUTO) * 7)), w = (ergue - 0.5) * 2; gr.pose({ tronco: [0.1 - 0.25 * (1 - f)], cabeca: [0.2], bracoE: [0.5 + 2.1 * f * w, 0.35], bracoD: [0.5 + 2.1 * f * w, 0.35], anteE: [2 - 1.4 * f], anteD: [2 - 1.4 * f], coxaE: [0.4 * (1 - f), 0.16], coxaD: [0.4 * (1 - f), 0.16], pernaE: [-0.6 * (1 - f)], pernaD: [-0.6 * (1 - f)] }, f * 0.24 * w - (1 - f) * 0.05) }
    else gr.pose({
      tronco: [(-0.38 * (1 - sobe) - triste * 0.2) * baixo, 0], cabeca: [0.22 * (1 - sobe) - triste * 0.5],
      bracoE: [0.65 * (1 - sobe) + meio * 0.75, 0.75 * (1 - sobe) * (1 - meio) + 2.55 * sobe], bracoD: [0.65 * (1 - sobe) + meio * 0.75, 0.75 * (1 - sobe) * (1 - meio) + 2.55 * sobe],
      anteE: [0.75 * (1 - sobe) + 0.1], anteD: [0.75 * (1 - sobe) + 0.1],
      coxaE: [0.62 * (1 - sobe) * baixo + 0.1 * sobe, 0.18 + 0.25 * sobe], coxaD: [0.62 * (1 - sobe) * baixo + 0.55 * sobe, 0.18], pernaE: [-0.95 * (1 - sobe) * baixo - 0.15 * sobe], pernaD: [-0.95 * (1 - sobe) * baixo - 0.75 * sobe], peE: [0.33 * (1 - sobe)], peD: [0.33 * (1 - sobe)],
    }, (-0.115 - carga * 0.08) * (1 - sobe) + 0.05 * Math.abs(danca) * (1 - carga))
    // as luvas vão mesmo buscar a bola
    const agarra = defende ? suave(0.55, 0.95, v) * (1 - suave(1.12, 1.6, v)) : 0
    if (agarra > 0) for (const [n, a] of [['bracoE', 'anteE'], ['bracoD', 'anteD']] as const) { this.giroA.copy(gr.osso[n].quaternion); gr.aponta(n, b); gr.osso[n].quaternion.slerpQuaternions(this.giroA, this.giroB.copy(gr.osso[n].quaternion), agarra); gr.osso[a].rotation.z *= 1 - agarra }
    // ---- relva, papelinhos e bancada
    if (l && this.golpe < 1 && t >= CHUTO) { this.golpe = 1; if (t < CHUTO + 0.3) for (let i = 0; i < 26; i++) this.terra.solta(0, 0.03, 0, [lado * 0.4, 2, -1.6], 0.9, 0.018, 0.9) }
    if (l && this.golpe < 2 && t >= CHUTO + VOO) { this.golpe = 2; if (l.golo && t < CHUTO + VOO + 0.3) for (const x of [-3, 3]) this.rebenta(op.perto ? 30 : 50, x, 2.5, -BALIZA - 0.6, 1.6) }
    if (l && this.golpe < 3 && corta) { this.golpe = 3; if (l.golo && ja < 0.3) this.rebenta(70, -0.2, 2.6, -1.6, 1.5) }
    if (final && Math.floor(this.tFim * 14) !== Math.floor((this.tFim - dt) * 14)) for (let i = 0; i < 3; i++) this.papeis.solta((Math.random() - 0.5) * 5, 3.6, 0.6 + (Math.random() - 0.5) * 3, [0, -0.5, 0], 0.4, 0.05, 3.6)
    this.terra.passo(dt * lento); this.papeis.passo(dt * lento)
    const quer = final ? 1 : !l ? 0.12 : v < 1 ? 0.12 + u * 0.3 : l.golo ? 1 : 0.6
    this.animo = mistura(this.animo, quer, 1 - Math.exp(-dt * 5)); this.plateia.passo(T, this.animo)
    this.flashes.uniforms.t.value = T; this.flashes.uniforms.k.value = 0.35 + this.animo * 0.65
    for (const x of this.paineis) x.offset.x = T * 0.03
    if (marca.cabeca) { marca.cabeca.humor = !festa ? (u > 0 ? 'esforco' : 'serio') : l!.golo ? 'riso' : 'triste'; marca.cabeca.gira = 0 }
    if (gr.cabeca) gr.cabeca.humor = festa ? (l!.golo ? 'triste' : 'riso') : m > 0.05 ? 'susto' : 'serio'
    if (final) this.podio(this.e.ganha!)
    else this.filmar(dt, t, quem, b, G.position.x, m, cai)
    this.cam.updateMatrixWorld()
    for (const par of this.p) for (const x of par) if (x.cabeca && x.grupo.visible) x.cabeca.encara(this.cam)
    if (gr.cabeca) gr.cabeca.gira = -incl * 0.8
  }
  /** Quem marcou: aos saltos ou de braços abertos, a correr para a câmara (ja: segundos desde que o plano mudou). */
  private festeja(p: Pessoa, t: number, k: number, ja: number) {
    const c = (t - CHUTO) * 7
    if (ja >= 0) { p.grupo.position.set(-0.2 + Math.sin(ja * 3) * 0.25, 0, mistura(-0.5, -2.4, suave(0, 0.9, ja))); p.grupo.rotation.y = Math.PI / 2 - 0.12 }
    if (ja >= 0 && ja < 0.75 && this.n % 4 < 2) {
      const s = Math.sin(ja * 15), v = Math.sin(ja * 6) * 0.2
      p.pose({ tronco: [-0.18, v], cabeca: [0.15], bracoE: [0.1, 1.5 + v], bracoD: [0.1, 1.5 - v], anteE: [0.08], anteD: [0.08], coxaE: [s * 0.8 + 0.15], coxaD: [-s * 0.8 + 0.15], pernaE: [-0.25 - Math.max(0, -s) * 1.1], pernaD: [-0.25 - Math.max(0, s) * 1.1] }, Math.abs(Math.cos(ja * 15)) * 0.06)
    } else {
      const h = Math.abs(Math.sin(c)), cede = 1 - h
      p.pose({ tronco: [0.12 - cede * 0.2], bracoE: [0.2, 2.5 * k], bracoD: [0.2, 2.5 * k], anteE: [0.4 + cede * 0.5], anteD: [0.4 + cede * 0.5], coxaE: [0.25 + cede * 0.25], pernaE: [-0.3 - cede * 0.4], coxaD: [cede * 0.35], pernaD: [-cede * 0.6], cabeca: [0.25] }, h * 0.24 * k - cede * 0.06)
    }
  }
  /** No fim do duelo: quem ganhou à frente, a festejar, e o outro ao lado, de cabeça baixa. */
  private podio(g: 0 | 1) {
    const { cam } = this, a = this.p[g][0], z = this.p[1 - g][0], T = this.tempo, h = Math.abs(Math.sin(T * 5.2)), cede = 1 - h, s = Math.sin(T * 2.6), r = Math.sin(T * 1.7), d = g ? 1 : -1 // cada um do lado do seu cartão
    a.grupo.position.set(0.6 * d, 0, 1.2); a.grupo.rotation.y = -Math.PI / 2 + s * 0.2
    a.pose({ tronco: [0.1 - cede * 0.2], cabeca: [0.12, s * 0.1], bracoE: [0.2, 2.55 - cede * 0.5], bracoD: [0.2, 2.55 - cede * 0.5], anteE: [0.3 + cede * 0.7], anteD: [0.3 + cede * 0.7], coxaE: [0.2 + cede * 0.3, 0.08], pernaE: [-0.25 - cede * 0.5], coxaD: [cede * 0.4, 0.08], pernaD: [-cede * 0.7] }, h * 0.26 - cede * 0.07)
    z.grupo.position.set(-0.9 * d, 0, 0.1); z.grupo.rotation.y = -Math.PI / 2 + 0.25 * d
    z.pose({ tronco: [-0.26 + r * 0.02], cabeca: [-0.38, r * 0.12], bracoE: [0.12, 0.08], bracoD: [0.12, 0.08], anteE: [0.15], anteD: [0.15], coxaE: [0.08], pernaE: [-0.12], coxaD: [0.02], pernaD: [-0.06] })
    if (a.cabeca) { a.cabeca.humor = 'riso'; a.cabeca.gira = s * 0.12 }
    if (z.cabeca) { z.cabeca.humor = 'triste'; z.cabeca.gira = r * 0.05 }
    this.bola.position.set(-0.2 * d, RB, 1.7)
    const p = suave(0, 1.6, this.tFim)
    this.enquadrar(3.4, 3.15, 5.6); cam.position.set(-0.6 * d + Math.sin(T * 0.3) * 0.25, 1.15, mistura(7.9, 6.8, p)); cam.lookAt(0, 0.95, 0.8)
  }
  private filmar(dt: number, t: number, quem: number, b: THREE.Vector3, gx: number, m: number, cai: number) {
    const { cam, op, lance, va, vb } = this, k = 1 - Math.exp(-dt * 5), voa = lance && t > CHUTO, u = lance ? limita(t / CHUTO, 0, 1) : 0
    if (op.meu === quem) {
      // pelos olhos de quem remata
      this.enquadrar(8.6, 4.2, 13.6)
      cam.position.set(mistura(-0.5, -0.12, u), 1.66 + 0.035 * Math.abs(Math.sin(u * Math.PI * 4)), mistura(3, 1.7, u))
      this.olha.lerp(va.set(voa ? b.x * 0.22 : 0, voa ? 1.1 : 0.75, -BALIZA), k); cam.lookAt(this.olha)
    } else if (op.meu !== null) {
      // e pelos de quem defende: vê a bola vir e atira-se com ela
      this.enquadrar(3.4, 3.6, 9)
      cam.position.set(gx * 0.8, mistura(1.55, 1.0, m * (Math.abs(gx) > 0.4 ? 1 : 0)) - cai * 0.45, -BALIZA + 0.1); cam.up.set(-gx * 0.05 * m, 1, 0)
      this.olha.lerp(va.set(voa && t < CHUTO + 1.2 ? b.x * limita((b.z + BALIZA) / 6, 0, 1) : 0, voa ? limita(b.y, 0.6, 1.3) : 1, voa ? Math.max(b.z, -BALIZA + 6) : 0.6), 1 - Math.exp(-dt * 9)); cam.lookAt(this.olha)
    } else if (!lance && this.tEsc < APRESENTA) {
      // quem vai rematar, visto de baixo, com a bola à frente
      const q = this.tEsc / APRESENTA
      this.enquadrar(2.8, 2.7, 5); cam.position.set(mistura(0.75, 0.45, q), 0.75, mistura(-2.1, -1.7, q)); cam.lookAt(-0.95, 1.1, 3.1)
    } else if (lance && t > CORTE) {
      const j = Math.min(1.6, t - CORTE)
      this.enquadrar(3.2, 2.9, 4)
      if (lance.golo) { cam.position.set(0.8, 0.95, -5.6 - j * 0.35); cam.lookAt(-0.1, 1.12, -1.6) }
      else { cam.position.set(gx * 0.75 + 0.6, 1.05, -5.7 - j * 0.3); cam.lookAt(gx, 1.15, -BALIZA + 1) }
    } else {
      // transmissão: por trás, a chegar-se durante a corrida; no remate sobe por cima do marcador e segue a bola
      const q = Math.sin(this.tempo * 0.3), c = suave(0, 1, u), z = lance ? suave(CHUTO - 0.04, CHUTO + VOO, t) : 0, treme = voa ? 0.05 * Math.exp(-Math.max(0, t - CHUTO - VOO) * 9) * (t > CHUTO + VOO ? 1 : 0) * Math.sin(t * 90) : 0
      va.set(2.3 + q * 0.2, 2.5, 14).lerp(vb.set(1.9, 2.9, 10.5), c).lerp(vb.set(1 + b.x * 0.15, 3, 1.2), z); va.y += Math.sin(Math.sqrt(z) * Math.PI) * (lance && lance.r === 0 ? 2.1 : 1)
      this.enquadrar(mistura(mistura(15.5, 13.5, c), 9.8, z), mistura(mistura(9.8, 8.8, c), 5.3, z), mistura(mistura(25, 21.5, c), 12.2, z))
      cam.position.copy(va); cam.position.y += treme
      cam.lookAt(vb.set(mistura(-0.25, b.x * 0.3, z), mistura(0.75, 1.3, z), -BALIZA))
    }
  }
}
