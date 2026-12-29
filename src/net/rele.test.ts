import { describe, expect, it } from 'vitest'
import { pacote, separar, texto } from './rele'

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
