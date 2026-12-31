import { useEffect, useMemo, useRef, useState } from 'react'
import { aspetoDe } from '../engine/aspeto'
import type { Player } from '../engine/types'
import type { Pub } from '../engine/views'
import type { EstadoCombate } from '../mini3d/combate'
import type { EstadoFesta } from '../mini3d/festa'
import { tocar } from '../lib/sound'
import { Cena3D } from './Cena3D'
import { usar3D } from './Vista3D'
import { juntar } from './Votos'

const gente = (ps: Player[]) => ps.map(p => ({ id: p.id, nome: p.name, avatar: p.avatar, aspeto: aspetoDe(p) }))
const COROA = 2

/** Os bonecos em festa: um pódio com quem ganhou e, à volta, quem veio dançar. Sem 3D não mostra nada; o texto chega. */
export function Festa3D({ pub, lugares, resto = false, coroa = false, triste, modo = 'podio', tapa, className }: { pub: Pub; lugares: string[][]; /** toda a gente a dançar à volta */ resto?: boolean; coroa?: boolean; triste?: string | null; modo?: EstadoFesta['modo']; /** parte de baixo do ecrã ocupada por texto */ tapa?: number; className: string }) {
  const { sim, desistir } = usar3D()
  // só muda quando muda quem lá está; o resto do estado da TV não pode recomeçar a festa
  const chave = JSON.stringify([lugares, triste, resto ? pub.players.map(p => p.id) : []])
  const estado = useMemo<EstadoFesta>(() => {
    const em = lugares.flat(), ids = resto ? [...em, ...pub.players.map(p => p.id).filter(id => !em.includes(id))] : [...em, ...(triste ? [triste] : [])]
    const ps = ids.flatMap(id => pub.players.find(p => p.id === id) ?? [])
    return { modo, lugares, tapa, triste: triste ?? null, gente: gente(ps).map(g => (coroa && lugares[0]?.includes(g.id) ? { ...g, aspeto: { ...g.aspeto, topo: COROA } } : g)) }
  }, [chave, modo, coroa, tapa])
  if (!sim) return null
  return <Cena3D key={chave} perto={false} estado={estado} desistir={desistir} className={className} criar={async o => new (await import('../mini3d/festa')).Festa(o, estado)} />
}

/** Os dois de um duelo frente a frente, com o público atrás de quem apoia. */
export function Combate3D({ pub, quem, votos, className }: { pub: Pub; quem: string[]; votos: Record<string, string>; className: string }) {
  const { sim, desistir } = usar3D()
  const chave = JSON.stringify([quem, pub.players.map(p => p.id)]), v = JSON.stringify(votos)
  const estado = useMemo<EstadoCombate>(() => ({ lutam: gente(quem.flatMap(id => pub.players.find(p => p.id === id) ?? [])), povo: gente(pub.players.filter(p => !quem.includes(p.id))), votos }), [chave, v])
  if (!sim) return null
  return <Cena3D key={chave} perto={false} estado={estado} desistir={desistir} className={className} criar={async o => new (await import('../mini3d/combate')).Combate(o, estado)} />
}

const VISTOS = 'nye27-entraram'
const lerVistos = (): string[] => { try { return JSON.parse(sessionStorage.getItem(VISTOS) ?? '[]') } catch { return [] } }
const MOSTRA_MS = 5200, POR_VEZ = 4

/** Cada pessoa que liga o telemóvel entra em palco, uma só vez. Só no grupo e no menu, para não estragar nenhum jogo. */
export function Entradas({ pub, pode }: { pub: Pub; pode: boolean }) {
  const vistos = useRef(new Set(lerVistos()))
  const [fila, setFila] = useState<string[]>([])
  const [agora, setAgora] = useState<string[]>([])
  useEffect(() => {
    const novos = pub.online.filter(id => !vistos.current.has(id))
    if (!novos.length) return
    novos.forEach(id => vistos.current.add(id))
    try { sessionStorage.setItem(VISTOS, JSON.stringify([...vistos.current])) } catch { /* sem armazenamento */ }
    // quem entra a meio de um jogo não é anunciado mais tarde, fora de tempo
    if (pode) setFila(f => [...f, ...novos])
  }, [pub.online])
  useEffect(() => { if (!pode) { setFila([]); setAgora([]) } }, [pode])
  useEffect(() => {
    if (agora.length || !fila.length) return
    // um instante de espera, para quem chega ao mesmo tempo entrar junto
    const id = setTimeout(() => { setAgora(fila.slice(0, POR_VEZ)); setFila(f => f.slice(POR_VEZ)); tocar('entrada') }, 500)
    return () => clearTimeout(id)
  }, [fila, agora])
  useEffect(() => {
    if (!agora.length) return
    const id = setTimeout(() => setAgora([]), MOSTRA_MS)
    return () => clearTimeout(id)
  }, [agora])
  const ps = agora.flatMap(id => pub.players.find(p => p.id === id) ?? [])
  if (!ps.length) return null
  return (
    <div className={`entrada pointer-events-none fixed bottom-[13vh] z-20 ${pub.screen === 'menu' ? 'entrada-dir right-[2vw]' : 'left-[2vw]'} flex h-[52vh] w-[min(44vw,40rem)] flex-col justify-end overflow-hidden rounded-[2rem] bg-ameixa max-sm:w-[92vw]`} role="status">
      <Festa3D key={agora.join()} pub={pub} lugares={[agora]} modo="entrada" className="absolute inset-0" />
      <p className="relative px-[1.2vw] py-[1.6vh] text-center font-letreiro text-[clamp(1.3rem,min(2.4vw,4.6vh),3rem)] leading-tight text-amarelo [overflow-wrap:anywhere]">{ps.length > 1 ? 'Chegaram' : 'Chegou'} {juntar(ps.map(p => `${p.avatar} ${p.name}`))}!</p>
    </div>
  )
}
