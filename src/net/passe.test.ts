import { expect, it } from 'vitest'
import { conferir, limparPasse, MAX_TENTATIVAS } from './passe'

it('a passe aceita maiúsculas do telemóvel e bloqueia quem tenta adivinhar', () => {
  const falhas = new Map<string, number>()
  const passe = limparPasse(' Bacalhau2027 ')
  expect(conferir(null, '', falhas, 'a').ok).toBe(false)
  expect(conferir(passe, 'BACALHAU2027 ', falhas, 'a').ok).toBe(true)
  expect(conferir(passe, { toString: () => passe }, falhas, 'a').ok).toBe(false)
  for (let i = 0; i < MAX_TENTATIVAS; i++) expect(conferir(passe, 'miguel', falhas, 'b').ok).toBe(false)
  // depois de bloqueado, nem a certa passa; os outros não são afetados
  expect(conferir(passe, passe, falhas, 'b').ok).toBe(false)
  expect(conferir(passe, passe, falhas, 'c').ok).toBe(true)
})
