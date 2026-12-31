/** Onde vai o laser nesta volta: 0 é rente ao chão e 0,5 é lá em cima. A TV e os telemóveis fazem a mesma conta. */
export function voltaLaser(p: number[], t: number): number {
  let i = 0
  while (i < p.length && p[i] <= t) i++
  const de = i ? p[i - 1] : p[0] - 2300, ate = p[i] ?? p[p.length - 1] + 1600
  return Math.min(1, Math.max(0, (t - de) / (ate - de)))
}
