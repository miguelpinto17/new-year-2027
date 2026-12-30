import * as THREE from 'three'

/** Lê os ficheiros feitos por scripts/modelos.mjs. */
export async function lerMalha(url: string): Promise<THREE.BufferGeometry> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`modelo ${r.status}`)
  const b = await r.arrayBuffer()
  const [nv, ni] = new Uint32Array(b, 0, 2)
  let o = 8
  const pos = new Int16Array(b, o, nv * 4); o += nv * 8
  const nor = new Int8Array(b, o, nv * 4); o += nv * 4
  const osso = new Uint8Array(b, o, nv * 4); o += nv * 4
  const peso = new Uint8Array(b, o, nv * 4); o += nv * 4
  const idx = new Uint16Array(b, o, ni)
  const p = new Float32Array(nv * 3), luz = new Float32Array(nv)
  for (let i = 0; i < nv; i++) { for (let a = 0; a < 3; a++) p[i * 3 + a] = pos[i * 4 + a] / 8000; luz[i] = pos[i * 4 + 3] / 32000 }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true))
  g.setAttribute('skinIndex', new THREE.BufferAttribute(osso, 4))
  g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4, true))
  g.setAttribute('luz', new THREE.BufferAttribute(luz, 1))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  return g
}

/** Números ao acaso, mas sempre os mesmos: a pista fica igual na TV e em todos os telemóveis. */
export function sorteio(s: number) {
  return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
