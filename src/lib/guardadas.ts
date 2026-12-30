import { FAIXAS } from './faixas'

export const enderecoDe = (ficheiro: string) => `${import.meta.env.BASE_URL}musica/${ficheiro}.mp3`
const NOME = 'nye27-musica-1'
const prontas = new Map<string, Blob>()
const abrir = () => (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(NOME).catch(() => null))

export const pronta = (ficheiro: string) => prontas.get(ficheiro)

async function trazer(ficheiro: string) {
  const u = enderecoDe(ficheiro), c = await abrir()
  const velha = await c?.match(u).catch(() => undefined)
  if (velha) { prontas.set(ficheiro, await velha.blob()); return }
  const r = await fetch(u)
  if (r.status !== 200) throw new Error(`música ${r.status}`)
  const b = await r.blob()
  prontas.set(ficheiro, b)
  // também fica para depois de atualizar a página; sem espaço, vive só na memória
  await c?.put(u, new Response(b, { headers: { 'content-type': 'audio/mpeg' } })).catch(() => {})
}

/** Guarda a playlist toda na TV, uma música de cada vez. ordem diz quais fazem falta primeiro. */
export function guardarMusicas(ordem: () => string[]): () => void {
  let id: ReturnType<typeof setTimeout>, parou = false
  const volta = async () => {
    const f = ordem().concat(FAIXAS.map(x => x.ficheiro)).find(x => !prontas.has(x))
    if (!f || parou) return
    const ok = await trazer(f).then(() => true, () => false)
    if (!parou) id = setTimeout(volta, ok ? 300 : 15_000)
  }
  id = setTimeout(volta, 1500)
  return () => { parou = true; clearTimeout(id) }
}
