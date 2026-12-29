/** Passe do comando: escolhida no PC, fica só lá. Os telemóveis enviam uma tentativa e recebem sim ou não. */
export const MIN_PASSE = 4
export const MAX_PASSE = 30
export const MAX_TENTATIVAS = 5

/** O teclado do telemóvel põe maiúsculas sozinho: não contam, nem os espaços à volta. */
export const limparPasse = (x: string) => x.normalize('NFC').trim().toLowerCase().slice(0, MAX_PASSE)

export type Resposta = { ok: true } | { ok: false; msg: string }

/** Confere uma tentativa e conta as falhadas por pessoa, para ninguém adivinhar à força. */
export function conferir(passe: string | null, tentativa: unknown, falhas: Map<string, number>, quem: string): Resposta {
  if (!passe) return { ok: false, msg: 'Ainda não há palavra-passe. Escolhe-a no PC, em Ligar telemóveis.' }
  const n = falhas.get(quem) ?? 0
  if (n >= MAX_TENTATIVAS) return { ok: false, msg: 'Demasiadas tentativas. Para tentares outra vez, guarda de novo a palavra-passe no PC.' }
  if (typeof tentativa === 'string' && limparPasse(tentativa) === passe) { falhas.delete(quem); return { ok: true } }
  falhas.set(quem, n + 1)
  const faltam = MAX_TENTATIVAS - n - 1
  return { ok: false, msg: faltam === 0 ? 'Palavra-passe errada. Acabaram-se as tentativas.' : `Palavra-passe errada. ${faltam === 1 ? 'Falta 1 tentativa' : `Faltam ${faltam} tentativas`}.` }
}
