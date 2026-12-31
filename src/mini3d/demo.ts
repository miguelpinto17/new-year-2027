import type { Estado as Corrida } from '../corrida3d/cena'
import { CAIR_S, LASER_S, novoMapa, passagens, quantosSaem } from '../engine/arena'
import type { GameId } from '../engine/types'
import { naipes } from '../lib/jogos'
import type { Gente } from './boneco'
import type { OpcoesPalco } from './palco'

export interface Demo { fechar: () => void }

/** Uma corrida de mentira, sempre diferente, para se ver a passar no menu. */
function corrida(): Corrida[] {
  const pos = [0, 0, 0, 0], ritmo = 1300, ordem: number[] = []
  while (Math.max(...pos) < 14) { const i = Math.floor(Math.random() * 4); pos[i]++; ordem.push(i) }
  const p = [0, 0, 0, 0], base = { passos: ordem.length, ritmo, recuou: null, vencedor: null }
  return [{ ...base, fase: 'corrida', pos: [...p], feitos: 0 }, ...ordem.map((x, i): Corrida => { p[x]++; const fim = i === ordem.length - 1; return { ...base, fase: fim ? 'fim' : 'corrida', pos: [...p], feitos: i + 1, vencedor: fim ? x : null } })]
}

/** Os jogos de eliminação a jogarem sozinhos: vão saindo pessoas e, quando restam poucas, começa outra vez. */
async function arena(id: 'bomba' | 'cadeiras' | 'laser' | 'chao', o: OpcoesPalco, gente: Gente[]): Promise<Demo> {
  const todos = gente.map(g => g.id), qual = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]
  let vivos = todos, vivo = true, espera: ReturnType<typeof setTimeout>
  const pausa = (ms: number) => new Promise<void>(ok => { espera = setTimeout(ok, ms) })
  /** cada volta é uma ronda; para quando o menu muda de jogo */
  const correr = async (cena: { estado: (e: never) => void; fechar: () => void }, ronda: (diz: (e: object) => void) => Promise<void>, base: object) => {
    const diz = (e: object) => { if (vivo) cena.estado({ gente, vivos, fim: null, ...base, ...e } as never) }
    while (vivo) { await ronda(diz); if (vivos.length < Math.max(4, todos.length / 2)) { vivos = todos; diz({ fase: 'pronto' }); await pausa(500) } }
  }
  const fechar = (c: { fechar: () => void }): Demo => ({ fechar: () => { vivo = false; clearTimeout(espera); c.fechar() } })
  if (id === 'bomba') {
    const c = new (await import('./bomba')).Bomba3D(o, { fase: 'jogo', gente, vivos, fim: null, bombas: [{ com: todos[4 % todos.length], de: null, v: 0 }] })
    void correr(c, async diz => {
      let bombas = [{ com: qual(vivos), de: null as string | null, v: 0 }]; diz({ fase: 'jogo', bombas })
      for (let k = 0; k < 6 && vivo; k++) { await pausa(1150); const b = bombas[0]; bombas = [{ com: qual(vivos.filter(x => x !== b.com)), de: b.com, v: b.v + 1 }]; diz({ fase: 'jogo', bombas }) }
      await pausa(1200); diz({ fase: 'bum', bombas }); await pausa(2600); vivos = vivos.filter(x => x !== bombas[0].com)
    }, { bombas: [] })
    return fechar(c)
  }
  if (id === 'cadeiras') {
    const lugares = () => vivos.length - quantosSaem(vivos.length), c = new (await import('./cadeiras')).Cadeiras3D(o, { fase: 'jogo', gente, vivos, fim: null, tempos: {}, saem: [], lugares: lugares() })
    void correr(c, async diz => {
      const l = lugares(); diz({ fase: 'jogo', lugares: l }); await pausa(5200)
      const ordem = [...vivos].sort(() => Math.random() - 0.5), tempos: Record<string, number> = {}; diz({ fase: 'sentar', tempos: {}, lugares: l })
      for (const x of ordem.slice(0, l)) { await pausa(90); tempos[x] = 400; diz({ fase: 'sentar', tempos: { ...tempos }, lugares: l }) }
      await pausa(600); const saem = ordem.slice(l); diz({ fase: 'ronda', tempos, saem, lugares: l }); await pausa(3200); vivos = vivos.filter(x => !saem.includes(x))
    }, { tempos: {}, saem: [], lugares: lugares() })
    return fechar(c)
  }
  if (id === 'laser') {
    const ps = passagens(Math.random), base = { passagens: ps, tocou: {} }, c = new (await import('./laser')).Laser3D(o, { fase: 'jogo', gente, vivos, fim: Date.now() + LASER_S * 1000, ...base })
    void correr(c, async diz => { const fim = Date.now() + LASER_S * 1000; diz({ fase: 'jogo', fim }); for (let i = 0; i < ps.length && vivo && vivos.length > 5; i++) { await pausa(ps[i] - (LASER_S * 1000 - (fim - Date.now())) + 120); if (i > 2 && i % 2) { const x = qual(vivos); vivos = vivos.filter(y => y !== x); diz({ fase: 'jogo', fim, tocou: { [x]: i } }) } } await pausa(1500); vivos = [] }, base)
    return fechar(c)
  }
  const mapa = novoMapa(4, Math.random), c = new (await import('./chao')).Chao3D(o, { fase: 'decorar', gente, vivos, fim: null, mapa, alvo: null, escolhas: {}, aguentou: false })
  void correr(c, async diz => {
    const m = novoMapa(4, Math.random), alvo = qual(m), escolhas: Record<string, number> = {}, certos = m.flatMap((x, i) => (x === alvo ? [i] : []))
    diz({ fase: 'decorar', mapa: m }); await pausa(3600); diz({ fase: 'escolher', alvo })
    for (const x of vivos) { await pausa(110); escolhas[x] = Math.random() < 0.75 ? qual(certos) : Math.floor(Math.random() * m.length); diz({ fase: 'escolher', alvo, escolhas: { ...escolhas } }) }
    await pausa(1200); diz({ fase: 'cair', alvo, mapa: m, escolhas, fim: Date.now() + CAIR_S * 1000 }); await pausa(CAIR_S * 1000 - 200); vivos = vivos.filter(x => m[escolhas[x]] === alvo)
  }, { mapa: [], alvo: null, escolhas: {}, aguentou: false })
  return fechar(c)
}

/** A cena do menu de cada jogo: a verdadeira, a jogar sozinha, ou a que foi feita para ele. */
export async function abrirDemo(id: GameId, o: OpcoesPalco, gente: Gente[]): Promise<Demo> {
  if (id === 'cavalos') {
    const { Corrida3D } = await import('../corrida3d/cena')
    let passos = corrida(), n = 0
    const c = new Corrida3D({ canvas: o.canvas, naipes, meu: null, chegada: 2600, lento: o.lento, pronto: o.pronto }, passos[0])
    const r = setInterval(() => { n++; if (n < passos.length) c.estado(passos[n]); else if (n > passos.length + 6) { passos = corrida(); n = 0; c.estado({ ...passos[0], fase: 'apostas' }); c.estado(passos[0]) } }, 1300)
    return { fechar: () => { clearInterval(r); c.fechar() } }
  }
  if (id === 'corda') {
    const { Corda3D } = await import('./corda'), m = Math.min(7, Math.floor(gente.length / 2)), t0 = performance.now()
    const estado = () => ({ fase: 'jogo' as const, lados: [gente.slice(0, m), gente.slice(m, m * 2)] as [Gente[], Gente[]], pos: Math.sin((performance.now() - t0) / 1700) * 0.55, vencedor: null, fim: null })
    const c = new Corda3D(o, estado()), r = setInterval(() => c.estado(estado()), 200)
    return { fechar: () => { clearInterval(r); c.fechar() } }
  }
  if (id === 'ponte') {
    const { Ponte3D } = await import('./ponte')
    const c = new Ponte3D(o, { fase: 'escolha', gente, n: 3, vivos: gente.slice(0, 9).map(g => g.id), escolhas: {}, parte: null, aguentou: false, fim: null })
    return { fechar: () => c.fechar() }
  }
  if (id === 'luz') {
    const { Luz3D } = await import('./luz')
    let pos = Object.fromEntries(gente.map((g, i) => [g.id, 6 + ((i * 37) % 30)])), luz: 'verde' | 'vermelha' = 'verde', k = 0
    const estado = () => ({ fase: 'jogo' as const, gente, pos, luz, quedas: {}, chegada: [], bebem: [] })
    const c = new Luz3D(o, estado()), r = setInterval(() => {
      k++
      const fase = k % 26; luz = fase < 17 ? 'verde' : 'vermelha'
      if (luz === 'verde') pos = Object.fromEntries(gente.map((g, i) => [g.id, pos[g.id] > 88 ? 6 + ((i * 37) % 30) : pos[g.id] + 0.5 + Math.abs(Math.sin(i * 7 + Math.floor(k / 26))) * 1.1]))
      c.estado(estado())
    }, 250)
    return { fechar: () => { clearInterval(r); c.fechar() } }
  }
  if (id === 'bomba' || id === 'cadeiras' || id === 'laser' || id === 'chao') return arena(id, o, gente)
  const { Montra } = await import('./montra')
  const c = new Montra(o, { gente }, id)
  return { fechar: () => c.fechar() }
}
