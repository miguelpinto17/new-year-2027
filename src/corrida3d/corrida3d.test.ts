import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { andamento, initial, reduce } from '../engine/reducer'
import type { RaceGame, State } from '../engine/types'
import { publicView } from '../engine/views'
import { esqueleto, galopar } from './galope'
import { LARGURA, RETA, VOLTA, lugar } from './pista'

describe('corrida em 3D', () => {
  it('a passada é contínua, os cascos não se enterram e todos chegam ao chão', () => {
    const e = esqueleto(), v = new Vector3(), antes = new Map<string, Vector3>()
    const min: Record<string, number> = {}
    for (let i = 0; i <= 200; i++) {
      galopar(e, (i / 200) % 1, 1)
      e.raiz.updateMatrixWorld(true)
      for (const n of ['fpE', 'fpD', 'tpE', 'tpD'] as const) {
        v.setFromMatrixPosition(e.por[n].matrixWorld)
        expect(Number.isFinite(v.x + v.y)).toBe(true)
        expect(v.y).toBeGreaterThan(0.08)
        min[n] = Math.min(min[n] ?? 9, v.y)
        if (antes.has(n)) expect(antes.get(n)!.distanceTo(v)).toBeLessThan(0.12)
        antes.set(n, v.clone())
      }
    }
    for (const y of Object.values(min)) expect(y).toBeLessThan(0.24)
  })
  it('a pista fecha sem saltos, nas retas e nas curvas', () => {
    for (const l of [-LARGURA / 2, 0, LARGURA / 2]) for (let s = 0; s < VOLTA; s++) {
      const a = lugar(s, l), b = lugar(s + 1, l), d = Math.hypot(a.x - b.x, a.z - b.z)
      expect(d).toBeGreaterThan(0.85); expect(d).toBeLessThan(1.15)
    }
    expect(lugar(RETA / 2, 5).z).toBe(5)
  })
  it('o ecrã sabe quantas cartas faltam, mas não quais nem quem ganha', () => {
    let s: State = initial(), x = 9
    const go = (a: Parameters<typeof reduce>[1]) => (s = reduce(s, a, { now: 1, rand: () => (x = (x * 16807) % 2147483647) / 2147483647 }))
    go({ type: 'start', id: 'cavalos' }); go({ type: 'next' })
    const { passos } = andamento(s.game as RaceGame)
    for (let n = 0; (s.game as RaceGame).phase === 'corrida'; n++) {
      expect(andamento(s.game as RaceGame)).toMatchObject({ passos, feitos: n })
      expect(publicView(s).game).not.toHaveProperty('deck')
      go({ type: 'race.step' })
    }
    expect(andamento(s.game as RaceGame).feitos).toBe(passos)
  })
})
