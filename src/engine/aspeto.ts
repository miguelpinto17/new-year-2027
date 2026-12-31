/** O boneco de cada pessoa nos jogos em 3D. São só números, que é o que viaja entre a TV e os telemóveis. */
export const OPCOES = {
  pele: ['Muito clara', 'Clara', 'Média', 'Morena', 'Escura', 'Muito escura', 'Verde', 'Lilás'],
  corte: ['Curto', 'Rapado', 'Encaracolado', 'Comprido', 'Apanhado', 'Rabo de cavalo', 'Crista', 'Careca'],
  cor: ['Preto', 'Castanho-escuro', 'Castanho', 'Castanho-claro', 'Louro', 'Ruivo', 'Branco', 'Rosa', 'Azul', 'Verde'],
  barba: ['Sem barba', 'Bigode', 'Barba curta', 'Barba comprida'],
  oculos: ['Sem óculos', 'Redondos', 'De sol', 'Corações'],
  topo: ['Nada', 'Chapéu de festa', 'Coroa', 'Laço', 'Orelhas de coelho', 'Cornos', 'Boné', 'Auréola'],
  olhos: ['Castanhos', 'Azuis', 'Pontinhos', 'Verdes', 'Ensonados', 'Risonhos'],
  boca: ['Sorriso', 'Gargalhada', 'De lado', 'Pequena', 'Língua de fora'],
} as const
export type Parte = keyof typeof OPCOES
/** Os olhos e a boca vieram depois: quem se vestiu antes disso não os tem, e conta como 0. */
type Nova = 'olhos' | 'boca'
export type Aspeto = Record<Exclude<Parte, Nova>, number> & Partial<Record<Nova, number>>
const nova = (k: Parte) => k === 'olhos' || k === 'boca'
export const PARTES = Object.keys(OPCOES) as Parte[]

export const TONS = ['#ffdcbc', '#ffc48c', '#e9a469', '#c47c4c', '#925631', '#623820', '#8fe06a', '#c9a0ff']
export const CABELOS = ['#19110f', '#2a1610', '#5b3220', '#8d5c33', '#eebb4d', '#c8501c', '#ebe6ee', '#ff4fa3', '#2f7bff', '#3fc244']

/** Número grande e bem baralhado a partir de um id: ids parecidos dão números muito diferentes. */
export function baralho(id: string): number {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}
/** Quem ainda não escolheu recebe um boneco só seu, sempre igual para a mesma pessoa. Sem barba nem peles de fantasia: isso é cada um que escolhe. */
export function aspetoDe(p: { id: string; aspeto?: Aspeto }): Aspeto {
  if (p.aspeto) return p.aspeto
  let h = baralho(p.id)
  const tira = (n: number) => { const x = h % n; h = Math.floor(h / n); return x }
  const cor = tira(8), oculos = tira(8), topo = tira(12)
  return { pele: tira(6), corte: tira(7), cor: cor < 6 ? cor : cor + 1, barba: 0, oculos: [1, 2, 1][oculos] ?? 0, topo: [1, 6, 5, 4][topo] ?? 0, olhos: tira(6), boca: tira(5) }
}
export const aspetoSorteado = (rand: () => number) => Object.fromEntries(PARTES.map(k => [k, Math.floor(rand() * OPCOES[k].length)])) as Aspeto
/** Só passa o que existe, e sem nada a mais. */
export function lerAspeto(x: unknown): Aspeto | null {
  if (typeof x !== 'object' || x === null) return null
  const a = x as Record<string, unknown>
  if (!PARTES.every(k => (nova(k) && a[k] === undefined) || Number.isInteger(a[k]) && (a[k] as number) >= 0 && (a[k] as number) < OPCOES[k].length)) return null
  return Object.fromEntries(PARTES.filter(k => a[k] !== undefined).map(k => [k, a[k]])) as Aspeto
}
