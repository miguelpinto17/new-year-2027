// Esculpe o cavalo e o jóquei: volumes de músculo e osso fundidos, malha extraída, simplificada e presa ao esqueleto.
// Correr com: node scripts/modelos.mjs [cavalo|joquei|pessoa|braco] (só é preciso quando se muda a anatomia)
import fs from 'node:fs'
import { MeshoptSimplifier } from 'meshoptimizer'
await MeshoptSimplifier.ready

const G = Math.PI / 180
/** esfera achatada; rot em graus no plano do perfil, rz abre para os lados */
const el = (osso, c, r, k = 0.06, rot = 0) => {
  const cs = Math.cos(rot * G), sn = Math.sin(rot * G)
  return { osso, k, d(x, y, z) {
    let X = x - c[0], Y = y - c[1]; const Z = z - c[2]
    ;[X, Y] = [X * cs + Y * sn, -X * sn + Y * cs]
    const a = X / r[0], b = Y / r[1], e = Z / r[2], k0 = Math.hypot(a, b, e), k1 = Math.hypot(a / r[0], b / r[1], e / r[2])
    return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1
  } }
}
/** osso com carne: de a até b, com raios diferentes; s < 1 achata-o de lado */
const co = (osso, a, b, ra, rb, k = 0.04, s = 1) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L = bx * bx + by * by + bz * bz
  return { osso, k, d(x, y, z) {
    const px = x - a[0], py = y - a[1], pz = z - a[2]
    const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / L))
    return (Math.hypot(px - bx * t, py - by * t, (pz - bz * t) / s) - (ra + (rb - ra) * t)) * (s < 1 ? (s + 1) / 2 : 1)
  } }
}
const menos = p => ({ ...p, menos: true })
const corte = (osso, y) => ({ osso, corte: true, k: 0.004, d: (_x, Y) => y - Y })

function campo(ps, x, y, z) {
  let d = 9
  for (const p of ps) {
    const e = p.d(x, y, z)
    if (p.menos) { const h = Math.max(p.k - Math.abs(d + e), 0) / p.k; d = Math.max(d, -e) + h * h * p.k / 4 }
    else if (p.corte) d = Math.max(d, e)
    else if (e - d < p.k) { const h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.min(d, e) - h * h * p.k / 4 }
  }
  return d
}

/** superfície por “surface nets”, só nos blocos por onde ela passa */
function malhar(ps, [lo, hi], h) {
  const B = 8, n = lo.map((l, i) => Math.ceil((hi[i] - l) / h / B) * B)
  const W = n[0] + 1, H = n[1] + 1, D = n[2] + 1, id = (i, j, k) => i + W * (j + H * k)
  const v = new Float32Array(W * H * D).fill(1), raio = B * h * 0.9
  let perto = ps
  const f = (i, j, k) => campo(perto, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    perto = ps
    const m = f(i + B / 2, j + B / 2, k + B / 2), fora = Math.abs(m) > raio * 1.5, cx = lo[0] + (i + B / 2) * h, cy = lo[1] + (j + B / 2) * h, cz = lo[2] + (k + B / 2) * h
    if (!fora) perto = ps.filter(p => p.corte || p.d(cx, cy, cz) < raio * 2.4 + 0.12)
    for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) {
      const q = id(i + a, j + b, k + c)
      if (!fora) v[q] = f(i + a, j + b, k + c); else if (v[q] === 1) v[q] = m
    }
  }
  const pos = [], celula = new Int32Array(W * H * D).fill(-1)
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let c = 0, x = 0, y = 0, z = 0
    const e = (a, b) => { const p = v[id(i + a[0], j + a[1], k + a[2])], q = v[id(i + b[0], j + b[1], k + b[2])]
      if ((p < 0) !== (q < 0)) { const t = p / (p - q); c++; x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t } }
    for (const [a, b] of ARESTAS) e(a, b)
    if (c) { celula[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h) }
  }
  const tri = []
  const face = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; inv ? tri.push(a, c, b, a, d, c) : tri.push(a, b, c, a, c, d) }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const s = v[id(i, j, k)] < 0
    if (s !== v[id(i + 1, j, k)] < 0) face(celula[id(i, j - 1, k - 1)], celula[id(i, j, k - 1)], celula[id(i, j, k)], celula[id(i, j - 1, k)], !s)
    if (s !== v[id(i, j + 1, k)] < 0) face(celula[id(i - 1, j, k - 1)], celula[id(i - 1, j, k)], celula[id(i, j, k)], celula[id(i, j, k - 1)], !s)
    if (s !== v[id(i, j, k + 1)] < 0) face(celula[id(i - 1, j - 1, k)], celula[id(i, j - 1, k)], celula[id(i, j, k)], celula[id(i - 1, j, k)], !s)
  }
  return { pos: new Float32Array(pos), tri: new Uint32Array(tri) }
}
const ARESTAS = []
for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) ARESTAS.push([[a & 1, (a >> 1) & 1, a >> 2], [(a | b) & 1, ((a | b) >> 1) & 1, (a | b) >> 2]])

/** ficheiro: [nv, ni] + posições int16 (1/8000 m) + normais int8 + ossos u8 + pesos u8 + índices u16 */
function gravar(nome, ps, caixa, h, alvo, ossos, macio = 0.03) {
  const m = malhar(ps, caixa, h)
  const [t, erro] = MeshoptSimplifier.simplify(m.tri, m.pos, 3, alvo * 3, 0.02)
  const novo = new Map(), idx = new Uint16Array(t.length)
  t.forEach((q, i) => { if (!novo.has(q)) novo.set(q, novo.size); idx[i] = novo.get(q) })
  const nv = novo.size
  if (nv > 65535) throw new Error('malha grande demais')
  const P = new Int16Array(nv * 4), N = new Int8Array(nv * 4), I = new Uint8Array(nv * 4), S = new Uint8Array(nv * 4)
  const e = 0.003
  for (const [q, i] of novo) {
    let p = [m.pos[q * 3], m.pos[q * 3 + 1], m.pos[q * 3 + 2]], g
    for (let r = 0; r < 3; r++) {
      const [x, y, z] = p
      g = [campo(ps, x + e, y, z) - campo(ps, x - e, y, z), campo(ps, x, y + e, z) - campo(ps, x, y - e, z), campo(ps, x, y, z + e) - campo(ps, x, y, z - e)]
      const l = Math.hypot(...g) || 1; g = g.map(c => c / l)
      const d = Math.max(-h, Math.min(h, campo(ps, x, y, z))); if (r < 2) p = p.map((c, a) => c - g[a] * d * 0.9)
    }
    // sombra própria: quanto espaço livre há à frente da pele
    let ao = 0
    for (const [a, w] of [[0.03, 0.3], [0.08, 0.35], [0.18, 0.35]]) ao += w * Math.max(0, Math.min(1, campo(ps, p[0] + g[0] * a, p[1] + g[1] * a, p[2] + g[2] * a) / a))
    P[i * 4 + 3] = Math.round(ao * 32000)
    p.forEach((c, a) => (P[i * 4 + a] = Math.round(c * 8000))); g.forEach((c, a) => (N[i * 4 + a] = Math.round(c * 127)))
    const por = {}
    for (const o of ps) if (o.osso !== undefined && !o.menos && !o.corte) { const d = o.d(...p); if (!(por[o.osso] <= d)) por[o.osso] = d }
    const min = Math.min(...Object.values(por))
    const w = Object.entries(por).map(([o, d]) => [ossos.indexOf(o), Math.exp(-(d - min) / macio)]).sort((a, b) => b[1] - a[1]).slice(0, 4)
    const soma = w.reduce((a, b) => a + b[1], 0)
    let resto = 255
    w.forEach(([o, x], a) => { if (o < 0) throw new Error('osso desconhecido'); I[i * 4 + a] = o; const u = a === w.length - 1 ? resto : Math.min(resto, Math.round(x / soma * 255)); S[i * 4 + a] = u; resto -= u })
  }
  const partes = [new Uint32Array([nv, idx.length]), P, N, I, S, idx].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))
  fs.writeFileSync(`src/corrida3d/${nome}.bin`, Buffer.concat(partes))
  console.log(nome, 'vértices', nv, 'triângulos', idx.length / 3, 'de', m.tri.length / 3, 'erro', erro.toFixed(4), Math.round(Buffer.concat(partes).length / 1024) + ' kB')
}

// ---------------------------------------------------------------- cavalo (olha para +x, chão em y = 0, metros)
export const OSSOS = ['garupa', 'tronco', 'pescoco1', 'pescoco2', 'cabeca',
  'fbE', 'fjE', 'fcE', 'fpE', 'fbD', 'fjD', 'fcD', 'fpD', 'tbE', 'tjE', 'tcE', 'tpE', 'tbD', 'tjD', 'tcD', 'tpD']
const corpo = [
  el('tronco', [0.16, 1.2, 0], [0.64, 0.335, 0.265], 0.08, -3),
  el('tronco', [0.02, 1.16, 0], [0.5, 0.3, 0.285], 0.08, -8),
  el('garupa', [-0.38, 1.3, 0], [0.4, 0.22, 0.225], 0.1, -4),
  el('garupa', [-0.62, 1.32, 0], [0.34, 0.25, 0.235], 0.1, 16),
  el('garupa', [-0.56, 1.36, 0.1], [0.27, 0.2, 0.14], 0.07, 14), el('garupa', [-0.56, 1.36, -0.1], [0.27, 0.2, 0.14], 0.07, 14),
  el('tronco', [0.55, 1.18, 0], [0.27, 0.3, 0.2], 0.1),
  el('tronco', [0.7, 1.08, 0.085], [0.12, 0.16, 0.1], 0.06), el('tronco', [0.7, 1.08, -0.085], [0.12, 0.16, 0.1], 0.06),
  co('tronco', [0.0, 1.45, 0], [0.42, 1.53, 0], 0.07, 0.065, 0.14, 0.8),
  co('tronco', [0.42, 1.53, 0], [0.66, 1.5, 0], 0.065, 0.1, 0.12, 0.8),
  // pescoço: linha de cima, corpo e garganta
  co('pescoco1', [0.55, 1.33, 0], [0.98, 1.6, 0], 0.25, 0.165, 0.12, 0.56),
  co('pescoco2', [0.98, 1.6, 0], [1.3, 1.8, 0], 0.165, 0.115, 0.06, 0.6),
  co('pescoco1', [0.6, 1.5, 0], [1.0, 1.75, 0], 0.07, 0.055, 0.1, 0.7),
  co('pescoco2', [1.0, 1.75, 0], [1.33, 1.9, 0], 0.055, 0.04, 0.08, 0.75),
  co('pescoco1', [0.72, 1.13, 0], [1.05, 1.47, 0], 0.09, 0.06, 0.08, 0.8),
  // cabeça
  el('cabeca', [1.42, 1.79, 0], [0.15, 0.125, 0.098], 0.05, -38),
  el('cabeca', [1.4, 1.7, 0.045], [0.115, 0.105, 0.045], 0.035, -38), el('cabeca', [1.4, 1.7, -0.045], [0.115, 0.105, 0.045], 0.035, -38),
  co('cabeca', [1.42, 1.82, 0], [1.72, 1.565, 0], 0.085, 0.058, 0.05, 0.78),
  co('cabeca', [1.45, 1.69, 0], [1.66, 1.51, 0], 0.06, 0.036, 0.05, 0.8),
  el('cabeca', [1.745, 1.54, 0], [0.068, 0.062, 0.056], 0.04, -45),
  el('cabeca', [1.7, 1.485, 0], [0.05, 0.03, 0.036], 0.025, -40),
  el('cabeca', [1.77, 1.565, 0.034], [0.034, 0.03, 0.018], 0.02, -45), el('cabeca', [1.77, 1.565, -0.034], [0.034, 0.03, 0.018], 0.02, -45),
  menos(el('cabeca', [1.789, 1.56, 0.05], [0.017, 0.024, 0.016], 0.012, -30)), menos(el('cabeca', [1.789, 1.56, -0.05], [0.017, 0.024, 0.016], 0.012, -30)),
  // arcada e olho
  co('cabeca', [1.46, 1.835, 0.07], [1.54, 1.785, 0.068], 0.026, 0.02, 0.03), co('cabeca', [1.46, 1.835, -0.07], [1.54, 1.785, -0.068], 0.026, 0.02, 0.03),
  el('cabeca', [1.5, 1.787, 0.078], [0.026, 0.022, 0.018], 0.006, -38), el('cabeca', [1.5, 1.787, -0.078], [0.026, 0.022, 0.018], 0.006, -38),
  co('cabeca', [1.5, 1.735, 0.066], [1.62, 1.635, 0.05], 0.014, 0.01, 0.03), co('cabeca', [1.5, 1.735, -0.066], [1.62, 1.635, -0.05], 0.014, 0.01, 0.03),
]
for (const [l, s] of [['E', 1], ['D', -1]]) {
  const o = x => x + l
  const F = [0.42, 0.98, 0.165 * s], J = [0.45, 0.545, 0.15 * s], B = [0.45, 0.2, 0.15 * s], Q = [0.525, 0.07, 0.15 * s]
  corpo.push(
    // espádua e braço
    co(o('fb'), [0.44, 1.4, 0.13 * s], [0.68, 1.14, 0.165 * s], 0.085, 0.085, 0.09),
    co(o('fb'), [0.68, 1.12, 0.165 * s], [0.43, 1.0, 0.17 * s], 0.095, 0.1, 0.08),
    el(o('fb'), [0.4, 1.15, 0.16 * s], [0.17, 0.2, 0.09], 0.08, 30),
    el(o('fb'), [0.32, 1.0, 0.165 * s], [0.045, 0.045, 0.035], 0.05),
    // antebraço, joelho, canela, boleto, quartela e casco
    co(o('fj'), F, [0.45, 0.62, 0.15 * s], 0.092, 0.045, 0.05, 0.85),
    el(o('fj'), [0.465, 0.87, 0.17 * s], [0.07, 0.14, 0.055], 0.04, -3), el(o('fj'), [0.39, 0.86, 0.16 * s], [0.045, 0.12, 0.05], 0.04, 4),
    el(o('fj'), J, [0.05, 0.062, 0.045], 0.03), el(o('fc'), [0.42, 0.55, 0.15 * s], [0.026, 0.035, 0.022], 0.02),
    co(o('fc'), [0.455, 0.5, 0.15 * s], [0.455, 0.24, 0.15 * s], 0.029, 0.027, 0.02), co(o('fc'), [0.42, 0.5, 0.15 * s], [0.425, 0.23, 0.15 * s], 0.017, 0.02, 0.014),
    el(o('fc'), B, [0.043, 0.045, 0.037], 0.02), el(o('fc'), [0.415, 0.185, 0.15 * s], [0.02, 0.025, 0.02], 0.02),
    co(o('fp'), [0.455, 0.185, 0.15 * s], [0.505, 0.095, 0.15 * s], 0.031, 0.036, 0.02),
    co(o('fp'), [0.505, 0.088, 0.15 * s], [0.535, 0.02, 0.15 * s], 0.046, 0.066, 0.008), el(o('fp'), [0.475, 0.055, 0.15 * s], [0.035, 0.035, 0.04], 0.02),
  )
  const Z = 0.15 * s
  corpo.push(
    // coxa, nádega, perna, curvilhão, canela, boleto e casco
    co(o('tb'), [-0.6, 1.26, 0.13 * s], [-0.42, 1.03, 0.175 * s], 0.19, 0.12, 0.1, 0.8),
    co(o('tb'), [-0.82, 1.3, 0.1 * s], [-0.76, 0.98, 0.12 * s], 0.13, 0.1, 0.08, 0.85),
    el(o('tb'), [-0.62, 1.08, 0.14 * s], [0.2, 0.2, 0.105], 0.08, -20),
    el(o('tj'), [-0.42, 0.99, 0.175 * s], [0.075, 0.085, 0.065], 0.05),
    co(o('tj'), [-0.48, 0.96, 0.16 * s], [-0.74, 0.65, Z], 0.105, 0.044, 0.05, 0.82),
    co(o('tj'), [-0.7, 0.9, 0.14 * s], [-0.8, 0.66, Z], 0.06, 0.02, 0.04, 0.7),
    el(o('tj'), [-0.765, 0.6, Z], [0.055, 0.065, 0.042], 0.03, 20), co(o('tc'), [-0.79, 0.56, Z], [-0.835, 0.65, Z], 0.032, 0.022, 0.025),
    co(o('tc'), [-0.775, 0.55, Z], [-0.755, 0.24, Z], 0.034, 0.029, 0.03), co(o('tc'), [-0.815, 0.55, Z], [-0.79, 0.23, Z], 0.019, 0.02, 0.015),
    el(o('tc'), [-0.76, 0.2, Z], [0.045, 0.046, 0.038], 0.02), el(o('tc'), [-0.795, 0.185, Z], [0.02, 0.025, 0.02], 0.02),
    co(o('tp'), [-0.755, 0.185, Z], [-0.705, 0.095, Z], 0.032, 0.036, 0.02),
    co(o('tp'), [-0.705, 0.088, Z], [-0.68, 0.02, Z], 0.045, 0.062, 0.008), el(o('tp'), [-0.735, 0.055, Z], [0.033, 0.035, 0.038], 0.02),
  )
}
corpo.push(corte('tronco', 0))
// sulcos que dão leitura aos músculos
for (const s of [1, -1]) corpo.push(
  menos(co('tronco', [0.62, 1.36, 0.27 * s], [0.78, 1.12, 0.25 * s], 0.02, 0.02, 0.05)),
  menos(co('tronco', [0.2, 1.36, 0.31 * s], [0.24, 1.08, 0.33 * s], 0.02, 0.02, 0.05)),
  menos(co('garupa', [-0.3, 1.24, 0.29 * s], [-0.24, 1.02, 0.31 * s], 0.03, 0.03, 0.07)),
)
const orelhas = [1, -1].flatMap(s => [
  co('cabeca', [1.335, 1.9, 0.045 * s], [1.345, 1.985, 0.055 * s], 0.03, 0.024, 0.01, 0.8), co('cabeca', [1.345, 1.985, 0.055 * s], [1.36, 2.06, 0.047 * s], 0.024, 0.004, 0.02, 0.8),
  menos(el('cabeca', [1.368, 1.98, 0.064 * s], [0.018, 0.055, 0.014], 0.01, 4)),
])
const caixa = [[-1.1, -0.02, -0.36], [1.9, 2.12, 0.36]]
const cavalo = [...corpo, ...orelhas]
const so = process.argv[2]
const faz = n => !so || so === n
if (faz('cavalo')) gravar('cavalo', cavalo, caixa, 0.0125, 17000, OSSOS)
if (faz('cavalo')) gravar('cavaloLonge', cavalo, caixa, 0.0125, 5000, OSSOS)

// ---------------------------------------------------------------- jóquei, agachado sobre os estribos
const M = [1, -1]
const J = {
  casaca: [co('j', [-0.02, 1.98, 0], [0.42, 2.12, 0], 0.13, 0.145, 0.05, 1.05), el('j', [0.2, 2.09, 0], [0.26, 0.13, 0.17], 0.05, 16),
    ...M.flatMap(s => [co('j', [0.42, 2.11, 0.16 * s], [0.52, 1.86, 0.22 * s], 0.078, 0.06, 0.05), co('j', [0.52, 1.86, 0.22 * s], [0.75, 1.82, 0.1 * s], 0.058, 0.038, 0.03)])],
  calcas: [el('j', [-0.1, 1.95, 0], [0.17, 0.15, 0.175], 0.05, 20), ...M.flatMap(s => [co('j', [-0.08, 1.92, 0.1 * s], [0.34, 1.72, 0.26 * s], 0.105, 0.07, 0.05), co('j', [0.34, 1.72, 0.26 * s], [0.18, 1.56, 0.275 * s], 0.068, 0.052, 0.03)])],
  botas: M.flatMap(s => [co('j', [0.22, 1.61, 0.275 * s], [0.02, 1.36, 0.29 * s], 0.058, 0.042, 0.02), co('j', [0.02, 1.34, 0.29 * s], [0.2, 1.3, 0.295 * s], 0.042, 0.032, 0.02), ]),
  pele: [el('j', [0.62, 2.2, 0], [0.085, 0.11, 0.075], 0.03, -10), co('j', [0.47, 2.14, 0], [0.58, 2.2, 0], 0.06, 0.055, 0.03), el('j', [0.7, 2.185, 0], [0.02, 0.018, 0.012], 0.02)],
  luvas: M.flatMap(s => [co('j', [0.74, 1.82, 0.1 * s], [0.81, 1.81, 0.075 * s], 0.036, 0.034, 0.02), el('j', [0.83, 1.8, 0.07 * s], [0.035, 0.045, 0.03], 0.02)]),
  capacete: [el('j', [0.6, 2.26, 0], [0.135, 0.11, 0.105], 0.02, 12), el('j', [0.71, 2.265, 0], [0.09, 0.014, 0.08], 0.025, 4), menos(co('j', [0.52, 2.08, 0], [0.75, 2.12, 0], 0.1, 0.1, 0.02))],
}
const alvo = { casaca: 1800, calcas: 1300, botas: 700, pele: 500, luvas: 400, capacete: 700 }
if (faz('joquei')) for (const [n, ps] of Object.entries(J)) gravar(`joquei-${n}`, ps, [[-0.4, 1.2, -0.4], [0.95, 2.45, 0.4]], 0.011, alvo[n], ['j'])

// ---------------------------------------------------------------- pessoa dos minijogos (olha para +x, 1,82 m, braços ligeiramente abertos)
const OSSOS_P = ['quadril', 'tronco', 'cabeca', 'bracoE', 'anteE', 'bracoD', 'anteD', 'coxaE', 'pernaE', 'peE', 'coxaD', 'pernaD', 'peD']
const LADOS = [['E', 1], ['D', -1]]
const P = {
  camisola: [el('tronco', [0, 1.29, 0], [0.118, 0.21, 0.168], 0.05), el('tronco', [0.035, 1.34, 0], [0.095, 0.12, 0.14], 0.05), co('tronco', [-0.01, 1.43, -0.15], [-0.01, 1.43, 0.15], 0.07, 0.07, 0.06), el('quadril', [0, 1.03, 0], [0.112, 0.14, 0.152], 0.08),
    ...LADOS.map(([l, s]) => co('braco' + l, [0, 1.42, 0.185 * s], [0, 1.25, 0.262 * s], 0.071, 0.066, 0.04))],
  calcoes: [el('quadril', [0, 0.94, 0], [0.122, 0.1, 0.162], 0.05), ...LADOS.map(([l, s]) => co('coxa' + l, [0, 0.9, 0.088 * s], [0.012, 0.6, 0.108 * s], 0.092, 0.096, 0.03))],
  pele: [el('cabeca', [0, 1.7, 0], [0.098, 0.115, 0.077], 0.03), el('cabeca', [0.035, 1.635, 0], [0.066, 0.062, 0.056], 0.04), el('cabeca', [0.075, 1.595, 0], [0.025, 0.02, 0.026], 0.03), co('cabeca', [0.094, 1.695, 0], [0.114, 1.657, 0], 0.011, 0.016, 0.014),
    co('cabeca', [0.09, 1.722, -0.035], [0.09, 1.722, 0.035], 0.014, 0.014, 0.02), co('cabeca', [0.089, 1.628, -0.018], [0.089, 1.628, 0.018], 0.009, 0.009, 0.01),
    ...[1, -1].flatMap(s => [menos(el('cabeca', [0.1, 1.695, 0.032 * s], [0.018, 0.014, 0.02], 0.014)), el('cabeca', [-0.005, 1.678, 0.08 * s], [0.02, 0.031, 0.012], 0.01, -8)]),
    co('tronco', [-0.02, 1.44, 0], [0, 1.6, 0], 0.062, 0.055, 0.04),
    ...LADOS.flatMap(([l, s]) => [
      co('braco' + l, [0, 1.4, 0.19 * s], [0, 1.17, 0.29 * s], 0.05, 0.04, 0.03), co('ante' + l, [0, 1.17, 0.29 * s], [0.02, 0.94, 0.352 * s], 0.043, 0.027, 0.03),
      el('ante' + l, [0.028, 0.885, 0.366 * s], [0.036, 0.048, 0.018], 0.02), co('ante' + l, [0.05, 0.9, 0.362 * s], [0.074, 0.85, 0.36 * s], 0.012, 0.009, 0.014),
      ...[0, 1, 2, 3].map(i => co('ante' + l, [0.008 + i * 0.017, 0.85, 0.371 * s], [0.012 + i * 0.018, 0.785 + Math.abs(i - 1.5) * 0.008, 0.366 * s], 0.0095, 0.0075, 0.006)),
      co('coxa' + l, [0, 0.8, 0.095 * s], [0.012, 0.52, 0.11 * s], 0.08, 0.054, 0.03), el('perna' + l, [0.022, 0.495, 0.11 * s], [0.048, 0.056, 0.047], 0.03), co('perna' + l, [0.005, 0.48, 0.11 * s], [0, 0.4, 0.112 * s], 0.05, 0.045, 0.03)])],
  cabelo: [el('cabeca', [-0.012, 1.738, 0], [0.104, 0.095, 0.086], 0.02), el('cabeca', [-0.055, 1.68, 0], [0.055, 0.08, 0.075], 0.03), el('cabeca', [0.055, 1.79, 0], [0.055, 0.03, 0.065], 0.03, -15), menos(el('cabeca', [0.115, 1.66, 0], [0.09, 0.1, 0.12], 0.015)), menos(el('cabeca', [0.02, 1.65, 0], [0.045, 0.045, 0.14], 0.015))],
  meias: LADOS.flatMap(([l, s]) => [co('perna' + l, [0.004, 0.44, 0.111 * s], [-0.008, 0.11, 0.115 * s], 0.055, 0.04, 0.03), el('perna' + l, [-0.024, 0.35, 0.113 * s], [0.048, 0.1, 0.05], 0.04), co('pe' + l, [-0.008, 0.12, 0.115 * s], [0, 0.07, 0.115 * s], 0.04, 0.04, 0.02)]),
  botas: LADOS.flatMap(([l, s]) => [co('pe' + l, [-0.035, 0.045, 0.115 * s], [0.15, 0.036, 0.122 * s], 0.045, 0.036, 0.03), el('pe' + l, [0.03, 0.065, 0.117 * s], [0.07, 0.042, 0.04], 0.03, -14), el('pe' + l, [0.05, 0.012, 0.118 * s], [0.135, 0.014, 0.042], 0.012)]),
  luvas: LADOS.flatMap(([l, s]) => [el('ante' + l, [0.03, 0.87, 0.368 * s], [0.05, 0.055, 0.028], 0.02), co('ante' + l, [0.02, 0.95, 0.35 * s], [0.026, 0.9, 0.362 * s], 0.036, 0.036, 0.02), co('ante' + l, [0.058, 0.9, 0.362 * s], [0.09, 0.845, 0.36 * s], 0.019, 0.017, 0.015),
    ...[0, 1, 2, 3].map(i => co('ante' + l, [0.002 + i * 0.021, 0.84, 0.371 * s], [0.004 + i * 0.023, 0.77 + Math.abs(i - 1.5) * 0.008, 0.366 * s], 0.0165, 0.014, 0.004))]),
}
const alvoP = { camisola: 1600, calcoes: 900, pele: 5200, cabelo: 900, meias: 800, botas: 900, luvas: 1600 }
if (faz('pessoa')) for (const [n, ps] of Object.entries(P)) gravar('../mini3d/pessoa-' + n, ps, [[-0.2, -0.02, -0.46], [0.24, 1.88, 0.46]], 0.0062, alvoP[n], OSSOS_P)

// ---------------------------------------------------------------- antebraço e mão do braço de ferro: cotovelo em (0, .035, .2), mão fechada ao centro
const dedos = [0, 1, 2, 3].flatMap(j => {
  const y = 0.352 - j * 0.0185, r = 0.0098 - (j === 3 ? 0.0014 : 0), f = 0.004 * Math.abs(j - 1.2)
  return [co('j', [0.034, y, -0.018], [0.02, y, -0.052 + f], r + 0.0012, r, 0.004), co('j', [0.02, y, -0.052 + f], [-0.022, y - 0.003, -0.06 + f], r, r, 0.005), co('j', [-0.022, y - 0.003, -0.06 + f], [-0.041, y - 0.006, -0.036 + f], r, r - 0.0012, 0.005),
    el('j', [0.037, y + 0.001, -0.018], [0.011, 0.0095, 0.011], 0.008)]
})
const B = [
  co('j', [0, 0.04, 0.2], [0.006, 0.17, 0.125], 0.045, 0.05, 0.03), co('j', [0.006, 0.15, 0.137], [0.012, 0.272, 0.062], 0.05, 0.029, 0.04), el('j', [0.028, 0.12, 0.15], [0.034, 0.075, 0.038], 0.035, 8), el('j', [-0.022, 0.12, 0.158], [0.03, 0.07, 0.036], 0.035, -6),
  el('j', [0, 0.03, 0.212], [0.034, 0.032, 0.03], 0.025), el('j', [0.034, 0.272, 0.056], [0.01, 0.011, 0.01], 0.014),
  co('j', [0.014, 0.275, 0.056], [0.022, 0.315, 0.026], 0.03, 0.031, 0.025, 0.8), co('j', [0.024, 0.296, -0.004], [0.026, 0.345, -0.006], 0.019, 0.02, 0.022), el('j', [0.022, 0.322, 0.012], [0.02, 0.037, 0.036], 0.02),
  co('j', [0.014, 0.322, 0.034], [0.004, 0.364, 0.018], 0.017, 0.0135, 0.014), co('j', [0.004, 0.364, 0.018], [-0.026, 0.374, -0.004], 0.0128, 0.0115, 0.006), co('j', [-0.026, 0.374, -0.004], [-0.043, 0.366, -0.014], 0.0115, 0.0098, 0.005),
  ...dedos,
  // tendões e uma veia, para a força se ver
  ...[0, 1, 2].map(j => co('j', [0.036, 0.345 - j * 0.0185, -0.012], [0.03, 0.29, 0.045], 0.0032, 0.003, 0.008)), co('j', [0.05, 0.14, 0.13], [0.036, 0.25, 0.075], 0.0036, 0.003, 0.007), co('j', [0.047, 0.19, 0.105], [0.022, 0.23, 0.115], 0.003, 0.0025, 0.007),
]
if (faz('braco')) gravar('../mini3d/braco', B, [[-0.08, -0.03, -0.09], [0.1, 0.42, 0.28]], 0.0026, 7000, ['j'])
