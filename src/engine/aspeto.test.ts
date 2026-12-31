import { describe, expect, it } from 'vitest'
import { lerAcao } from '../net/protocol'
import { aspetoDe, aspetoSorteado, baralho, CABELOS, lerAspeto, OPCOES, TONS } from './aspeto'
import { initial, reduce } from './reducer'

const ctx = { now: 1000, rand: () => 0.3 }
const bom = { pele: 4, corte: 2, cor: 7, barba: 0, oculos: 2, topo: 4 }

describe('o boneco de cada pessoa', () => {
  it('guarda o que cada um escolhe, sem mexer nos outros', () => {
    let s = reduce(initial(), { type: 'player.add', name: 'Ana' }, ctx)
    s = reduce(s, { type: 'player.add', name: 'Rui' }, { ...ctx, now: 2000 })
    const [ana, rui] = s.players
    const n = reduce(s, { type: 'player.aspeto', playerId: ana.id, aspeto: bom }, ctx)
    expect(n.players[0].aspeto).toEqual(bom)
    expect(n.players[1]).toEqual(rui)
    expect(n.players[0].avatar).toBe(ana.avatar)
  })
  it('recusa opções que não existem', () => {
    for (const mau of [null, 'x', {}, { ...bom, corte: 99 }, { ...bom, cor: -1 }, { ...bom, topo: 1.5 }, { ...bom, pele: '1' }]) {
      expect(lerAspeto(mau)).toBeNull()
      expect(lerAcao({ type: 'player.aspeto', playerId: 'p1', aspeto: mau })).toBeNull()
    }
    expect(lerAcao({ type: 'player.aspeto', playerId: 'p1', aspeto: bom })).not.toBeNull()
    expect(lerAspeto({ ...bom, lixo: 'a' })).toEqual(bom)
  })
  it('quem não escolheu tem sempre o mesmo boneco, e válido', () => {
    expect(aspetoDe({ id: 'pabc' })).toEqual(aspetoDe({ id: 'pabc' }))
    expect(lerAspeto(aspetoDe({ id: 'pabc' }))).not.toBeNull()
    for (const r of [0, 0.5, 0.9999]) expect(lerAspeto(aspetoSorteado(() => r))).not.toBeNull()
  })
  it('quinze pessoas que não escolheram nada ficam todas diferentes', () => {
    let x = 5; const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
    let iguais = 0
    for (let k = 0; k < 200; k++) {
      const ids = Array.from({ length: 15 }, (_, i) => `p${(1798740000000 + i * 4000).toString(36)}${Math.floor(rand() * 1e6).toString(36)}`)
      ids.forEach(id => expect(lerAspeto(aspetoDe({ id }))).not.toBeNull())
      iguais += 15 - new Set(ids.map(id => JSON.stringify(aspetoDe({ id })))).size
    }
    // nunca se garante, mas gémeos têm de ser raros: menos de um por cada quatro festas
    expect(iguais).toBeLessThan(50)
    expect(baralho('a')).not.toBe(baralho('b'))
  })
  it('aceita olhos e boca, e também quem se vestiu antes de eles existirem', () => {
    expect(lerAspeto(bom)).toEqual(bom)
    expect(lerAspeto({ ...bom, olhos: 3, boca: 4 })).toEqual({ ...bom, olhos: 3, boca: 4 })
    expect(lerAspeto({ ...bom, olhos: 9 })).toBeNull()
    expect(lerAspeto({ ...bom, boca: '1' })).toBeNull()
  })
  it('há uma cor para cada nome', () => { expect(TONS).toHaveLength(OPCOES.pele.length); expect(CABELOS).toHaveLength(OPCOES.cor.length) })
})
