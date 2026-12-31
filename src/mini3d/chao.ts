import * as THREE from 'three'
import { CAI_MS, CAIR_S, LADO_CHAO, LADRILHOS, SIMBOLOS } from '../engine/arena'
import { Arena3D, FRENTE, acaso, type EstadoArena } from './arena3d'
import { degrade } from './cenario'
import { malha, mat, suave, tela, type OpcoesPalco } from './palco'
import { junta } from './pecas'

export interface EstadoChao extends EstadoArena { fase: 'pronto' | 'decorar' | 'escolher' | 'cair' | 'fim'; mapa: number[]; alvo: number | null; escolhas: Record<string, number>; aguentou: boolean }
const LADO = 1.8, PASSO = 2.12, CORES = ['#ffd400', '#b06bff', '#ff4f8f', '#3f8cff', '#ff9a2f', '#3fd06a', '#ff5a4a', '#29cfe8', '#ffe45c', '#a5e04a', '#ff86c4', '#8f7bff']
const sitio = (i: number): [number, number] => [((i % LADO_CHAO) - (LADO_CHAO - 1) / 2) * PASSO, (Math.floor(i / LADO_CHAO) - (LADO_CHAO - 1) / 2) * PASSO]

/** Ilhas no céu: viram-se para esconder os símbolos e as erradas caem. */
export class Chao3D extends Arena3D<EstadoChao> {
  private pecas: { g: THREE.Group; vira: number; y: number; v: number; frente: THREE.MeshStandardMaterial; simbolo: number }[] = []
  private nuvens: THREE.Mesh[] = []
  private baloes: THREE.Group[] = []
  private fotos: THREE.Texture[] = []
  private desde = 0
  private caiu = false
  constructor(o: OpcoesPalco, e: EstadoChao) { super(o, e) }

  protected montar() {
    this.escala = 1.05
    this.cena.background = degrade(['#2a62d8', '#7fb6ff', '#ffc9dd', '#ffe3b0']); this.cena.fog = new THREE.Fog('#cfe0ff', 26, 70); this.ambiente(0.4, '#5f86d8'); this.efeitos('#ffffff', -40)
    this.foco('#fff1d6', 270, [5, 15, 9], [0, 0, 1], 0.72); this.cena.add(new THREE.HemisphereLight('#ffffff', '#7f8cf0', 0.8))
    const sol = new THREE.DirectionalLight('#ffe6c0', 0.5); sol.position.set(6, 9, 8); this.cena.add(sol)
    this.fotos = SIMBOLOS.map(([e], i) => tela(512, 512, x => {
      x.fillStyle = CORES[i]; x.fillRect(0, 0, 512, 512); x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.arc(256, 256, 205, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 16; x.strokeRect(20, 20, 472, 472)
      x.font = '280px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const m = x.measureText(e); x.fillStyle = '#2a0038'; x.fillText(e, 256, 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
    }))
    const verso = tela(512, 512, x => { const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, '#7a35e0'); g.addColorStop(1, '#5219a8'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 14; x.strokeRect(20, 20, 472, 472); x.fillStyle = 'rgba(255,255,255,.2)'; x.font = '330px Shrikhand, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 256, 276) })
    const lado = mat('#ffffff', 0.45), tras = mat('#ffffff', 0.4, 0, { map: verso })
    for (let i = 0; i < LADRILHOS; i++) {
      const g = new THREE.Group(), frente = mat('#ffffff', 0.4, 0, { map: this.fotos[i % this.fotos.length] }), c = malha(new THREE.BoxGeometry(LADO, 0.34, LADO), [lado, lado, frente, tras, lado, lado] as unknown as THREE.Material)
      const [x, z] = sitio(i); g.position.set(x, 0, z); g.add(c); this.cena.add(g); this.pecas.push({ g, vira: Math.PI, y: 0, v: 0, frente, simbolo: -1 })
    }
    // varanda de partida, à frente
    const v = malha(new THREE.BoxGeometry(9.4, 0.4, 1.7), mat('#ffffff', 0.4, 0, { map: (() => { const t = tela(512, 128, x => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#ff5fae' : '#ff86c4'; x.fillRect(i * 32, j * 32, 32, 32) } }); return t })() })); v.position.set(0, -0.2, 5.5); this.cena.add(v)
    // ilhas por baixo, para tudo parecer pousado nas nuvens
    const branco = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#c9d8ff', emissiveIntensity: 0.35 })
    for (let k = 0; k < 16; k++) {
      const gs = Array.from({ length: 6 }, (_, q) => new THREE.SphereGeometry(0.8 + acaso(k * 9 + q) * 0.9, 16, 12).scale(1.25, 0.72, 1).translate((q - 2.5) * 0.95, acaso(k * 5 + q) * 0.55, (acaso(k * 3 + q) - 0.5) * 1.1)), m = new THREE.Mesh(junta(gs), branco)
      const fundo = k < 8; m.position.set((acaso(k) - 0.5) * 34, fundo ? -2.5 + acaso(k + 40) * 5 : -7 - acaso(k + 40) * 3, fundo ? -11 - acaso(k + 70) * 12 : -4 + acaso(k + 70) * 10); m.scale.setScalar(0.8 + acaso(k + 20) * 0.9); m.userData.x = m.position.x; this.nuvens.push(m); this.cena.add(m)
    }
    ;[[-8.6, -2.6, -6, '#ff4f8f'], [8.9, -2.2, -7, '#ffd400'], [7.2, -5.5, -17, '#29cfe8']].forEach(([x, y, z, c]) => {
      const g = new THREE.Group(), pano = tela(512, 64, q => { for (let i = 0; i < 12; i++) { q.fillStyle = i % 2 ? '#ffffff' : c as string; q.fillRect((i * 512) / 12, 0, 43, 64) } }), b = new THREE.Mesh(new THREE.SphereGeometry(1.5, 36, 24).scale(1, 1.12, 1), mat('#ffffff', 0.55, 0, { map: pano })), saia = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 0.9, 30, 1, true), mat(c as string, 0.6, 0, { side: THREE.DoubleSide })), cesto = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.55), mat('#a4632f', 0.9))
      saia.position.y = -1.5; cesto.position.y = -2.5; g.add(b, saia, cesto); g.position.set(x as number, y as number, z as number); g.userData.y = y; this.baloes.push(g); this.cena.add(g)
    })
    this.chamar((i, n) => this.varanda(i, n)); this.pintar()
  }
  private varanda(i: number, n: number): [number, number, number] { const linhas = n > 9 ? 2 : 1, k = Math.ceil(n / linhas), l = Math.floor(i / k), q = l === linhas - 1 ? n - l * k : k; return [((i % k) - (q - 1) / 2) * Math.min(1.05, 8.6 / k), 0, 5.5 + (linhas === 2 ? (l ? 0.42 : -0.38) : 0)] }
  /** Enquanto se escolhe, nem a TV sabe o que está por baixo: os símbolos vêm antes e depois. */
  private pintar() { if (this.e.mapa.length) this.pecas.forEach((p, i) => { const s = this.e.mapa[i]; if (s !== p.simbolo) { p.simbolo = s; p.frente.map = this.fotos[s]; p.frente.needsUpdate = true } }) }
  protected mudou(a: EstadoChao) {
    if (this.outros(a)) this.chamar((i, n) => this.varanda(i, n))
    if (this.e.fase !== a.fase) { this.desde = 0; this.caiu = false }
    this.pintar()
  }
  /** Lugares à volta do centro do ladrilho, para não ficarem uns dentro dos outros. */
  private monte(k: number, n: number): [number, number] { if (n === 1) return [0, 0]; const r = Math.min(0.66, 0.26 + 0.06 * n) * Math.sqrt((k + 0.6) / n), a = k * 2.4; return [Math.cos(a) * r, Math.sin(a) * r] }
  protected passo(dt: number) {
    const { e, tempo: T } = this, vivos = this.vivos(); this.desde += dt
    if (e.fase === 'cair' && e.fim !== null) this.desde = Math.max(this.desde, CAIR_S - (e.fim - Date.now()) / 1000)
    const cai = e.fase === 'cair' && this.desde > CAI_MS / 1000, errado = (i: number) => e.alvo !== null && e.mapa[i] !== e.alvo
    if (cai && !this.caiu) { this.caiu = true; this.abana = 0.9 }
    this.pecas.forEach((p, i) => {
      // o símbolo vê-se ao decorar e outra vez mesmo antes de cair
      const ve = e.fase === 'decorar' ? suave(0.05, 0.4, this.desde - i * 0.012) : e.fase === 'cair' ? suave(0.3, 0.75, this.desde - i * 0.012) : e.fase === 'fim' ? 1 : 0
      const alvo = Math.PI * (1 - ve); p.vira += (alvo - p.vira) * (1 - Math.exp(-dt * 14))
      if (cai && errado(i) && !e.aguentou && this.desde > CAI_MS / 1000 + acaso(i) * 0.16) { p.v += 22 * dt; p.y -= p.v * dt } else if (e.fase !== 'cair') { p.v = 0; p.y += (0 - p.y) * (1 - Math.exp(-dt * 6)) }
      const treme = e.fase === 'cair' && errado(i) && this.desde > 0.9 && this.desde < CAI_MS / 1000 + (e.aguentou ? 0.8 : 0) ? 0.05 : 0
      p.g.position.y = p.y - 0.17 + Math.sin(T * 1.3 + i) * 0.04 + Math.sin(p.vira) * 0.55 + treme * Math.sin(T * 70 + i); p.g.rotation.set(p.vira, 0, treme * 0.5 * Math.sin(T * 60 + i * 2) + (p.y < -0.1 ? p.y * 0.05 * (i % 2 ? 1 : -1) : 0)); p.g.visible = p.y > -30
    })
    const por: string[][] = Array.from({ length: LADRILHOS }, () => []); if (e.fase === 'escolher' || e.fase === 'cair') for (const a of vivos) { const q = e.escolhas[a.b.g.id]; if (q !== undefined) por[q].push(a.b.g.id) }
    vivos.forEach((a, i) => {
      if (a.voa >= 0) return
      const id = a.b.g.id, q = e.escolhas[id]
      if ((e.fase === 'escolher' || e.fase === 'cair') && q !== undefined) {
        const [cx, cz] = sitio(q), [mx, mz] = this.monte(por[q].indexOf(id), por[q].length), anda = this.vai(a, cx + mx, cz + mz, dt, 9), p = this.pecas[q]
        // salta quando a peça se vira debaixo dos pés
        const pula = Math.sin(p.vira); a.p.y = p.y + Math.max(0, pula) * 1.5
        if (cai && !e.aguentou && errado(q)) { if (this.desde > CAI_MS / 1000 + 0.42) return this.lanca(a, [0, 1.5, 0]); a.p.y = 0; const s = Math.sin(T * 34); a.b.pose({ be: 2 + s * 0.8, bd: 2 - s * 0.8, abre: 0.4, pe: s * 0.6, pd: -s * 0.6, gesto: 'pedala' }); a.b.humor = 'susto'; return }
        if (!anda) { this.vira(a, FRENTE, dt); if (e.fase === 'cair' && this.desde > 0.9 && !errado(q)) a.b.festeja(T); else if (e.fase === 'cair') { const s = Math.sin(T * 20 + a.i); a.b.pose({ be: 1 + s * 0.2, bd: 1 - s * 0.2, abre: 0.6, je: 0.4, jd: 0.4, gesto: 'treme' }); a.b.humor = 'susto' } else a.b.parado(T + a.i) }
        return
      }
      if (e.fase === 'fim') { a.p.y += (0 - a.p.y) * 0.2; const [x, z] = [(i - (vivos.length - 1) / 2) * Math.min(1, 7 / vivos.length), 0]; if (!this.vai(a, x, z, dt)) { this.vira(a, FRENTE, dt); a.b.festeja(T) } return }
      // quem não escolheu fica na varanda, que também cai para ele
      if (cai && !e.aguentou && q === undefined) { this.nuvem(a.p.x, 0.3, a.p.z, 5); return this.lanca(a, [(acaso(a.i) - 0.5) * 3, 6, 2.5]) }
      const [x, , z] = this.varanda(i, vivos.length); a.p.y += (0 - a.p.y) * (1 - Math.exp(-dt * 9)); if (!this.vai(a, x, z, dt, 8)) { this.vira(a, e.fase === 'decorar' || e.fase === 'escolher' ? -FRENTE + 0.35 : FRENTE, dt); a.b.parado(T + a.i) }
    })
    for (const a of this.atores.values()) if (a.voa >= 0 && a.b.grupo.visible) this.voar(a, dt, 16, 2)
    for (const m of this.nuvens) m.position.x = (((m.userData.x as number) + T * 0.22 + 20) % 40) - 20
    this.baloes.forEach((b, i) => { b.position.y = (b.userData.y as number) + Math.sin(T * 0.5 + i * 2) * 0.4; b.rotation.y = T * 0.12 + i })
    const fim = e.fase === 'fim'; if (fim) this.festa(9, 6)
    const longe = e.fase === 'escolher' || e.fase === 'cair'; this.enquadrar(fim ? 9 : longe ? 12.3 : 11.6, fim ? 5.6 : longe ? 8.8 : 8.3, 17); this.puxa(this.olho, 0, fim ? 6.5 : 11.2, fim ? 14.5 : 14.2, dt); this.puxa(this.alvo, 0, fim ? 1 : -0.15, fim ? 0 : longe ? 0.65 : 1.15, dt)
    this.acaba(dt, 0)
  }
}
