/** O boneco de cada pessoa nos jogos em 3D. São só números, que é o que viaja entre a TV e os telemóveis. */
export const OPCOES = {
  pele: ['Muito clara', 'Clara', 'Média', 'Morena', 'Escura', 'Muito escura', 'Verde', 'Lilás'],
  corte: ['Curto', 'Rapado', 'Encaracolado', 'Comprido', 'Apanhado', 'Rabo de cavalo', 'Crista', 'Careca'],
  cor: ['Preto', 'Castanho-escuro', 'Castanho', 'Castanho-claro', 'Louro', 'Ruivo', 'Branco', 'Rosa', 'Azul', 'Verde'],
  barba: ['Sem barba', 'Bigode', 'Barba curta', 'Barba comprida'],
  oculos: ['Sem óculos', 'Redondos', 'De sol', 'Corações'],
  topo: ['Nada', 'Chapéu de festa', 'Coroa', 'Laço', 'Orelhas de coelho', 'Cornos', 'Boné', 'Auréola'],
} as const
export type Parte = keyof typeof OPCOES
export type Aspeto = Record<Parte, number>
export const PARTES = Object.keys(OPCOES) as Parte[]

export const TONS = ['#ffdcbc', '#ffc48c', '#e9a469', '#c47c4c', '#925631', '#623820', '#8fe06a', '#c9a0ff']
export const CABELOS = ['#19110f', '#2a1610', '#5b3220', '#8d5c33', '#eebb4d', '#c8501c', '#ebe6ee', '#ff4fa3', '#2f7bff', '#3fc244']

/** Quem ainda não escolheu fica com o boneco simples; só a cor do cabelo varia, sempre igual para a mesma pessoa. */
export function aspetoDe(p: { id: string; aspeto?: Aspeto }): Aspeto {
  if (p.aspeto) return p.aspeto
  let h = 0
  for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return { pele: 1, corte: 0, cor: h % 6, barba: 0, oculos: 0, topo: 0 }
}
export const aspetoSorteado = (rand: () => number) => Object.fromEntries(PARTES.map(k => [k, Math.floor(rand() * OPCOES[k].length)])) as Aspeto
/** Só passa o que existe, e sem nada a mais. */
export function lerAspeto(x: unknown): Aspeto | null {
  if (typeof x !== 'object' || x === null) return null
  const a = x as Record<string, unknown>
  if (!PARTES.every(k => Number.isInteger(a[k]) && (a[k] as number) >= 0 && (a[k] as number) < OPCOES[k].length)) return null
  return Object.fromEntries(PARTES.map(k => [k, a[k]])) as Aspeto
}
