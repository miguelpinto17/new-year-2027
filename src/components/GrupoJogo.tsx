import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { aspetoDe } from '../engine/aspeto'
import { goles } from '../engine/decks'
import { batida, BATIDAS, CORDA_S, golesPonte, melhorRitmo, META_LUZ, PARTE_MS, pontosBatida, quantosBebem, SALTO_S } from '../engine/grupo'
import { timeLeft } from '../engine/reducer'
import type { Priv, Pub, PubCorda, PubLuz, PubPonte } from '../engine/views'
import { jogos } from '../lib/jogos'
import { estalar, tocar } from '../lib/sound'
import { festa, useTick, vibrar } from '../lib/util'
import type { EstadoCorda } from '../mini3d/corda'
import type { EstadoLuz } from '../mini3d/luz'
import type { EstadoPonte } from '../mini3d/ponte'
import { Cena3D } from './Cena3D'
import { Temporizador, type Act } from './Comuns'
import { usar3D } from './Vista3D'
import { JaVotaram, juntar } from './Votos'

type PubGrupo = PubCorda | PubPonte | PubLuz
export const LADOS = [{ nome: 'Amarelos', fundo: 'bg-amarelo' }, { nome: 'Azuis', fundo: 'bg-ciano' }] as const
export const REGRAS = {
  corda: 'Toca no telemóvel ao ritmo da batida. O lado que acertar melhor puxa mais. Quem perder vai ao banho de espuma.',
  ponte: 'Em cada passo, escolhe um vidro: esquerda ou direita. Um deles parte-se. Quem já caiu também escolhe, para dar azar aos outros.',
  luz: 'Luz verde: toca depressa para correr. Luz vermelha: tira o dedo. Quem tocar no vermelho volta ao início.',
} as const
const nomeDe = (pub: Pub) => (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
const genteDe = (pub: Pub, ids: string[]) => ids.flatMap(id => { const p = pub.players.find(x => x.id === id); return p ? [{ id, nome: p.name, avatar: p.avatar, aspeto: aspetoDe(p) }] : [] })
const paga = (n: number, plural: boolean, seco: boolean) => (seco ? (plural ? 'fazem um desafio' : 'faz um desafio') : `${plural ? 'bebem' : 'bebe'} ${goles(n)}`)
const manda = (n: number, plural: boolean, seco: boolean) => (seco ? (plural ? 'escolhem quem faz um desafio' : 'escolhe quem faz um desafio') : `${plural ? 'distribuem' : 'distribui'} ${goles(n)}`)

/** Verdadeiro quando já passou este tempo desde o início da fase, contado pelo relógio do jogo. */
function usePassou(pub: Pub, total: number, ms: number, ativo: boolean) {
  const [sim, set] = useState(false)
  useEffect(() => {
    if (!ativo || !pub.timer) return set(false)
    const falta = ms - (total - timeLeft(pub.timer, Date.now()))
    if (falta <= 0) return set(true)
    set(false)
    const id = setTimeout(() => set(true), falta)
    return () => clearTimeout(id)
  }, [ativo, pub.timer?.endsAt, ms, total])
  return sim && ativo
}
const fimDe = (pub: Pub) => pub.timer?.endsAt ?? null

// ---------------------------------------------------------------- TV
function Moldura({ titulo, sub, children }: { titulo: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-[2vh]">
      <div className="flex flex-col items-start gap-[1vh]">
        <h2 key={titulo} className="duelo-entra rounded-2xl bg-ameixa/85 px-[0.7em] py-[0.25em] font-letreiro text-[clamp(1.3rem,min(3.2vw,6vh),4rem)] leading-tight text-amarelo">{titulo}</h2>
        {sub && <div className="tv-texto max-w-[58ch] rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.4em] empty:hidden">{sub}</div>}
      </div>
      <div className="flex flex-col items-start gap-[1.4vh]">{children}</div>
    </div>
  )
}
function Contar({ pub }: { pub: Pub }) {
  useTick(100)
  const n = pub.timer ? Math.ceil(timeLeft(pub.timer, Date.now()) / 1000) : 0
  return n > 0 ? <p key={n} className="duelo-entra pointer-events-none fixed inset-0 grid place-items-center font-letreiro text-[38vh] leading-none text-amarelo [text-shadow:0.04em_0.04em_0_var(--color-ameixa)]" style={{ transformOrigin: '50% 50%' }}>{n}</p> : null
}
const Caras = ({ pub, ids }: { pub: Pub; ids: string[] }) => <ul className="tv-texto flex flex-wrap gap-[0.4em]">{genteDe(pub, ids).map(p => <li key={p.id} className="rounded-xl bg-ameixa text-claro px-[0.6em] py-[0.15em] font-semibold">{p.avatar} {p.nome}</li>)}</ul>

function CordaTv({ pub, g }: { pub: Pub; g: PubCorda }) {
  const { sim, desistir } = usar3D()
  const [pronto, setPronto] = useState(false)
  const lados = useMemo(() => g.lados.map(l => genteDe(pub, l)) as EstadoCorda['lados'], [g.lados, pub.players])
  const estado = useMemo<EstadoCorda>(() => ({ fase: g.phase, lados, pos: g.pos, vencedor: g.vencedor, fim: fimDe(pub) }), [g, lados, pub.timer])
  const fim = fimDe(pub)
  useEffect(() => {
    if (g.phase !== 'jogo' || fim === null) return
    let i = BATIDAS.findIndex(b => b > CORDA_S * 1000 - (fim - Date.now()))
    const id = setInterval(() => { if (i >= 0 && BATIDAS[i] !== undefined && CORDA_S * 1000 - (fim - Date.now()) >= BATIDAS[i]) { i++; tocar('batida') } }, 12)
    return () => clearInterval(id)
  }, [g.phase, fim])
  const w = g.vencedor, melhor = melhorRitmo(g.pontos)
  const titulo = g.phase === 'pronto' ? 'Puxar a corda' : g.phase === 'contagem' ? 'Agarrem a corda!' : g.phase === 'jogo' ? (Math.abs(g.pos) > 0.7 ? `Os ${LADOS[g.pos < 0 ? 0 : 1].nome} estão quase!` : 'Toquem ao ritmo!') : w === null ? 'Empate!' : `Ganham os ${LADOS[w].nome}!`
  return (
    <Moldura titulo={titulo} sub={g.phase === 'pronto' ? REGRAS.corda : null}>
      {sim && <Cena3D perto={false} estado={estado} desistir={desistir} pronto={setPronto} className="fixed inset-0 -z-10" criar={async o => new (await import('../mini3d/corda')).Corda3D(o, estado)} />}
      {g.phase === 'contagem' && <Contar pub={pub} />}
      {!(sim && pronto) && <div className="grid w-full grid-cols-2 gap-[2vw]">{g.lados.map((l, i) => <div key={i} className={`bloco space-y-[1vh] px-[1.4vw] py-[1.6vh] ${LADOS[i].fundo}`}><h3 className="font-letreiro text-[clamp(1.3rem,min(2.6vw,5vh),3rem)]">{LADOS[i].nome}</h3><Caras pub={pub} ids={l} /></div>)}</div>}
      {g.phase === 'jogo' && <div className="flex w-full items-center gap-[2vw]">
        <div className="relative h-[3.4vh] flex-1 overflow-hidden rounded-full border-4 border-ameixa bg-ciano" role="img" aria-label="Quem está a ganhar"><div className="h-full bg-amarelo transition-[width] duration-700 ease-linear" style={{ width: `${50 - g.pos * 50}%` }} /><span className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-ameixa" /></div>
        <Temporizador pub={pub} className="tv-texto w-[24vw]" /></div>}
      {g.phase === 'fim' && <>
        <p className="regra tv-texto">{w === null ? `Ninguém cedeu: todos ${paga(1, true, pub.seco)}.` : `Os ${LADOS[1 - w].nome} ${paga(2, true, pub.seco)}.`}</p>
        {melhor && <p className="tv-texto rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.4em]">Melhor ritmo: <strong className="text-amarelo">{nomeDe(pub)(melhor)}</strong></p>}
      </>}
    </Moldura>
  )
}

function PonteTv({ pub, g }: { pub: Pub; g: PubPonte }) {
  const { sim, desistir } = usar3D()
  const [pronto, setPronto] = useState(false)
  const nome = nomeDe(pub)
  const gente = useMemo(() => genteDe(pub, g.ids), [g.ids.join(), pub.players])
  const estado = useMemo<EstadoPonte>(() => ({ fase: g.phase, gente, n: g.n, vivos: g.vivos, escolhas: g.escolhas, parte: g.parte, aguentou: g.aguentou, fim: fimDe(pub) }), [g, gente, pub.timer])
  const partiu = usePassou(pub, SALTO_S * 1000, PARTE_MS, g.phase === 'salto')
  useEffect(() => { if (partiu) { tocar(g.aguentou ? 'certo' : 'vidro'); if (!g.aguentou && g.vivos.some(id => g.escolhas[id] === g.parte)) tocar('espanto') } }, [partiu])
  // o vidro vai estalando até se partir
  useEffect(() => { const falta = (fimDe(pub) ?? 0) - Date.now() - (SALTO_S * 1000 - PARTE_MS); if (g.phase === 'salto' && falta > 1200) estalar(falta) }, [g.phase, g.n])
  const cairam = g.vivos.filter(id => g.escolhas[id] === g.parte)
  const titulo = g.phase === 'pronto' ? 'Ponte de vidro' : g.phase === 'escolha' ? (g.vivos.length === 2 ? `${nome(g.vivos[0])} ou ${nome(g.vivos[1])}?` : 'Esquerda ou direita?')
    : g.phase === 'salto' ? (!partiu ? 'Qual é que se parte?' : g.aguentou ? 'Rachou, mas aguentou!' : cairam.length ? `${cairam.length > 4 ? `Caíram ${cairam.length} pessoas` : `${cairam.length > 1 ? 'Caíram' : 'Caiu'} ${juntar(cairam.map(nome))}`}!` : 'Desta escaparam todos!')
    : `${g.vivos.length > 1 ? 'Sobreviveram' : 'Sobreviveu'} ${juntar(g.vivos.map(nome))}!`
  const quedas = [...new Set(g.caidos.map(x => x.n))].sort((a, b) => a - b).map(n => ({ n, ids: g.caidos.filter(x => x.n === n).map(x => x.id) }))
  return (
    <Moldura titulo={titulo} sub={g.phase === 'pronto' ? REGRAS.ponte : null}>
      {sim && <Cena3D perto={false} estado={estado} desistir={desistir} pronto={setPronto} className="fixed inset-0 -z-10" criar={async o => new (await import('../mini3d/ponte')).Ponte3D(o, estado)} />}
      {!(sim && pronto) && g.phase !== 'fim' && (g.phase === 'salto' ? <div className="grid w-full grid-cols-2 gap-[2vw]">{([0, 1] as const).map(l => <div key={l} className={`bloco min-h-[34vh] space-y-[1vh] px-[1.4vw] py-[1.6vh] ${partiu && l === g.parte && !g.aguentou ? 'bg-rubi' : partiu ? 'bg-lima' : 'bg-ciano'}`}><h3 className="font-letreiro text-[clamp(1.3rem,min(2.6vw,5vh),3rem)]">{l ? 'Direita' : 'Esquerda'}{partiu && l === g.parte && !g.aguentou ? ': partiu-se!' : ''}</h3><Caras pub={pub} ids={g.vivos.filter(id => g.escolhas[id] === l)} /></div>)}</div> : <Caras pub={pub} ids={g.vivos} />)}
      {g.phase === 'escolha' && <div className="w-full space-y-[1vh]"><div className="w-fit rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.3em] empty:hidden"><JaVotaram pub={pub} g={{ voted: g.voted.filter(id => g.vivos.includes(id)), order: g.vivos }} /></div><Temporizador pub={pub} className="tv-texto w-full max-w-[60vw]" /></div>}
      {g.phase === 'fim' && <>
        <div className="painel tv-texto space-y-[0.6vh] px-[1.4vw] py-[1.4vh]">{quedas.map(q => <p key={q.n}><strong className="text-rubi">{pub.seco ? `Queda no ${q.n}.º passo` : q.ids.length > 1 ? `Bebem ${goles(golesPonte(q.n))}` : `Bebe ${goles(golesPonte(q.n))}`}:</strong> {juntar(q.ids.map(nome))}</p>)}</div>
        <p className="regra tv-texto">{juntar(g.vivos.map(nome))} {manda(3, g.vivos.length > 1, pub.seco)}.</p>
      </>}
    </Moldura>
  )
}

function LuzTv({ pub, g }: { pub: Pub; g: PubLuz }) {
  const { sim, desistir } = usar3D()
  const [pronto, setPronto] = useState(false)
  const nome = nomeDe(pub)
  const gente = useMemo(() => genteDe(pub, g.ids), [g.ids.join(), pub.players])
  const estado = useMemo<EstadoLuz>(() => ({ fase: g.phase, gente, pos: g.pos, luz: g.luz, quedas: g.quedas, chegada: g.chegada, bebem: g.bebem }), [g, gente])
  const vermelha = g.phase === 'jogo' && g.luz === 'vermelha'
  const [pior, vezes] = Object.entries(g.quedas).sort((a, b) => b[1] - a[1])[0] ?? []
  const n = quantosBebem(g.ids.length)
  const titulo = g.phase === 'pronto' ? 'Luz verde, luz vermelha' : g.phase === 'contagem' ? 'Aos vossos lugares!' : g.phase === 'jogo' ? (vermelha ? 'Luz vermelha! Quietos!' : 'Luz verde! Corram!')
    : g.chegada.length ? `Ganha ${nome(g.chegada[0])}!` : 'Ninguém chegou à meta!'
  return (
    <Moldura titulo={titulo} sub={g.phase === 'pronto' ? `${REGRAS.luz} ${n === 1 ? 'O último' : `Os últimos ${n}`} ${paga(2, n > 1, pub.seco)}.` : null}>
      {g.phase === 'jogo' && <div className="fixed left-[50vw] top-[10vh] w-[29vw]"><Temporizador pub={pub} className="tv-texto" /></div>}
      {sim && <Cena3D perto={false} estado={estado} desistir={desistir} pronto={setPronto} className="fixed inset-0 -z-10" criar={async o => new (await import('../mini3d/luz')).Luz3D(o, estado)} />}
      {g.phase === 'contagem' && <Contar pub={pub} />}
      {!(sim && pronto) && <ul className="grid w-full grid-cols-2 gap-x-[2vw] gap-y-[0.7vh] tv-mini">{gente.map(p => <li key={p.id} className="flex items-center gap-3"><span className="w-[9em] truncate font-bold">{p.avatar} {p.nome}</span><span className={`h-[1.3em] flex-1 rounded-full bg-ameixa ${vermelha ? 'ring-2 ring-rubi' : ''}`}><span className="block h-full rounded-full bg-lima transition-[width] duration-700" style={{ width: `${g.chegada.includes(p.id) ? 100 : Math.min(98, ((g.pos[p.id] ?? 0) / META_LUZ) * 100)}%` }} /></span></li>)}</ul>}
      {g.phase === 'jogo' && g.chegada.length > 0 && <p className="tv-texto ml-[13vw] rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.4em]">Já {g.chegada.length > 1 ? 'chegaram' : 'chegou'}: <strong>{juntar(g.chegada.slice(0, 4).map(nome))}</strong></p>}
      {g.phase === 'fim' && <>
        {g.bebem.length > 0 && <p className="regra tv-texto ml-[13vw]">{juntar(g.bebem.map(nome))} {paga(2, g.bebem.length > 1, pub.seco)}.</p>}
        <p className="tv-texto ml-[13vw] rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.4em] empty:hidden">{g.chegada.length > 0 && `${nome(g.chegada[0])} ${manda(2, false, pub.seco)}. `}{pior && nome(pior) && `${nome(pior)} voltou ao início ${vezes === 1 ? '1 vez' : `${vezes} vezes`}.`}</p>
      </>}
    </Moldura>
  )
}

export function GrupoTv({ pub, g }: { pub: Pub; g: PubGrupo }) {
  const antes = useRef(g)
  useEffect(() => {
    const h = antes.current
    antes.current = g
    if (g.phase !== h.phase) {
      if (g.phase === 'fim') { tocar('vitoria'); tocar('aplauso'); festa() } else tocar(g.phase === 'jogo' ? 'verde' : 'carta')
    } else if (g.kind === 'luz' && h.kind === 'luz') {
      if (g.luz !== h.luz) tocar(g.luz === 'verde' ? 'verde' : 'vermelha')
      else if (g.chegada.length > h.chegada.length) tocar('certo')
      else if (Object.keys(g.apanhados).some(id => g.apanhados[id] !== h.apanhados[id])) tocar('errado')
    } else if (g.kind === 'ponte' && h.kind === 'ponte' && g.voted.length > h.voted.length) tocar('clique')
  }, [g])
  return g.kind === 'corda' ? <CordaTv pub={pub} g={g} /> : g.kind === 'ponte' ? <PonteTv pub={pub} g={g} /> : <LuzTv pub={pub} g={g} />
}

// ---------------------------------------------------------------- telemóvel
/** Diz à TV o total de toques, sem mandar uma mensagem por cada um. */
export function useContador(toques: (v: number) => void, ativo: boolean) {
  const total = useRef(0)
  const dito = useRef(0)
  const manda = useRef(toques)
  manda.current = toques
  const dizer = () => { if (dito.current !== total.current) manda.current((dito.current = total.current)) }
  useEffect(() => {
    if (!ativo) return
    total.current = dito.current = 0
    const id = setInterval(dizer, 280)
    return () => { dizer(); clearInterval(id) }
  }, [ativo])
  return { total, dizer }
}
const Cabeca = ({ t, children }: { t: string; children?: ReactNode }) => <div className="space-y-2"><h2 role="status" className="font-letreiro text-3xl leading-tight text-amarelo">{t}</h2>{children && <div className="text-lg">{children}</div>}</div>
const BOTAO = 'janela relative grid h-[clamp(15rem,50dvh,32rem)] w-full touch-none place-items-center overflow-hidden rounded-3xl border-4 border-ameixa font-letreiro text-4xl leading-tight text-ameixa'

function CordaPuxar({ pub, lado, toques }: { pub: Pub; lado: 0 | 1; toques: (v: number) => void }) {
  const { total } = useContador(toques, true)
  const aro = useRef<HTMLSpanElement>(null)
  const alvo = useRef<HTMLSpanElement>(null)
  const feita = useRef(-1)
  const [diz, setDiz] = useState({ t: 'Toca quando o círculo fechar', n: 0 })
  const fim = fimDe(pub)
  const agora = () => (fim === null ? -1 : CORDA_S * 1000 - (fim - Date.now()))
  useEffect(() => {
    let q = 0
    const f = () => {
      q = requestAnimationFrame(f)
      const t = agora(), i = BATIDAS.findIndex(b => b > t - 60)
      if (i < 0 || t < 0 || !aro.current) return
      const falta = Math.max(0, BATIDAS[i] - t), antes = i ? BATIDAS[i] - BATIDAS[i - 1] : 900
      aro.current.style.transform = `scale(${1 + 1.5 * Math.min(1, falta / antes)})`; aro.current.style.opacity = String(1.1 - 0.7 * Math.min(1, falta / antes))
    }
    f()
    return () => cancelAnimationFrame(q)
  }, [fim])
  const puxar = () => {
    const t = agora()
    if (t < 0) return
    const { i, desvio } = batida(t), p = pontosBatida(desvio)
    // só conta um toque por batida: carregar ao calhas não serve de nada
    if (i === feita.current) return
    feita.current = i
    total.current += p
    vibrar(p === 2 ? 35 : p ? 15 : 5)
    alvo.current?.animate([{ transform: `scale(${p ? 1.18 : 0.92})` }, { transform: 'scale(1)' }], 180)
    setDiz({ t: p === 2 ? 'Em cheio!' : p ? 'Quase!' : desvio < 0 ? 'Cedo demais' : 'Tarde demais', n: total.current })
  }
  return (
    <div className="space-y-4">
      <button aria-label="Puxar" onPointerDown={puxar} onContextMenu={e => e.preventDefault()} className={`${BOTAO} ${LADOS[lado].fundo}`}>
        <span ref={aro} className="absolute size-36 rounded-full border-8 border-ameixa" /><span ref={alvo} className="grid size-36 place-items-center rounded-full bg-ameixa text-3xl text-claro">Puxa!</span>
      </button>
      <p role="status" className="text-center font-letreiro text-3xl text-amarelo">{diz.t}</p>
    </div>
  )
}
function CordaTelemovel({ pub, g, id, toques }: { pub: Pub; g: PubCorda; id: string; toques: (v: number) => void }) {
  const lado: 0 | 1 = g.lados[0].includes(id) ? 0 : 1
  const colegas = g.lados[lado].filter(x => x !== id).map(nomeDe(pub))
  if (g.phase === 'jogo') return <CordaPuxar pub={pub} lado={lado} toques={toques} />
  if (g.phase === 'fim') return <Cabeca t={g.vencedor === null ? 'Empate!' : g.vencedor === lado ? 'Ganharam!' : 'Banho de espuma!'}>{g.vencedor === null ? (pub.seco ? 'Todos fazem um desafio.' : 'Todos bebem 1 gole.') : g.vencedor === lado ? 'Podes gozar com os outros à vontade.' : pub.seco ? 'Fazes um desafio.' : 'Bebes 2 goles.'}{melhorRitmo(g.pontos) === id && <p className="mt-2 font-bold text-amarelo">Tiveste o melhor ritmo da sala.</p>}</Cabeca>
  return (
    <div className="space-y-4">
      <div className={`bloco space-y-1 p-5 ${LADOS[lado].fundo}`}><h2 className="font-letreiro text-3xl leading-tight">Puxas pelos {LADOS[lado].nome}</h2>{colegas.length > 0 && <p className="text-lg font-semibold">Com {juntar(colegas)}</p>}</div>
      <p className="text-lg">{g.phase === 'contagem' ? 'Dedo pronto…' : 'Quando começar, toca sempre que o círculo fechar. Conta o ritmo, não a velocidade.'}</p>
    </div>
  )
}

function PonteTelemovel({ pub, g, priv, act }: { pub: Pub; g: PubPonte; priv: Priv; act: Act }) {
  const id = priv.id, vivo = g.vivos.includes(id)
  const partiu = usePassou(pub, SALTO_S * 1000, PARTE_MS + 200, g.phase === 'salto')
  const cai = vivo && !g.aguentou && g.escolhas[id] === g.parte
  useEffect(() => { if (partiu && vivo) vibrar(cai ? [200, 60, 300] : 40) }, [partiu])
  const queda = g.caidos.find(x => x.id === id)
  if (g.phase === 'pronto') return <Cabeca t="Ponte de vidro">{REGRAS.ponte}</Cabeca>
  if (g.phase === 'fim') return <Cabeca t={vivo ? 'Sobreviveste!' : 'Já lá estás em baixo'}>{vivo ? (pub.seco ? 'Escolhe quem faz um desafio.' : 'Distribui 3 goles.') : pub.seco ? 'Fazes um desafio.' : `Bebes ${goles(golesPonte(queda?.n ?? 9))}.`}</Cabeca>
  if (g.phase === 'salto') return <Cabeca t={!partiu ? 'Olha para a TV!' : !vivo ? (g.aguentou ? 'Escaparam todos!' : 'Menos uns quantos!') : cai ? 'Caíste!' : 'Aguentaste!'}>{partiu && cai && (pub.seco ? 'Fazes um desafio. A seguir, dá azar aos outros.' : `Bebes ${goles(golesPonte(g.n))}. A seguir, dá azar aos outros.`)}</Cabeca>
  return (
    <div className="space-y-4">
      <Cabeca t={vivo ? 'Esquerda ou direita?' : 'Dá-lhes azar'}>{!vivo && 'Escolhe o vidro que queres ver partir. Quantos mais votos, maior o risco.'}</Cabeca>
      <div className="grid grid-cols-2 gap-3">{([0, 1] as const).map(l => (
        <button key={l} aria-label={`Escolher ${l ? 'direita' : 'esquerda'}`} aria-pressed={priv.vote === String(l)} onClick={() => { vibrar(30); act({ type: 'ponte.escolher', playerId: id, v: l }) }}
          className={`h-[clamp(12rem,38dvh,22rem)] rounded-3xl border-4 font-letreiro text-2xl text-ameixa ${vivo ? 'bg-ciano' : 'bg-rubi'} ${priv.vote === String(l) ? 'border-claro' : 'border-transparent'} ${priv.vote !== null && priv.vote !== String(l) ? 'opacity-50' : ''}`}>{l ? 'Direita' : 'Esquerda'}</button>))}</div>
      <Temporizador pub={pub} />
    </div>
  )
}

/** Entre a luz mudar e o dedo parar passa sempre um instante, que não conta. */
const TOLERANCIA = 380
function LuzCorrer({ g, id, act, toques }: { g: PubLuz; id: string; act: Act; toques: (v: number) => void }) {
  const { total, dizer } = useContador(toques, true)
  const desde = useRef(0)
  const botao = useRef<HTMLButtonElement>(null)
  const [apanhado, setApanhado] = useState(0)
  const verde = g.luz === 'verde'
  useEffect(() => { desde.current = performance.now(); if (!verde) { dizer(); vibrar(120) } else vibrar(30) }, [g.n])
  const preso = apanhado === g.n || g.apanhados[id] === g.n
  const toca = () => {
    if (preso) return
    if (verde) { total.current++; vibrar(8); botao.current?.animate([{ transform: 'scale(.97)' }, { transform: 'scale(1)' }], 90); return }
    if (performance.now() - desde.current < TOLERANCIA) return
    setApanhado(g.n); vibrar([200, 60, 300]); act({ type: 'luz.apanhado', playerId: id, n: g.n, v: total.current })
  }
  return (
    <div className="space-y-4">
      <button ref={botao} aria-label={verde ? 'Correr' : 'Não tocar'} onPointerDown={toca} onContextMenu={e => e.preventDefault()} className={`${BOTAO} ${preso ? 'bg-ameixa! text-rubi!' : verde ? 'bg-lima' : 'bg-[#ff2f4d]! text-claro!'}`}>{preso ? 'Tocaste! Voltas ao início' : verde ? 'Corre!' : 'Para!'}</button>
      <div className="h-5 overflow-hidden rounded-full bg-botao" role="img" aria-label="Quanto já andaste"><div className="h-full rounded-full bg-amarelo transition-[width] duration-500" style={{ width: `${Math.min(100, ((g.pos[id] ?? 0) / META_LUZ) * 100)}%` }} /></div>
    </div>
  )
}
function LuzTelemovel({ pub, g, id, act, toques }: { pub: Pub; g: PubLuz; id: string; act: Act; toques: (v: number) => void }) {
  const lugar = g.chegada.indexOf(id) + 1
  if (g.phase === 'jogo' && !lugar) return <LuzCorrer g={g} id={id} act={act} toques={toques} />
  if (g.phase === 'jogo') return <Cabeca t={`Chegaste em ${lugar}.º lugar!`}>Agora ri-te dos outros.</Cabeca>
  if (g.phase === 'fim') return <Cabeca t={lugar === 1 ? 'Ganhaste!' : g.bebem.includes(id) ? 'Ficaste para trás!' : 'Safaste-te!'}>{lugar === 1 ? (pub.seco ? 'Escolhe quem faz um desafio.' : 'Distribui 2 goles.') : g.bebem.includes(id) ? (pub.seco ? 'Fazes um desafio.' : 'Bebes 2 goles.') : ''}</Cabeca>
  return <Cabeca t="Luz verde, luz vermelha">{g.phase === 'contagem' ? 'Dedo pronto…' : REGRAS.luz}</Cabeca>
}

export function GrupoTelemovel({ pub, g, priv, act, toques }: { pub: Pub; g: PubGrupo; priv: Priv; act: Act; toques: (v: number) => void }) {
  if (!g.ids.includes(priv.id)) return <Cabeca t={jogos[g.kind].nome}>{g.phase === 'pronto' ? 'Entras quando a ronda começar.' : 'Entras na próxima ronda.'}</Cabeca>
  if (pub.timer && pub.timer.endsAt === null) return <Cabeca t="Em pausa">Já continua.</Cabeca>
  return g.kind === 'corda' ? <CordaTelemovel pub={pub} g={g} id={priv.id} toques={toques} /> : g.kind === 'ponte' ? <PonteTelemovel pub={pub} g={g} priv={priv} act={act} /> : <LuzTelemovel pub={pub} g={g} id={priv.id} act={act} toques={toques} />
}
