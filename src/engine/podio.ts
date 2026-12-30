/** Quem fica em primeiro, em segundo e em terceiro. Os empatados partilham o degrau; quem tem zero não sobe. */
export function podioDe(xs: { id: string; n: number }[]): string[][] {
  const valores = [...new Set(xs.map(x => x.n))].filter(n => n > 0).sort((a, b) => b - a)
  const out: string[][] = []
  for (const v of valores) {
    // com dois em primeiro, não há segundo lugar
    if (out.flat().length >= 3) break
    while (out.length < out.flat().length) out.push([])
    out.push(xs.filter(x => x.n === v).map(x => x.id))
  }
  return out.slice(0, 3)
}
