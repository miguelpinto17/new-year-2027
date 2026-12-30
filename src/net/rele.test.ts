import { describe, expect, it, vi } from 'vitest'
import { compassado, pacote, separar, texto } from './rele'

describe('MQTT', () => {
  const corpo = new Uint8Array(5000).fill(7)
  it('lê pacotes partidos em bocados e vários de seguida', () => {
    const tudo = new Uint8Array([...pacote(0x30, texto('a/b'), corpo), ...pacote(0xd0), ...pacote(0x30, texto('ç'))])
    let resto: Uint8Array = new Uint8Array()
    const vistos: { tipo: number; corpo: Uint8Array }[] = []
    for (let i = 0; i < tudo.length; i += 777) {
      const r = separar(new Uint8Array([...resto, ...tudo.slice(i, i + 777)]))
      vistos.push(...r.pacotes); resto = r.resto
    }
    expect(vistos.map(v => v.tipo)).toEqual([3, 13, 3])
    expect(vistos[0].corpo).toHaveLength(5005)
    expect(resto).toHaveLength(0)
  })
})

it('espaça os envios e só manda a vista mais recente de cada telemóvel', () => {
  vi.useFakeTimers()
  const saiu: [string, unknown][] = []
  const r = compassado((p, m) => saiu.push([p, m]), 25)
  r.por('a', { t: 'view', n: 1 }); r.por('b', { t: 'view', n: 1 }); r.por('b', { t: 'pong' }); r.por('b', { t: 'view', n: 2 })
  expect(saiu).toEqual([['a', { t: 'view', n: 1 }]])
  vi.advanceTimersByTime(100)
  expect(saiu.slice(1)).toEqual([['b', { t: 'view', n: 2 }], ['b', { t: 'pong' }]])
  r.por('a', { t: 'view', n: 3 })
  expect(saiu).toHaveLength(4)
  vi.useRealTimers()
})
