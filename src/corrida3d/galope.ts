import * as THREE from 'three'

/** Mesma ordem que em scripts/modelos.mjs. */
export const OSSOS = ['garupa', 'tronco', 'pescoco1', 'pescoco2', 'cabeca',
  'fbE', 'fjE', 'fcE', 'fpE', 'fbD', 'fjD', 'fcD', 'fpD', 'tbE', 'tjE', 'tcE', 'tpE', 'tbD', 'tjD', 'tcD', 'tpD'] as const
type Osso = (typeof OSSOS)[number]

const P: Record<string, [number, number]> = {
  garupa: [-0.3, 1.3], tronco: [-0.15, 1.3], pescoco1: [0.55, 1.33], pescoco2: [1, 1.62], cabeca: [1.33, 1.83],
  fb: [0.46, 1.4], fj: [0.42, 0.98], fc: [0.452, 0.545], fp: [0.455, 0.19],
  tb: [-0.6, 1.28], tj: [-0.44, 0.99], tc: [-0.775, 0.585], tp: [-0.757, 0.19],
}
const PAI: Record<string, string> = { tronco: 'garupa', pescoco1: 'tronco', pescoco2: 'pescoco1', cabeca: 'pescoco2', fb: 'tronco', fj: 'fb', fc: 'fj', fp: 'fc', tb: 'garupa', tj: 'tb', tc: 'tj', tp: 'tc' }
const Z: Record<string, number> = { fb: 0.15, fj: 0.16, fc: 0.15, fp: 0.15, tb: 0.13, tj: 0.16, tc: 0.15, tp: 0.15 }
const lado = (n: string) => (/^[ft].[ED]$/.test(n) ? n.slice(0, 2) : n)

export type Esqueleto = { ossos: THREE.Bone[]; por: Record<Osso, THREE.Bone>; raiz: THREE.Bone }
export function esqueleto(): Esqueleto {
  const por = {} as Record<Osso, THREE.Bone>
  const ossos = OSSOS.map(n => {
    const b = new THREE.Bone()
    const l = lado(n), s = n === l ? 0 : n.endsWith('E') ? 1 : -1
    const pai = PAI[l]
    const [x, y] = P[l], [px, py] = pai ? P[pai] : [0, 0]
    b.position.set(x - px, y - py, ((Z[l] ?? 0) - (pai ? Z[pai] ?? 0 : 0)) * s)
    por[n] = b
    if (pai) por[(Z[pai] ? pai + n.slice(2) : pai) as Osso].add(b)
    return b
  })
  return { ossos, por, raiz: por.garupa }
}

const { sin, cos, PI, hypot, atan2, acos, min, max } = Math
const suave = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ang = (a: string, b: string) => atan2(P[b][1] - P[a][1], P[b][0] - P[a][0])
const dist = (a: string, b: string) => hypot(P[b][1] - P[a][1], P[b][0] - P[a][0])
const F = { a1: ang('fj', 'fc'), a2: ang('fc', 'fp'), l1: dist('fj', 'fc'), l2: dist('fc', 'fp') }
const T = { a1: ang('tj', 'tc'), a2: ang('tc', 'tp'), l1: dist('tj', 'tc'), l2: dist('tc', 'tp') }

/** Parte da passada em que cada casco pousa: traseiros, um instante, dianteiros, e depois os quatro no ar. */
const POUSA = { tE: 0, tD: 0.13, fE: 0.36, fD: 0.51 }
const APOIO = 0.24

/** Caminho do boleto numa passada; u = 0 quando o casco pousa. Devolve também a inclinação do casco. */
function caminho(u: number, frente: number, tras: number, alto: number, recolhe: number): [number, number, number] {
  if (u < APOIO) {
    const t = u / APOIO
    return [mix(frente, -tras, t), 0.17 - 0.035 * sin(PI * min(1, t * 1.15)) + 0.09 * suave(0.72, 1, t), mix(0.12, -0.75, suave(0.6, 1, t))]
  }
  const t = (u - APOIO) / (1 - APOIO)
  const x = mix(-tras, frente, suave(0.05, 0.9, t)) + 0.13 * sin(PI * suave(0.55, 1, t)) - 0.12 * sin(PI * min(1, t * 2.6))
  const y = 0.26 + (alto - 0.26) * sin(PI * min(1, t * 1.02) ** 0.72) - 0.09 * suave(0.86, 1, t)
  return [x, y, mix(-0.75, 0.12, suave(0.45, 0.97, t)) - recolhe * sin(PI * min(1, t * 1.25))]
}

const _v = { x: 0, y: 0 }
/** ponto do perfil depois de rodar os pais */
function levar(p: [number, number], eixo: [number, number], r: number, ex: number, ey: number) {
  const dx = p[0] - eixo[0], dy = p[1] - eixo[1]
  _v.x = ex + dx * cos(r) - dy * sin(r); _v.y = ey + dx * sin(r) + dy * cos(r)
  return _v
}

function perna(e: Esqueleto, l: 'E' | 'D', tras: boolean, base: { x: number; y: number }, rPai: number, rB: number, alvo: [number, number, number]) {
  const k = tras ? T : F, n = tras ? 't' : 'f'
  const topo = tras ? P.tb : P.fb, meio = tras ? P.tj : P.fj
  const abs = rPai + rB
  const m = levar(meio, topo, abs, base.x, base.y)
  const mx = m.x, my = m.y
  let dx = alvo[0] - mx, dy = alvo[1] - my
  const d = min(k.l1 + k.l2 - 0.004, max(0.16, hypot(dx, dy)))
  const dir = atan2(dy, dx)
  const a = acos(min(1, max(-1, (k.l1 * k.l1 + d * d - k.l2 * k.l2) / (2 * k.l1 * d))))
  // o joelho dobra para a frente, o curvilhão para trás
  const t1 = tras ? dir - a : dir + a
  dx = mx + cos(t1) * k.l1; dy = my + sin(t1) * k.l1
  const t2 = atan2(my + sin(dir) * d - dy, mx + cos(dir) * d - dx)
  const r1 = t1 - k.a1, r2 = t2 - k.a2
  e.por[`${n}b${l}` as Osso].rotation.z = rB
  e.por[`${n}j${l}` as Osso].rotation.z = r1 - abs
  e.por[`${n}c${l}` as Osso].rotation.z = r2 - r1
  e.por[`${n}p${l}` as Osso].rotation.z = alvo[2] - r2
}

/** Pose do galope. fase 0 a 1; forca 0 é parado, 1 é a fundo; tropeço 0 a 1. */
export function galopar(e: Esqueleto, fase: number, forca: number, tropeco = 0, tempo = 0) {
  const c = (d: number, n = 1) => cos(2 * PI * n * (fase - d))
  const f = forca
  const arfar = c(0.14) * 0.075 * f - tropeco * 0.13
  const dobra = c(0.93) * 0.085 * f
  const y = -0.05 * f + (0.035 * c(0.98) + 0.012 * c(0.3, 2)) * f - tropeco * 0.1
  const rG = arfar - dobra * 0.8, rT = arfar + dobra * 0.35
  const g = e.por.garupa
  g.position.set(P.garupa[0] - dobra * 0.4, P.garupa[1] + y, 0)
  g.rotation.set(0, 0, rG)
  e.por.tronco.rotation.set(0, 0, rT - rG)
  const respira = sin(tempo * 1.3) * (1 - f)
  // o pescoço estica quando os dianteiros pousam e recolhe quando os traseiros entram
  const nod = -c(0.52) * 0.09 * f
  e.por.pescoco1.rotation.set(0, sin(tempo * 0.7) * 0.05 * (1 - f), mix(0.32 + respira * 0.03, -0.05, f) + nod - arfar * 0.5 - tropeco * 0.3)
  e.por.pescoco2.rotation.set(0, sin(tempo * 0.7 + 0.6) * 0.06 * (1 - f), mix(0.05, -0.03, f) + nod * 0.4)
  e.por.cabeca.rotation.set(0, 0, mix(-0.38 + respira * 0.04, 0.12, f) - nod * 0.9 + tropeco * 0.25)

  const quadril = { ...levar(P.tb, P.garupa, rG, g.position.x, g.position.y) }
  const tronco = { ...levar(P.tronco, P.garupa, rG, g.position.x, g.position.y) }
  const ombro = { ...levar(P.fb, P.tronco, rT, tronco.x, tronco.y) }
  for (const l of ['E', 'D'] as const) {
    let u = (((fase - POUSA[`t${l}`]) % 1) + 1) % 1
    let alvo = caminho(u, 0.6, 0.62, 0.62, 0.75)
    const coxa = (0.05 + 0.4 * cos(2 * PI * (u + 0.1))) * f
    alvo = [mix(P.tp[0] + (l === 'E' ? 0.1 : -0.06), P.tb[0] + alvo[0], f), mix(0.19, alvo[1], f), alvo[2] * f]
    perna(e, l, true, quadril, rG, coxa, alvo)
    u = (((fase - POUSA[`f${l}`]) % 1) + 1) % 1
    alvo = caminho(u, 0.68, 0.52, 0.72, 1.35)
    const braco = (0.02 + 0.33 * cos(2 * PI * (u + 0.09))) * f
    alvo = [mix(P.fp[0] + (l === 'E' ? 0.05 : -0.03), P.fj[0] + alvo[0], f), mix(0.19, alvo[1], f) + tropeco * 0.05, alvo[2] * f]
    perna(e, l, false, ombro, rT, braco, alvo)
  }
}
