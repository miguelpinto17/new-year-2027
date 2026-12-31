import { expect, it } from 'vitest'
import * as d from '../engine/decks'
import { MAX_DESAFIO } from '../engine/desafio'
import { PENALTIS } from '../engine/duelo'
import hipoteses from './hipoteses.json'
import ideias from './ideias.json'

const unicos = (xs: string[]) => expect(new Set(xs.map(x => x.toLocaleLowerCase('pt'))).size).toBe(xs.length)

it('quantidades mínimas', () => {
  expect(d.euNuncaCartas.length).toBeGreaterThanOrEqual(300)
  expect(d.istoCartas.length).toBeGreaterThanOrEqual(50)
  expect(d.provavelCartas.length).toBeGreaterThanOrEqual(50)
  // dez quizzes seguidos sem repetir perguntas
  for (const [nivel, min] of [[0, 30], [1, 40], [2, 30]]) expect(d.quizCartas.filter(c => c.d === nivel).length).toBeGreaterThanOrEqual(min)
  expect(d.factoCartas.length).toBeGreaterThanOrEqual(130)
  expect(d.impostorCartas.length).toBeGreaterThanOrEqual(150)
})
it('sem repetidos', () => {
  unicos(d.euNuncaCartas.map(c => c.texto)); unicos(d.istoCartas.map(c => c.join('|'))); unicos(d.provavelCartas)
  unicos(d.quizCartas.map(c => c.p)); unicos(d.factoCartas.map(c => c.t));
  unicos(d.impostorCartas.map(c => c.palavra))
})
it('desafios cabem no formulário e não se repetem', () => {
  for (const l of [ideias, hipoteses, d.desafioCartas, PENALTIS]) { unicos(l); expect(l.length).toBeGreaterThanOrEqual(16) }
  for (const t of [...ideias, ...hipoteses]) expect(t.length, t).toBeLessThanOrEqual(MAX_DESAFIO)
})
it('formato', () => {
  for (const c of d.istoCartas) expect(c).toHaveLength(2)
  for (const c of d.quizCartas) { expect(c.o).toHaveLength(4); unicos(c.o); expect(c.o[c.c]).toBeTruthy() }
  for (const c of d.factoCartas) { expect(typeof c.v).toBe('boolean'); expect(c.e).toBeTruthy() }
})
