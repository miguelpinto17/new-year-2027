import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { aspetoDe } from '../engine/aspeto'
import { ALVO_MS } from '../engine/duelo'
import { balanco, BRACO_MS, coposDe, DEITA, deslize, esgotou, folga, forca, juntaXY, LANCES, limiteRolha, mesaDe, mira, ponteiro, pontosSeta, pressao, separaXY, SETORES, TEM_3D, torre } from '../engine/mini'
import type { TipoDuelo } from '../engine/types'
import type { Pub, PubDuelo } from '../engine/views'
import { vibrar } from '../lib/util'
import type { EstadoMini, Vivo } from '../mini3d/estado'
import { Cena3D } from './Cena3D'
import { Temporizador, type Act } from './Comuns'
import { pode3D, usar3D } from './Vista3D'

export const INFO: Record<TipoDuelo, { nome: string; regra: string; tv: string }> = {
  penaltis: { nome: 'Penáltis', regra: 'Três remates para cada um. Quem remata escolhe um lado em segredo; quem defende tenta adivinhá-lo.', tv: 'Escolham um lado!' },
  shot: { nome: 'Shot à beira da mesa', regra: 'Lancem o copo pela mesa com o dedo. Ganha quem o deixar mais perto da borda, sem cair. São três tentativas.', tv: 'O mais perto da borda ganha!' },
  braco: { nome: 'Braço de ferro', regra: 'Toquem quando o ponteiro passar pelo meio. Fora do meio, perdem força.', tv: 'Força!' },
  torre: { nome: 'Torre de copos', regra: 'Toquem para largar cada copo em cima do anterior. Ganha a torre mais alta em 25 segundos. Se cair, acabou.', tv: 'Não deixem cair a torre!' },
  setas: { nome: 'Setas', regra: 'A mão treme. Toquem no momento certo para lançar cada seta. Ganha quem fizer mais pontos com três setas.', tv: 'Três setas para cada um!' },
  rolha: { nome: 'Rolha de champanhe', regra: 'Mantenham o dedo no ecrã para agitar a garrafa. Ganha quem largar com mais pressão. Se a rolha saltar, perdem.', tv: 'Aguentem sem a rolha saltar!' },
  toques: { nome: 'Dedo furioso', regra: 'Quem tocar mais vezes no ecrã em 10 segundos ganha.', tv: 'Toquem! Toquem! Toquem!' },
  reflexos: { nome: 'Reflexos', regra: 'O ecrã vai ficar verde. O primeiro a tocar ganha. Quem tocar antes perde.', tv: 'Esperem pelo verde...' },
  relogio: { nome: 'Relógio na cabeça', regra: `Parem o relógio exatamente aos ${ALVO_MS / 1000} segundos, sem o verem.`, tv: 'Silêncio, estão a contar...' },
}
const CORES: [string, string] = ['#ff8a00', '#00d9ff']
const cm = (mm: number) => `${(mm / 10).toFixed(1).replace('.', ',')} cm`
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
export function resultadoMini(tipo: TipoDuelo, v: number): string {
  switch (tipo) {
    case 'penaltis': return plural(v, 'golo', 'golos')
    case 'shot': return v < 0 ? 'Caíram todos' : `A ${cm(v)} da borda`
    case 'torre': return plural(coposDe(v), 'copo', 'copos')
    case 'setas': return plural(v, 'ponto', 'pontos')
    case 'rolha': return v < 0 ? 'A rolha saltou!' : `Largou aos ${Math.round(v / 10)}%`
    default: return `Força ${v}`
  }
}
const genteDe = (pub: Pub, ids: string[]) => ids.map(id => { const p = pub.players.find(x => x.id === id); return { id, nome: p?.name ?? '', avatar: p?.avatar ?? '🙂', aspeto: p && aspetoDe(p) } })
const carregar = () => import('../mini3d')
/** Traz a cena enquanto ainda se está nas apostas, para aparecer logo que o jogo começa. */
export const preparar = (tipo: TipoDuelo) => { if (TEM_3D.includes(tipo) && pode3D()) void carregar().then(m => m.prepararMini(tipo)).catch(() => {}) }

/** O mesmo valor, mas só depois de a TV ter tido tempo de mostrar a jogada. */
function useAtraso<T>(valor: T, ms: number): T {
  const [v, set] = useState(valor)
  useEffect(() => { const id = setTimeout(() => set(valor), ms); return () => clearTimeout(id) }, [JSON.stringify(valor), ms])
  return v
}
const ESPERA: Partial<Record<TipoDuelo, number>> = { shot: 2100, setas: 300, torre: 250, penaltis: 1750 }

// ---------------------------------------------------------------- TV
export function MiniTv({ pub, d, act, vivos, titulo, rodape }: { pub: Pub; d: PubDuelo; act: Act; vivos: Record<string, number>; titulo: string; rodape: ReactNode }) {
  const { sim, desistir } = usar3D()
  const aJogar = d.fase === 'jogo'
  const [a, b] = d.quem
  const estado = useMemo<EstadoMini>(() => ({
    jogadas: [d.jogadas[a] ?? [], d.jogadas[b] ?? []], vivos: [vivos[a] ?? 0, vivos[b] ?? 0], valores: [d.valores[a], d.valores[b]], pen: d.pen ?? null,
    aJogar: aJogar && !d.fechado, ganha: d.vencedor === a ? 0 : d.vencedor === b ? 1 : null,
  }), [d, vivos])
  // no braço de ferro acaba logo que um braço toca na mesa, e só a TV vê os dois
  const deitou = d.tipo === 'braco' && aJogar && !d.fechado && Math.abs((vivos[a] ?? 0) - (vivos[b] ?? 0)) >= DEITA
  useEffect(() => { if (deitou) for (const id of d.quem) act({ type: 'duelo.valor', playerId: id, v: vivos[id] ?? 0 }) }, [deitou])
  const js = useAtraso(d.jogadas, ESPERA[d.tipo] ?? 0)
  const lances = useAtraso(d.pen?.lances ?? [], ESPERA.penaltis!)
  const mesa = mesaDe(d.penalti)
  const ultimo = lances[lances.length - 1]
  const nome = (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
  const marcador = (id: string, i: number): [string, string] => {
    const meus = js[id] ?? [], u = meus[meus.length - 1]
    if (d.tipo === 'penaltis') { const l = lances.filter(x => x.quem === i); return [String(l.filter(x => x.golo).length), l.map(x => (x.golo ? '●' : '○')).join(' ')] }
    if (d.fase === 'fim') return [d.valores[id] === undefined ? 'Não jogou' : resultadoMini(d.tipo, d.valores[id]), '']
    if (d.tipo === 'shot') { const f = meus.map(x => folga(x, mesa)).filter(x => x !== null); return [f.length ? cm(Math.min(...f)) : meus.length ? 'Caiu!' : 'A apontar', `${meus.length} de ${LANCES}`] }
    if (d.tipo === 'setas') return [plural(meus.reduce((s, x) => s + pontosSeta(...separaXY(x)).pontos, 0), 'ponto', 'pontos'), u === undefined ? '' : pontosSeta(...separaXY(u)).nome]
    if (d.tipo === 'torre') { const t = torre(meus); return [plural(t.copos, 'copo', 'copos'), t.caiu ? 'Caiu tudo!' : ''] }
    if (d.tipo === 'rolha') { const v = d.valores[id]; return v !== undefined ? [resultadoMini('rolha', v), ''] : [`${Math.round(vivos[id] ?? 0)}%`, ''] }
    return ['', '']
  }
  const p = d.pen
  const mostrou = p && lances.length === p.lances.length
  const cabeca = d.fase !== 'jogo' || !p ? titulo
    : p.fase === 'remate' && mostrou && ultimo ? (ultimo.golo ? `Golo de ${nome(d.quem[ultimo.quem])}!` : `Defendeu ${nome(d.quem[1 - ultimo.quem])}!`)
    : `Remata ${nome(d.quem[p.n % 2])}`
  return (
    <div className="flex flex-1 flex-col justify-between gap-[2vh]">
      {sim && <Cena3D perto={false} estado={estado} desistir={desistir} className="fixed inset-0 -z-10"
        criar={async o => (await carregar()).abrirMini(d.tipo, { ...o, semente: d.penalti, cores: CORES, gente: genteDe(pub, d.quem), meu: null, vivo: { x: 0, y: 0, mostra: false } }, estado)} />}
      <div className="grid grid-cols-[1fr_1.8fr_1fr] items-start gap-[1.2vw]">
        {d.quem.map((id, i) => {
          const j = pub.players.find(x => x.id === id), [grande, pequeno] = marcador(id, i)
          return <div key={id} className={`bloco min-w-0 px-[1.1vw] py-[1.2vh] ${i ? 'order-3 bg-ciano text-right' : 'bg-laranja'} ${d.fase === 'fim' && d.vencedor && d.vencedor !== id ? 'opacity-60' : ''}`}>
            <p className="truncate font-letreiro text-[clamp(1.1rem,min(2vw,4vh),2.6rem)] leading-tight">{j?.avatar} {j?.name}</p>
            {grande && <p className="font-letreiro text-[clamp(1.2rem,min(2.4vw,4.8vh),3.2rem)] leading-tight tabular-nums">{grande}</p>}
            {pequeno && <p className="tv-mini font-bold">{pequeno}</p>}
          </div>
        })}
        <div className="order-2 justify-self-center text-center"><h2 key={cabeca} className="duelo-entra inline-block rounded-2xl bg-ameixa/85 px-[0.7em] py-[0.25em] font-letreiro text-[clamp(1.2rem,min(2.5vw,5vh),3.4rem)] leading-tight text-amarelo" style={{ transformOrigin: '50% 0' }}>{cabeca}</h2></div>
      </div>
      {!sim && <p className="flex items-center justify-center gap-[4vw] text-[clamp(5rem,24vh,15rem)] leading-none">{d.quem.map(id => <span key={id} className={d.vencedor && d.vencedor !== id ? 'opacity-40' : ''}>{pub.players.find(p => p.id === id)?.avatar}</span>)}</p>}
      <div className="self-center text-center">{d.fase === 'jogo' ? !d.fechado && p?.fase !== 'remate' && <Temporizador pub={pub} className="tv-texto mx-auto w-[min(30rem,60vw)]" /> : rodape}</div>
    </div>
  )
}

// ---------------------------------------------------------------- telemóvel
interface Jogo { gente: ReturnType<typeof genteDe>; d: PubDuelo; id: string; eu: 0 | 1; act: Act; fim: (v: number) => void; toques: (v: number) => void }
const parado = { onContextMenu: (e: React.MouseEvent) => e.preventDefault() }

/** A janela do jogo: a cena em 3D por trás e, por cima, o que cada jogo lá puser. */
function Janela({ j, vivo, jogadas = [], valor, simples, children }: { j: Jogo; vivo: Vivo; jogadas?: number[]; valor?: number; simples: ReactNode; children?: ReactNode }) {
  const { sim, desistir } = usar3D()
  const { d, eu } = j
  const [ha, setHa] = useState(false)
  const estado = useMemo<EstadoMini>(() => {
    const par = <T,>(meu: T, outro: T): [T, T] => (eu ? [outro, meu] : [meu, outro])
    return { jogadas: par<number[]>(jogadas, []), vivos: [0, 0], valores: par<number | undefined>(valor, undefined), pen: d.pen ?? null, aJogar: d.fase === 'jogo' && !d.fechado, ganha: null }
  }, [d, jogadas, valor, eu])
  return (
    <div className="janela relative h-[clamp(17rem,58dvh,36rem)] overflow-hidden rounded-3xl bg-botao" {...parado}>
      {sim && <Cena3D perto estado={estado} desistir={desistir} pronto={setHa} className="absolute inset-0" criar={async o => (await carregar()).abrirMini(d.tipo, { ...o, semente: d.penalti, cores: CORES, gente: j.gente, meu: eu, vivo }, estado)} />}
      {!ha && <div className="absolute inset-0 grid place-items-center">{simples}</div>}
      {children}
    </div>
  )
}
const Aviso = ({ children }: { children: ReactNode }) => <p role="status" className="pointer-events-none absolute inset-x-3 top-3 rounded-2xl bg-ameixa/85 px-3 py-2 text-center font-letreiro text-2xl leading-tight text-amarelo">{children}</p>
/** Corre a cada imagem enquanto está ligado, com os segundos desde que ligou. */
function useCiclo(ligado: boolean, f: (t: number) => void, chave: unknown = 0) {
  const g = useRef(f)
  g.current = f
  useEffect(() => {
    if (!ligado) return
    const t0 = performance.now()
    let q = requestAnimationFrame(function ciclo() { q = requestAnimationFrame(ciclo); g.current((performance.now() - t0) / 1000) })
    return () => cancelAnimationFrame(q)
  }, [ligado, chave])
}
function useJogadas({ d, id, act }: Jogo) {
  // se a página for recarregada a meio, continua de onde ia
  const [js, set] = useState<number[]>(() => d.jogadas[id] ?? [])
  return [js, (v: number) => { set(x => [...x, v]); act({ type: 'duelo.jogada', playerId: id, v }) }] as const
}

function Shot(j: Jogo) {
  const { d } = j
  const vivo = useRef<Vivo>({ x: 0, y: 0, mostra: true }).current
  const [js, jogar] = useJogadas(j)
  const [livre, setLivre] = useState(true)
  const [dica, setDica] = useState('')
  const rasto = useRef<{ y: number; t: number }[]>([])
  const mesa = mesaDe(d.penalti), aJogar = d.fase === 'jogo'
  const largar = (e: React.PointerEvent) => {
    const r = rasto.current
    rasto.current = []
    const fim = { y: e.clientY, t: e.timeStamp }, de = r.find(p => fim.t - p.t < 110)
    if (!de || !livre || !aJogar || js.length >= LANCES) return
    const f = (de.y - fim.y) / Math.max(16, fim.t - de.t) * 1000 / e.currentTarget.clientHeight
    if (f < 0.15) return setDica('Desliza o dedo para cima')
    const v = deslize(f), q = folga(v, mesa)
    vibrar(30); jogar(v); setLivre(false); setDica('')
    // o tempo que o copo leva a parar
    setTimeout(() => { setDica(q === null ? 'Caiu!' : `Ficou a ${cm(q)} da borda`); if (q === null) vibrar([80, 40, 120]) }, Math.min(2100, 1000 * Math.sqrt((2 * Math.min(v, mesa)) / 1000 / 2.3) + (q === null ? 350 : 100)))
    setTimeout(() => setLivre(true), 2500)
  }
  return <>
    <Janela j={j} vivo={vivo} jogadas={js} simples={<p className="px-6 text-center text-2xl font-bold">Desliza o dedo para cima. Quanto mais depressa, mais longe vai o copo.</p>}>
      <div className="absolute inset-0 touch-none" role="button" aria-label="Lançar o copo" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); rasto.current = [{ y: e.clientY, t: e.timeStamp }] }}
        onPointerMove={e => { if (rasto.current.length) rasto.current.push({ y: e.clientY, t: e.timeStamp }) }} onPointerUp={largar} onPointerCancel={() => { rasto.current = [] }} />
      <Aviso>{dica || (js.length >= LANCES ? 'Já está!' : livre ? 'Desliza para cima' : 'Vai, vai...')}</Aviso>
    </Janela>
    <p className="text-center text-lg font-semibold">{js.length >= LANCES ? 'Olha para a TV.' : `Tentativa ${js.length + 1} de ${LANCES}`}</p>
  </>
}

function AlvoSimples({ vivo, js }: { vivo: Vivo; js: number[] }) {
  const m = useRef<SVGGElement>(null)
  useCiclo(true, () => m.current?.setAttribute('transform', `translate(${vivo.x} ${-vivo.y})`))
  const p = (r: number, a: number) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`
  const fatia = (i: number, a: number, b: number) => { const x = ((i - 0.5) * Math.PI) / 10, y = x + Math.PI / 10; return `M${p(a, x)}L${p(b, x)}A${b} ${b} 0 0 1 ${p(b, y)}L${p(a, y)}Z` }
  return <svg viewBox="-215 -215 430 430" className="size-full" aria-hidden="true"><circle r="212" fill="#111" />
    {SETORES.map((n, i) => <g key={n}>{([[16, 170, 0], [99, 107, 1], [162, 170, 1]] as const).map(([a, b, t]) => <path key={a} d={fatia(i, a, b)} fill={t ? (i % 2 ? '#0a7a3b' : '#b3141c') : i % 2 ? '#e4d3a8' : '#161414'} />)}
      <text x={190 * Math.sin((i * Math.PI) / 10)} y={-190 * Math.cos((i * Math.PI) / 10) + 8} textAnchor="middle" fontSize="24" fill="#fff">{n}</text></g>)}
    <circle r="16" fill="#0a7a3b" /><circle r="6.5" fill="#b3141c" />
    {js.map((v, i) => { const [x, y] = separaXY(v); return <circle key={i} cx={x} cy={-y} r="6" fill="#ff8a00" stroke="#fff" strokeWidth="2" /> })}
    <g ref={m}><circle r="17" fill="none" stroke="#ffe600" strokeWidth="4" /><circle r="3" fill="#ffe600" /></g></svg>
}
function Setas(j: Jogo) {
  const vivo = useRef<Vivo>({ x: 0, y: 0, mostra: false }).current
  const [js, jogar] = useJogadas(j)
  const [livre, setLivre] = useState(true)
  const pode = j.d.fase === 'jogo' && livre && js.length < LANCES
  const lancar = () => { if (!pode) return; vibrar(30); jogar(juntaXY(vivo.x, vivo.y)); setLivre(false); vivo.mostra = false; setTimeout(() => setLivre(true), 1100) }
  // quem fica à espera do momento perfeito acaba por lançar à sorte
  useCiclo(pode, t => { [vivo.x, vivo.y] = mira(t, js.length, j.d.penalti + j.eu * 50); vivo.mostra = true; if (t > 8) lancar() }, js.length)
  const u = js.length ? pontosSeta(...separaXY(js[js.length - 1])) : null
  return <>
    <Janela j={j} vivo={vivo} jogadas={js} simples={<AlvoSimples vivo={vivo} js={js} />}>
      <button aria-label="Lançar a seta" className="absolute inset-0 touch-none" onPointerDown={lancar} onClick={e => { if (e.detail === 0) lancar() }} />
      <Aviso>{!livre && u ? u.nome : js.length >= LANCES ? 'Já está!' : 'Toca para lançar'}</Aviso>
    </Janela>
    <p className="text-center text-lg font-semibold">{js.length >= LANCES ? 'Olha para a TV.' : `Seta ${js.length + 1} de ${LANCES}.`} Tens {plural(js.reduce((s, v) => s + pontosSeta(...separaXY(v)).pontos, 0), 'ponto', 'pontos')}.</p>
  </>
}

function Torre(j: Jogo) {
  const vivo = useRef<Vivo>({ x: 0, y: 0, mostra: false }).current
  const [js, jogar] = useJogadas(j)
  const [livre, setLivre] = useState(true)
  const no = useRef<SVGRectElement>(null)
  const { copos, caiu } = torre(js), acabou = esgotou('torre', js)
  const pode = j.d.fase === 'jogo' && livre && !acabou
  const largar = () => {
    if (!pode) return
    const x = vivo.x
    vivo.mostra = false; jogar(x); setLivre(false); setTimeout(() => setLivre(true), 350)
    vibrar(torre([...js, x]).caiu ? [120, 50, 200] : 20)
  }
  useCiclo(pode, t => { vivo.x = balanco(t, js.length); vivo.mostra = true; no.current?.setAttribute('x', String(vivo.x - 48)) }, js.length)
  const base = Math.max(0, js.length - 4)
  return <>
    <Janela j={j} vivo={vivo} jogadas={js} simples={<svg viewBox="-200 -330 400 430" className="size-full" aria-hidden="true">
      {js.slice(base).map((x, i) => <rect key={base + i} x={x - 48} y={-i * 66} width="96" height="62" rx="8" fill={CORES[j.eu]} opacity={caiu ? 0.4 : 1} />)}
      {!acabou && <rect ref={no} x="-48" y={-(js.length - base) * 66 - 40} width="96" height="62" rx="8" fill="#fff" />}</svg>}>
      <button aria-label="Largar o copo" className="absolute inset-0 touch-none" onPointerDown={largar} onClick={e => { if (e.detail === 0) largar() }} />
      <Aviso>{caiu ? 'Caiu tudo!' : acabou ? 'Chegaste ao teto!' : plural(copos, 'copo', 'copos')}</Aviso>
    </Janela>
    <p className="text-center text-lg font-semibold">{acabou ? 'Olha para a TV.' : 'Toca para largar o copo.'}</p>
  </>
}

function Rolha(j: Jogo) {
  const { d, fim, toques } = j
  const vivo = useRef<Vivo>({ x: 0, y: 0, mostra: true }).current
  const [preso, setPreso] = useState(false)
  const [valor, setValor] = useState<number | undefined>(d.valores[j.id])
  const [p, setP] = useState(0)
  const dito = useRef(0)
  const acabar = (v: number) => { if (valor !== undefined) return; setPreso(false); setValor(v); toques(Math.round(vivo.x)); fim(v); vibrar(v < 0 ? [200, 60, 300] : 40) }
  const pode = d.fase === 'jogo' && valor === undefined
  useCiclo(preso && pode, t => {
    vivo.x = pressao(t); setP(Math.round(vivo.x))
    if (vivo.x >= limiteRolha(d.penalti)) return acabar(-1)
    if (t - dito.current > 0.25) { dito.current = t; toques(Math.round(vivo.x)); vibrar(10 + vivo.x / 2) }
  })
  const largar = () => { if (preso) acabar(Math.round(vivo.x * 10)) }
  return <>
    <Janela j={j} vivo={vivo} valor={valor} simples={<p className="font-letreiro text-7xl tabular-nums">{p}%</p>}>
      <button aria-label="Agitar a garrafa" className="absolute inset-0 touch-none select-none" {...parado}
        onPointerDown={e => { if (!pode || preso) return; e.currentTarget.setPointerCapture(e.pointerId); dito.current = 0; setPreso(true); vibrar(20) }} onPointerUp={largar} onPointerCancel={largar}
        onKeyDown={e => { if (e.key === ' ' && !e.repeat && pode) { dito.current = 0; setPreso(true) } }} onKeyUp={e => { if (e.key === ' ') largar() }} />
      <Aviso>{valor === undefined ? (preso ? `${p}%` : 'Carrega e não largues') : resultadoMini('rolha', valor)}</Aviso>
    </Janela>
    <p className="text-center text-lg font-semibold">{valor === undefined ? 'Larga antes de a rolha saltar.' : 'Olha para a TV.'}</p>
  </>
}

function Braco({ d, id, fim, toques }: Jogo) {
  const agulha = useRef<HTMLSpanElement>(null)
  const agora = useRef(0)
  const total = useRef(0)
  const ultimo = useRef(-1)
  const dito = useRef(0)
  const [f, setF] = useState(0)
  const [bom, setBom] = useState<number | null>(null)
  const [acabou, setAcabou] = useState(d.valores[id] !== undefined)
  const aJogar = d.fase === 'jogo' && !acabou
  useCiclo(aJogar, t => {
    agora.current = t
    if (agulha.current) agulha.current.style.left = `${50 + 48 * ponteiro(t)}%`
    if (t - dito.current > 0.25) { dito.current = t; toques(total.current) }
    if (t * 1000 >= BRACO_MS) { setAcabou(true); vibrar(200); fim(total.current) }
  })
  const tocar = () => {
    if (!aJogar || agora.current - ultimo.current < 0.22) return
    ultimo.current = agora.current
    const g = forca(ponteiro(agora.current))
    total.current = Math.max(0, Math.min(300, total.current + g)); setF(total.current); setBom(g); vibrar(g > 5 ? 40 : g > 0 ? 15 : [20, 30, 20])
  }
  return <>
    <button aria-label="Fazer força" className={`relative grid h-[clamp(17rem,58dvh,36rem)] w-full touch-none select-none content-center gap-8 rounded-3xl p-5 text-ameixa ${bom === null ? 'bg-ciano' : bom > 5 ? 'bg-lima' : bom > 0 ? 'bg-amarelo' : 'bg-rubi'}`} onPointerDown={tocar} onClick={e => { if (e.detail === 0) tocar() }}>
      <span className="text-center font-letreiro text-4xl leading-tight">{acabou ? 'Já está!' : bom === null ? 'Toca quando passar pelo meio' : bom > 5 ? 'Em cheio!' : bom > 0 ? 'Quase!' : 'Falhaste!'}</span>
      <span className="relative block h-20 overflow-hidden rounded-2xl bg-ameixa"><span className="absolute inset-y-0 left-[29.8%] w-[40.4%] bg-amarelo" /><span className="absolute inset-y-0 left-[41.8%] w-[16.4%] bg-lima" />
        <span ref={agulha} className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 rounded-full bg-claro shadow-[0_0_0_3px_#2a0038]" /></span>
      <span className="text-center font-letreiro text-3xl tabular-nums">Força {f}</span>
    </button>
    <p className="text-center text-lg font-semibold">{acabou ? 'Olha para a TV.' : 'Verde dá muita força. Fora das cores, perdes força.'}</p>
  </>
}

function Penaltis(j: Jogo) {
  const { d, id, eu, act } = j
  const vivo = useRef<Vivo>({ x: 0, y: 0, mostra: false }).current
  const p = d.pen
  const [escolha, setEscolha] = useState<{ n: number; c: number } | null>(null)
  const remata = (p?.n ?? 0) % 2 === eu
  const minha = p && (escolha?.n === p.n ? escolha.c : null)
  const pode = d.fase === 'jogo' && p?.fase === 'escolha' && minha === null && !d.escolheram.includes(id)
  const lances = useAtraso(p?.lances ?? [], ESPERA.penaltis!)
  const u = p?.fase === 'remate' && lances.length === p.lances.length ? lances[lances.length - 1] : null
  const escolher = (c: number) => {
    if (!pode) return
    vibrar(30); setEscolha({ n: p.n, c })
    // quem defende está de frente para a bola: a sua esquerda é a direita da TV
    act({ type: 'duelo.jogada', playerId: id, v: remata ? c : 2 - c })
  }
  return <>
    <Janela key={eu} j={j} vivo={vivo} simples={<span className="text-8xl" aria-hidden="true">{remata ? '⚽' : '🧤'}</span>}>
      <div className="absolute inset-0 grid grid-cols-3 items-end gap-2 p-3">{['Esquerda', 'Meio', 'Direita'].map((n, c) => (
        <button key={n} aria-label={`${remata ? 'Rematar' : 'Defender'}: ${n}`} disabled={!pode} onClick={() => escolher(c)}
          className={`flex h-full touch-manipulation items-end justify-center rounded-2xl border-4 pb-3 font-letreiro text-lg leading-tight transition-colors ${p?.fase === 'remate' ? 'invisible' : minha === c ? 'border-amarelo bg-amarelo/30' : pode ? 'border-claro/50 bg-claro/5' : 'border-transparent opacity-60'}`}><span className="rounded-xl bg-ameixa/85 px-2 py-1">{n}</span></button>))}</div>
      <Aviso>{u ? (u.golo === (u.quem === eu) ? (u.golo ? 'Golo!' : 'Defendeste!') : u.golo ? 'Sofreste golo!' : 'Falhaste!') : !p || p.fase === 'remate' ? '...' : !pode ? 'À espera do outro' : remata ? 'Para onde rematas?' : 'Para onde te atiras?'}</Aviso>
    </Janela>
    <p className="text-center text-lg font-semibold tabular-nums">Tu {lances.filter(l => l.quem === eu && l.golo).length}, adversário {lances.filter(l => l.quem !== eu && l.golo).length}</p>
  </>
}

const JOGO: Partial<Record<TipoDuelo, (j: Jogo) => ReactNode>> = { shot: Shot, setas: Setas, torre: Torre, rolha: Rolha, braco: Braco, penaltis: Penaltis }
export function MiniTelemovel({ pub, d, id, act, fim, toques }: { pub: Pub; d: PubDuelo; id: string; act: Act; fim: (v: number) => void; toques: (v: number) => void }) {
  const J = JOGO[d.tipo]!
  const contagem = d.fase === 'contagem'
  return (
    <div className="space-y-3">
      {/* a cena já está por trás da contagem, para o jogo começar logo a sério */}
      <div className="relative space-y-3"><J gente={genteDe(pub, d.quem)} d={d} id={id} eu={d.quem[1] === id ? 1 : 0} act={act} fim={fim} toques={toques} />
        {contagem && <div className="absolute inset-0 z-10 grid content-center gap-3 rounded-3xl bg-ameixa/90 p-5"><h2 className="font-letreiro text-4xl leading-tight text-amarelo">{INFO[d.tipo].nome}</h2><p className="text-lg">{INFO[d.tipo].regra}</p><Temporizador pub={pub} className="text-3xl" /></div>}</div>
      {d.fase === 'jogo' && d.tipo !== 'penaltis' && !d.fechado && <Temporizador pub={pub} />}
      {d.fase === 'jogo' && d.pen?.fase === 'escolha' && <Temporizador pub={pub} />}
    </div>
  )
}
