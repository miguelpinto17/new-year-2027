import * as THREE from 'three'
import { CAI, CARREGA, CURTO, DEFENDE, DESVIA, DISPARA, MAX_BALAS } from '../engine/mini'
import { Arcada } from './arcada'
import { clarao } from './cenario'
import type { EstadoMini } from './estado'
import { limita, malha, mat, mistura, suave } from './palco'
import { junta } from './pecas'

/** O instante, depois de se saber a ronda, em que as coisas acontecem. Está combinado com o som e com os textos. */
const AGORA = 0.95

/** Duelos às rondas: guarda quando chegou a última e como estava tudo antes dela. */
abstract class AsRondas extends Arcada {
  protected botoes = false
  protected desde = -9
  protected era = { balas: [0, 0], pos: 0 }
  protected bateu = false
  protected mudou(a: EstadoMini) {
    const r = this.e.ron
    if (r && r.lances.length > (a.ron?.lances.length ?? 0)) { this.desde = this.tempo; this.bateu = false; this.era = { balas: a.ron?.balas ?? [0, 0], pos: a.ron?.pos ?? 0 } }
  }
  /** de frente um para o outro, um pouco virados para quem vê */
  protected virar(i: number, vira = 0.5) { this.b[i].grupo.rotation.y = i ? -Math.PI + vira : -vira }
  protected choque(x: number, y: number, z: number, n: number) { for (let k = 0; k < n; k++) this.faiscas.solta(x, y, z, [0, 1.6, 0.4], 2.4, 0.09, 0.6) }
}

/** Pistola de cowboys: ao pôr do sol, de escudo ou de revólver na mão. */
export class Pistola3D extends AsRondas {
  protected tipo = 'pistola' as const
  protected x = 2.9
  protected ceu = ['#2a0a4a', '#8a1a6a', '#ff7a2a']
  private arma: THREE.Group[] = []
  private escudo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
  private balas: THREE.Mesh[][] = []
  private tiro: THREE.Mesh[] = []
  private clarao: THREE.Sprite[] = []
  protected cenario() {
    const aco = mat('#cfc8d8', 0.25, 0.9), pau = mat('#7a4320', 0.5), verde = mat('#3f8a4a', 0.7), latao = mat('#ffc23a', 0.25, 0.6, { emissive: '#7a4a00', emissiveIntensity: 0.5 })
    for (const [x, z, e] of [[-5.2, -1.6, 1], [5.3, -1.9, 1.15], [0.2, -2.1, 0.8]]) {
      const g = junta([new THREE.CapsuleGeometry(0.26, 1.9, 6, 14).translate(0, 1.1, 0), new THREE.CapsuleGeometry(0.15, 0.5, 6, 12).rotateZ(Math.PI / 2).translate(0.42, 0.95, 0), new THREE.CapsuleGeometry(0.15, 0.6, 6, 12).translate(0.72, 1.3, 0), new THREE.CapsuleGeometry(0.14, 0.4, 6, 12).rotateZ(Math.PI / 2).translate(-0.4, 1.25, 0), new THREE.CapsuleGeometry(0.14, 0.4, 6, 12).translate(-0.64, 1.52, 0)])
      const c = malha(g, verde); c.position.set(x, 0, z); c.scale.setScalar(e); this.cena.add(c)
    }
    this.b.forEach((b, i) => {
      // o cano segue o braço, que aponta para baixo quando está em repouso
      const a = new THREE.Group(); a.add(malha(new THREE.CylinderGeometry(0.022, 0.026, 0.3, 14).translate(0, -0.2, 0), aco), malha(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 14).translate(0, -0.05, 0), aco), malha(new THREE.BoxGeometry(0.16, 0.05, 0.045).rotateZ(0.25).translate(-0.08, 0.02, 0), pau))
      a.position.set(0, -0.3, 0); (i ? b.bracoD : b.bracoE).add(a); this.arma.push(a)
      const s = i ? -1 : 1
      const e = new THREE.Mesh(new THREE.SphereGeometry(1.05, 32, 20, 0, Math.PI * 2, 0, 0.95).rotateZ(-Math.PI / 2 * s) as THREE.BufferGeometry, new THREE.MeshStandardMaterial({ color: this.op.cores[i], emissive: this.op.cores[i], emissiveIntensity: 0.5, transparent: true, opacity: 0.45, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }))
      e.position.set(-s * this.x + s * 0.1, 1.05, 0.2); this.cena.add(e); this.escudo.push(e)
      this.balas.push(Array.from({ length: MAX_BALAS }, (_, k) => { const m = malha(new THREE.CapsuleGeometry(0.085, 0.2, 6, 14), latao, false); m.position.set(-s * this.x + (k - 1) * 0.34, 2.6, 0.1); this.cena.add(m); return m }))
      const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.5, 6, 12).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2b0' })); t.visible = false; this.cena.add(t); this.tiro.push(t)
      const c = clarao('#ffd070', 2.2, 0); c.position.set(-s * (this.x - 1), 1.35, 0.4); this.cena.add(c); this.clarao.push(c)
    })
  }
  protected vez(dt: number) {
    const { tempo: T, e } = this, r = e.ron, t = T - this.desde, mostra = !!r?.lances.length && (r.fase === 'mostra' || !e.aJogar), l = r?.lances[r.lances.length - 1]
    const g = r?.ganha ?? null, voo = suave(AGORA, AGORA + 0.16, t)
    const dispara = (i: number) => mostra && l![i] === DISPARA && this.era.balas[i] > 0
    if (mostra && !this.bateu && t > AGORA + 0.16) {
      this.bateu = true
      if (dispara(0) && dispara(1) && g === null) this.choque(0, 1.35, 0.3, 40)
      else for (const i of [0, 1]) if (dispara(i)) this.choque((i ? -1 : 1) * (this.x - 0.9), 1.35, 0.3, g === i ? 45 : 22)
    }
    const caiu = g !== null && mostra && t > AGORA + 0.14
    this.animo = caiu ? 1 : mostra ? 0.05 : 0.2
    if (caiu && t > 1.6) this.festa(dt, g)
    this.b.forEach((b, i) => {
      const s = i ? -1 : 1, v = mostra ? l![i] : -1, saca = suave(AGORA - 0.22, AGORA - 0.04, t), recuo = dispara(i) ? Math.exp(-Math.max(0, t - AGORA) * 9) * (t > AGORA ? 1 : 0) : 0
      this.virar(i); b.grupo.position.set(-s * this.x, 0.03, 0.1)
      const braco = (meu: number, outro: number) => (i ? { bd: meu, be: outro, cd: 0, ce: 0.7 } : { be: meu, bd: outro, ce: 0, cd: 0.7 })
      this.arma[i].visible = (v !== DEFENDE || t < AGORA - 0.2) && !(caiu && t > 1.6 && i === g)
      if (g !== null && caiu && i !== g) {
        const k = suave(AGORA + 0.14, AGORA + 0.6, t); b.pose({ ...braco(1.2 * k, 2 * k), inclina: -1.42 * k, salta: 0.17 * k + Math.sin(k * Math.PI) * 0.25, pe: 0.3 * k, pd: 0.1, gesto: 'cai' }); b.humor = 'susto'
      } else if (caiu && t > 1.6) { b.festeja(T); b.grupo.rotation.y = -Math.PI / 2 }
      else if (!mostra || t < AGORA - 0.22) {
        const treme = Math.sin(T * 9 + i * 2) * 0.05; b.pose({ ...braco(0.35 + treme, 0.3 - treme), abre: 0.35, je: 0.18, jd: 0.18, pe: 0.12, pd: -0.12, inclina: 0.06, salta: Math.abs(Math.sin(T * 2.4 + i)) * 0.02, gesto: 'saca' }); b.humor = 'serio'
      } else if (v === DISPARA) { b.pose({ ...braco(mistura(0.35, 1.57, saca) + recuo * 0.6, 0.2), abre: 0, pe: 0.3, pd: -0.3, inclina: 0.05 - recuo * 0.2, gesto: 'dispara' }); b.humor = 'esforco' }
      else if (v === DEFENDE) { b.pose({ be: 1.5, bd: 1.5, ce: 1.3, cd: 1.3, je: 0.8, jd: 0.8, inclina: 0.15, gesto: 'defende' }); b.humor = 'susto' }
      else { const k = Math.max(0, t - AGORA + 0.2); b.pose({ ...braco(1.1, 1.3), salta: Math.abs(Math.sin(k * 6)) * 0.06 * (k < 1 ? 1 : 0), gesto: 'carrega' }); b.humor = 'riso' }
      const abre = v === DEFENDE ? suave(AGORA - 0.25, AGORA - 0.05, t) * (caiu && g !== i ? 1 - suave(AGORA + 0.14, AGORA + 0.3, t) : 1) : 0
      this.escudo[i].visible = abre > 0.01; this.escudo[i].scale.setScalar(Math.max(0.01, abre)); this.escudo[i].material.emissiveIntensity = 0.4 + (dispara(1 - i) ? 1.4 * Math.exp(-Math.abs(t - AGORA - 0.16) * 7) : 0)
      const n = mostra && t < AGORA ? this.era.balas[i] : r?.balas[i] ?? 0
      this.balas[i].forEach((m, k) => { const alvo = k < n ? 1 : 0.0001, q = 1 - Math.exp(-dt * 12); m.scale.setScalar(mistura(m.scale.x, alvo, q)); m.visible = m.scale.x > 0.02; m.rotation.y = T * 1.5; m.rotation.z = 0.2; m.position.y = 2.6 + Math.sin(T * 2.2 + k * 0.7) * 0.05 + (n >= MAX_BALAS ? Math.abs(Math.sin(T * 6 + k)) * 0.1 : 0) })
      // a bala vai até ao outro, ou até meio se as duas chocarem
      const choca = dispara(0) && dispara(1) && g === null, longe = choca ? this.x - 0.2 : 2 * this.x - 1.6, p = this.tiro[i]
      p.visible = dispara(i) && t > AGORA && voo < 1; p.position.set(-s * (this.x - 1) + s * longe * voo, 1.38, 0.3); p.scale.setScalar(this.era.balas[i] >= MAX_BALAS ? 2.2 : 1)
      this.clarao[i].material.opacity = recuo
    })
    // carregar vê-se: uma faísca dourada junto às balas
    if (mostra && t > AGORA && t < AGORA + dt * 1.5) l!.forEach((v, i) => { if (v === CARREGA) this.choque((i ? 1 : -1) * this.x, 2.6, 0.2, 10) })
  }
}

const RAIO = 2.5
/** Sumo: dois bonecos bem alimentados numa arena redonda. */
export class Sumo3D extends AsRondas {
  protected tipo = 'sumo' as const
  protected x = 1.15
  private pos = 0
  protected cenario() {
    const barro = malha(new THREE.CylinderGeometry(RAIO + 0.25, RAIO + 0.5, 0.4, 64), mat('#d8a468', 0.85)); barro.position.set(0, 0.2, 0); this.cena.add(barro)
    const corda = malha(new THREE.TorusGeometry(RAIO, 0.085, 12, 72).rotateX(Math.PI / 2), mat('#f6e7c0', 0.8)); corda.position.set(0, 0.42, 0); this.cena.add(corda)
    this.op.cores.forEach((cor, i) => { const f = malha(new THREE.BoxGeometry(0.1, 0.02, 0.9), mat(cor, 0.5), false); f.position.set(i ? 0.42 : -0.42, 0.41, 0); this.cena.add(f) })
    // mais largos do que altos
    for (const b of this.b) b.grupo.scale.set(2.15, 1.7, 2.3)
  }
  protected vez(dt: number) {
    const { tempo: T, e } = this, r = e.ron, t = T - this.desde, mostra = !!r?.lances.length && (r.fase === 'mostra' || !e.aJogar), l = r?.lances[r.lances.length - 1] ?? [0, 0]
    const g = r?.ganha ?? null, foi = suave(AGORA - 0.15, AGORA + 0.05, t), arrasta = suave(AGORA, AGORA + 0.75, t), alvo = mostra ? mistura(this.era.pos, r!.pos, arrasta) : r?.pos ?? 0
    this.pos = mistura(this.pos, alvo, 1 - Math.exp(-dt * 14))
    const empurra = (i: number) => mostra && l[i] > 0 && l[i] < DESVIA, desvia = (i: number) => mostra && l[i] === DESVIA
    // foi enganado: passa pelo outro e fica sem apoio
    const falhou = (i: number) => empurra(i) && desvia(1 - i) && l[i] >= CURTO
    if (mostra && !this.bateu && t > AGORA + 0.03) { this.bateu = true; if (!falhou(0) && !falhou(1) && (empurra(0) || empurra(1))) this.choque((this.pos / 100) * (RAIO - 0.95), 1.5, 0.5, 26) }
    const acabou = g !== null && mostra && t > AGORA + 0.5
    this.animo = acabou ? 1 : mostra ? 0.7 : 0.35
    if (acabou && t > 1.8) this.festa(dt, g)
    const meio = (this.pos / 100) * (RAIO - 0.95)
    this.b.forEach((b, i) => {
      const s = i ? -1 : 1, volta = suave(2, 2.6, t), perde = g !== null && i !== g && mostra
      this.virar(i, 0.55)
      let x = meio - s * (this.x + (mostra ? 0 : 0.12)), z = 0.1, y = 0.42
      if (empurra(i)) x += s * 0.1 * foi * (1 - volta)
      if (desvia(i)) z -= 1.15 * foi * (1 - volta)
      if (falhou(i)) x += s * 1.25 * foi * (l[i] >= CAI ? 1 : 1 - volta)
      if (perde && t > AGORA) {
        // sai da arena e fica sentado no chão, virado para quem vê
        const k = suave(AGORA + 0.1, AGORA + 0.8, t), frente = falhou(i) ? 1 : -1, fora = s * frente * (RAIO + 1.4), senta = suave(0.55, 1, k), voa = Math.sin(k * Math.PI)
        x = mistura(x, fora, k); z = mistura(z, 0.7, k); y = 0.42 - 0.9 * senta + voa * 0.6; b.grupo.rotation.y = mistura(b.grupo.rotation.y, -Math.PI / 2 + s * frente * 0.35, k)
        const tonto = Math.sin(T * 3) * 0.08 * senta
        b.pose({ be: mistura(2.2, 0.3, senta), bd: mistura(1.8, 0.3, senta), abre: 0.4, inclina: frente * 0.9 * voa - 0.12 * senta, pe: mistura(0.4 * k, 1.5, senta), pd: mistura(-0.2 * k, 1.35, senta), gesto: 'cai' }); b.gira = tonto; b.humor = t > AGORA + 1.6 ? 'triste' : 'susto'
      } else if (acabou && t > 1.8) { b.festeja(T); b.grupo.rotation.y = -Math.PI / 2 }
      else if (falhou(i) && t > AGORA - 0.15) { const k = foi * (1 - volta); b.pose({ be: 1.6 + Math.sin(T * 20) * 0.4 * k, bd: 1.6 - Math.sin(T * 20) * 0.4 * k, inclina: 0.55 * k, pe: 0.5 * k, pd: -0.5 * k, gesto: 'tropeca' }); b.humor = 'susto' }
      else if (empurra(i) && t > AGORA - 0.15) { const f = 1 - volta; b.pose({ be: 1.5 * f, bd: 1.5 * f, ce: 0.15, cd: 0.15, abre: 0, inclina: 0.2 * f, pe: 0.35 * f, pd: -0.45 * f, je: 0.3, jd: 0.2, salta: Math.abs(Math.sin(T * 14)) * 0.03 * f, gesto: 'empurra' }); b.humor = 'esforco' }
      else if (desvia(i) && t > AGORA - 0.15) { b.pose({ be: 0.8, bd: 0.8, abre: 0.7, je: 0.4, jd: 0.4, salta: Math.sin(foi * Math.PI) * 0.12, gesto: 'desvia' }); b.humor = falhou(1 - i) ? 'riso' : 'susto' }
      else {
        // o bater de pés antes de cada embate
        const p = Math.sin(T * 3.4 + i * Math.PI), sobe = Math.max(0, p); b.pose({ be: 0.7, bd: 0.7, abre: 0.4, ce: 1, cd: 1, pe: i ? 0 : sobe * 0.4, pd: i ? sobe * 0.4 : 0, je: 0.6, jd: 0.6, inclina: 0.2, estica: -0.05 - limita(p, 0, 1) * 0.04, gesto: 'guarda' }); b.humor = 'serio'
      }
      b.grupo.position.set(x, y, z)
    })
  }
}
