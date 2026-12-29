import { expect, it } from 'vitest'
import * as d from '../engine/decks'

const unicos = (xs: string[]) => expect(new Set(xs.map(x => x.toLocaleLowerCase('pt'))).size).toBe(xs.length)

it('quantidades mínimas', () => {
  expect(d.euNuncaCartas.length).toBeGreaterThanOrEqual(80)
  expect(d.istoCartas.length).toBeGreaterThanOrEqual(50)
  expect(d.provavelCartas.length).toBeGreaterThanOrEqual(35)
  expect(d.triviaCartas.length).toBeGreaterThanOrEqual(40)
  expect(d.factoCartas.length).toBeGreaterThanOrEqual(30)
  expect(d.caosCartas.length).toBeGreaterThanOrEqual(35)
  expect(d.impostorCartas.length).toBeGreaterThanOrEqual(60)
})
it('sem repetidos', () => {
  unicos(d.euNuncaCartas.map(c => c.texto)); unicos(d.istoCartas.map(c => c.join('|'))); unicos(d.provavelCartas)
  unicos(d.triviaCartas.map(c => c.p)); unicos(d.factoCartas.map(c => c.t)); unicos(d.caosCartas.map(c => c.texto))
  unicos(d.impostorCartas.map(c => c.palavra))
})
it('formato', () => {
  for (const c of d.istoCartas) expect(c).toHaveLength(2)
  for (const c of d.triviaCartas) { expect(c.o).toHaveLength(4); unicos(c.o); expect(c.o[c.c]).toBeTruthy() }
  for (const c of d.factoCartas) { expect(typeof c.v).toBe('boolean'); expect(c.e).toBeTruthy() }
  for (const c of d.caosCartas) {
    expect(d.caosNome[c.tipo]).toBeTruthy()
    expect(d.penalizar(c.texto, false)).not.toMatch(/[{}]/)
    expect(c.seco ?? d.penalizar(c.texto, true)).not.toMatch(/[{}]|gole/)
  }
})
