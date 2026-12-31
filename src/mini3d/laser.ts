import * as THREE from 'three'
import { LASER_S, saltoLaser } from '../engine/arena'
import { voltaLaser } from '../lib/laser'
import { Arena3D, FRENTE, acaso, type EstadoArena } from './arena3d'
import { clarao, degrade, rasto } from './cenario'
import { limita, malha, mat, tela, torno, type OpcoesPalco } from './palco'

export interface EstadoLaser extends EstadoArena { fase: 'pronto' | 'contagem' | 'jogo' | 'fim'; passagens: number[]; tocou: Record<string, number> }
const ALTO = 1.42, RAIO = 1.36

/** Duas torres fazem girar um laser como uma corda de saltar, por baixo dos pés de toda a gente. */
export class Laser3D extends Arena3D<EstadoLaser> {
  private bracos: THREE.Group[] = []
  private feixe = new THREE.Group()
  private chaoLuz!: THREE.Mesh
  private luz!: THREE.PointLight
  private choque = new Map<string, number>()
  private lampadas = new Map<string, THREE.MeshStandardMaterial>()
  private base = new THREE.Group()
  private larg = 8
  constructor(o: OpcoesPalco, e: EstadoLaser) { super(o, e) }

  protected montar() {
    this.cena.background = degrade(['#02030f', '#08123a', '#12306a']); this.cena.fog = new THREE.Fog('#08123a', 20, 50); this.ambiente(0.55, '#050a24'); this.efeitos('#7fd8ff')
    this.sala({ larg: 18, z: -4.4, texto: 'Salta!', cores: ['#00e5ff', '#3f7bff', '#ff2fd0'] })
    this.foco('#dff2ff', 330, [0, 11, 8], [0, 0, 0], 0.8); this.cena.add(new THREE.HemisphereLight('#cfe6ff', '#2a1a70', 0.8))
    this.luz = new THREE.PointLight('#ff2f6a', 0, 6, 1.5); this.cena.add(this.luz, this.base); this.por()
  }
  private por() {
    this.base.clear(); this.lampadas.clear(); this.bracos = []; this.feixe.clear()
    const n = this.e.gente.length, passo = this.passoX(n), larg = (this.larg = Math.max(5, n * passo + 1.2))
    const topo = tela(2048, 512, x => {
      x.fillStyle = '#0d1440'; x.fillRect(0, 0, 2048, 512); x.strokeStyle = '#2446b0'; x.lineWidth = 3
      for (let i = 0; i < 2048; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke() } for (let j = 0; j <= 512; j += 64) { x.beginPath(); x.moveTo(0, j); x.lineTo(2048, j); x.stroke() }
      for (let i = 0; i < 46; i++) { x.fillStyle = ['#17308c', '#1d1c74', '#0f4a8c'][i % 3]; x.fillRect(Math.floor(acaso(i) * 32) * 64 + 3, Math.floor(acaso(i + 90) * 8) * 64 + 3, 58, 58) }
    })
    const lado = mat('#0a1034', 0.3, 0.5), ch = malha(new THREE.BoxGeometry(larg + 1.6, 0.4, 3.6), [lado, lado, mat('#ffffff', 0.22, 0.25, { map: topo }), lado, lado, lado] as unknown as THREE.Material); ch.position.y = -0.2; this.base.add(ch)
    for (const z of [-1.8, 1.8]) { const t = new THREE.Mesh(new THREE.BoxGeometry(larg + 1.6, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#4fe8ff', toneMapped: false })); t.position.set(0, 0, z); const r = rasto('#00d0ff', larg + 1.6, 1.4, 0.55); r.position.set(0, 0.012, z * 0.97); this.base.add(t, r) }
    const fundo = malha(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), mat('#0a1338', 0.25, 0.4), false); fundo.position.y = -0.45; this.base.add(fundo)
    const aco = mat('#c9d6ff', 0.25, 0.85), preto = mat('#0b1030', 0.35, 0.6)
    for (const s of [-1, 1]) {
      const t = new THREE.Group(), x = s * (larg / 2 + 0.35), corpo = malha(torno([[0.42, 0], [0.42, 0.1], [0.24, 0.24], [0.17, 1], [0.2, ALTO + 0.25], [0.1, ALTO + 0.42], [0, ALTO + 0.44]], 32), preto), b = new THREE.Group()
      const eixo = malha(new THREE.CylinderGeometry(0.17, 0.17, 0.34, 28).rotateZ(Math.PI / 2), aco), haste = malha(new THREE.BoxGeometry(0.09, RAIO, 0.13).translate(0, -RAIO / 2, 0), aco), ponta = malha(new THREE.SphereGeometry(0.13, 24, 16), mat('#ff2f6a', 0.3, 0, { emissive: '#ff2f6a', emissiveIntensity: 2 })), aura = clarao('#ff2f6a', 1.3, 0.9), contra = malha(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 24).rotateZ(Math.PI / 2), mat('#ff2fd0', 0.4, 0.2))
      ponta.position.y = aura.position.y = -RAIO; contra.position.y = 0.32; eixo.position.x = haste.position.x = ponta.position.x = aura.position.x = contra.position.x = -s * 0.24; b.position.y = ALTO; b.add(eixo, haste, ponta, aura, contra); t.add(corpo, b); t.position.x = x; this.base.add(t); this.bracos.push(b)
    }
    const comp = larg + 0.3
    for (const [r, c, o] of [[0.028, '#fff2f7', 1], [0.07, '#ff3f7a', 0.55], [0.16, '#ff2f6a', 0.18]] as const) this.feixe.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, comp, 14, 1, true).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: o < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: o === 1, toneMapped: false })))
    this.chaoLuz = rasto('#ff2f6a', comp, 1.5, 0); this.chaoLuz.position.y = 0.016; this.base.add(this.feixe, this.chaoLuz)
    this.chamar((i, k) => [this.x(i, k), 0, 0])
    // uma luzinha à frente de cada pessoa: apaga-se quando ela sai
    this.e.gente.forEach((g, i) => { const m = mat('#1a2a4a', 0.3, 0, { emissive: '#7dff5a', emissiveIntensity: 1.6 }), l = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), m); l.position.set(this.x(i, n), 0.05, 1.45); this.base.add(l); this.lampadas.set(g.id, m) })
  }
  private passoX(n: number) { return n > 11 ? 0.72 : 0.86 }
  private x(i: number, n: number) { return (i - (n - 1) / 2) * this.passoX(n) }
  protected mudou(a: EstadoLaser) {
    if (this.outros(a)) { this.choque.clear(); this.por() }
    for (const [id, i] of Object.entries(this.e.tocou)) if (i !== (a.tocou[id] ?? -1) && this.e.fase !== 'pronto') {
      const q = this.atores.get(id); if (!q) continue
      this.choque.set(id, 0); this.abana = Math.max(this.abana, 0.5); for (let k = 0; k < 14; k++) this.fagulhas.solta(q.p.x, 0.15, q.p.z, [0, 3, 0], 3, 0.05, 0.8)
    }
    // quem empatou na última passagem também ganha: volta ao palco
    if (this.e.fase === 'fim') for (const q of this.atores.values()) if (q.fora && this.e.vivos.includes(q.b.g.id)) { q.fora = false; q.voa = -1; q.rola = 0; q.p.set(this.x(q.i, this.e.gente.length), 0, 0); q.b.grupo.visible = true; this.nuvem(q.p.x, 0.4, 0, 6) }
    for (const q of this.atores.values()) if (!q.fora && this.e.fase !== 'pronto' && !this.e.vivos.includes(q.b.g.id)) { this.nuvem(q.p.x, 0.4, q.p.z); this.lanca(q, [(acaso(q.i) - 0.5) * 3, 7.5, -3.4]) }
  }
  protected passo(dt: number) {
    const { e, tempo: T } = this, joga = e.fase === 'jogo' && e.fim !== null, t = joga ? LASER_S * 1000 - (e.fim! - Date.now()) : -1
    const u = joga ? voltaLaser(e.passagens, t) : 0.5 + Math.sin(T * 1.1) * 0.06, ang = u * Math.PI * 2, y = ALTO - Math.cos(ang) * RAIO, z = Math.sin(ang) * RAIO
    for (const b of this.bracos) b.rotation.x = -ang
    const liga = e.fase !== 'fim'; this.feixe.visible = liga; this.feixe.position.set(0, y, z); this.feixe.scale.set(1, 1 + 0.25 * Math.sin(T * 60), 1 + 0.25 * Math.sin(T * 60))
    const perto = Math.max(0, 1 - y / 1.1); this.chaoLuz.position.z = limita(z, -1.6, 1.6); (this.chaoLuz.material as THREE.MeshBasicMaterial).opacity = liga ? 0.15 + perto : 0; this.luz.position.set(0, y + 0.2, z + 0.4); this.luz.intensity = liga ? 3 + perto * 9 : 0
    // as passagens à volta de agora, para saltar à frente do laser
    const meio = (k: number) => limita(saltoLaser(e.passagens, k).ate * 0.6, 125, 230), i = joga ? e.passagens.findIndex((p, k) => p > t - meio(k) * 1.2) : -1, M = i >= 0 ? meio(i) : 230, falta = i >= 0 ? e.passagens[i] - t : 9999
    for (const a of this.atores.values()) {
      const id = a.b.g.id
      if (a.voa >= 0) { if (a.b.grupo.visible) this.voar(a, dt); continue }
      a.p.y = 0; this.vira(a, FRENTE, dt)
      const c = (this.choque.get(id) ?? 9) + dt; this.choque.set(id, c)
      if (c < 0.75) { const s = Math.sin(T * 70 + a.i); a.b.pose({ be: 1.9 + s * 0.4, bd: 1.9 - s * 0.4, abre: 0.6, pe: 0.3 * s, pd: -0.3 * s, estica: s * 0.08, salta: 0.06, gesto: 'choque' }); a.b.humor = 'susto'; a.b.gira = s * 0.2; if (Math.random() < 0.3) this.fagulhas.solta(a.p.x, 0.5, a.p.z, [0, 1, 0], 2, 0.035, 0.4); continue }
      if (e.fase === 'fim') { const v = e.vivos.indexOf(id); if (!this.vai(a, (v - (e.vivos.length - 1) / 2) * Math.min(0.95, (this.larg - 1) / e.vivos.length), 0.2, dt)) a.b.festeja(T); continue }
      const f = falta + (acaso(a.i * 31 + i * 7) - 0.5) * M * 0.35, no = f < M && f > -M
      if (joga && no) { const h = 1 - (f / M) ** 2; a.p.y = h * 0.62; a.b.pose({ be: 1.6 + h, bd: 1.6 + h, abre: 0.3, pe: 0.55 * h, pd: 0.55 * h, je: 1.5 * h, jd: 1.5 * h, estica: 0.07 * h, gesto: 'pula' }); a.b.humor = h > 0.7 ? 'esforco' : 'feliz' }
      else if (joga && f >= M && f < M * 1.8) { const h = 1 - Math.abs(f - M * 1.4) / (M * 0.4); a.b.pose({ be: -0.6 * h, bd: -0.6 * h, pe: 0.6 * h, pd: 0.6 * h, je: 1 * h, jd: 1 * h, inclina: 0.2 * h, estica: -0.09 * h, gesto: 'agacha' }); a.b.humor = 'serio' }
      else { const s = Math.sin(T * 7 + a.i); a.b.pose({ be: 0.6 + s * 0.12, bd: 0.6 - s * 0.12, abre: 0.2, ce: 1.1, cd: 1.1, je: 0.22 + s * 0.08, jd: 0.22 - s * 0.08, gesto: 'pronto' }) }
    }
    for (const [id, m] of this.lampadas) m.emissiveIntensity = e.fase === 'pronto' || e.vivos.includes(id) ? 1.8 : 0
    const vence = e.fase === 'fim'; if (vence) this.festa(this.larg, 5)
    this.enquadrar(vence ? Math.min(this.larg + 2.3, 7 + e.vivos.length * 0.6) : this.larg + 2.3, vence ? 4.2 : 5, 15); this.puxa(this.olho, 0, 4.7, 14, dt); this.puxa(this.alvo, 0, 1.25, 0, dt)
    this.acaba(dt, joga || vence ? 0.8 : 0.4, joga ? 0.7 : 1)
  }
}
