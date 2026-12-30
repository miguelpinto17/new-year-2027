import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FAIXAS } from './faixas'
import { baralhar } from './musica'

describe('playlist', () => {
  it('tem 20 músicas, sem repetidos, todas com ficheiro e nos créditos', () => {
    expect(new Set(FAIXAS.map(f => f.ficheiro)).size).toBe(20)
    const creditos = readFileSync('public/musica/CREDITOS.txt', 'utf8')
    for (const f of FAIXAS) {
      expect(existsSync(`public/musica/${f.ficheiro}.mp3`), f.ficheiro).toBe(true)
      expect(statSync(`public/musica/${f.ficheiro}.mp3`).size).toBeGreaterThan(100_000)
      expect(f.ganho).toBeGreaterThan(0); expect(creditos).toContain(f.titulo)
    }
  })
  it('cada volta tem todas e não repete a última logo a seguir', () => {
    for (let i = 0; i < 200; i++) { const v = baralhar(FAIXAS, FAIXAS[3]); expect(new Set(v).size).toBe(20); expect(v[0]).not.toBe(FAIXAS[3]) }
  })
})
