import { useEffect, useMemo, useRef, useState } from 'react'
import { CAI_MS, CAIR_S, caiChao, CEDO, LADRILHOS, LASER_S, quantosSaem, saltoLaser, SIMBOLOS } from '../engine/arena'
import type { Priv, Pub, PubArena, PubBomba, PubCadeiras } from '../engine/views'
import type { ChaoGame, LaserGame } from '../engine/types'
import { goles } from '../engine/decks'
import { jogos } from '../lib/jogos'
import { tocar } from '../lib/sound'
import { festa, vibrar } from '../lib/util'
import type { Arena3D } from '../mini3d/arena3d'
import { voltaLaser } from '../lib/laser'
import type { OpcoesPalco } from '../mini3d/palco'
import { Cena3D } from './Cena3D'
import { Temporizador, type Act } from './Comuns'
import { BOTAO, Cabeca, Caras, Contar, fimDe, genteDe, manda, Moldura, nomeDe, useContador, usePassou } from './GrupoJogo'
import { usar3D } from './Vista3D'
import { juntar } from './Votos'

export const REGRAS_ARENA = {
  bomba: 'Quem tem a bomba acerta na cor pedida e escolhe a quem a atira. Ninguém sabe quando rebenta. Quem a tiver na mão sai.',
  cadeiras: 'Enquanto há música, não toquem em nada. Quando ela parar, toca na cadeira. Os mais lentos saem, e quem tocar cedo demais também se arrisca.',
  laser: 'Toca para saltar quando o laser te chegar aos pés. Não há segundas oportunidades, e ele anda cada vez mais depressa.',
  chao: 'Decora os símbolos do chão. Quando se esconderem, corre para o símbolo pedido. Os outros ladrilhos caem.',
} as const
const virgula = (ms: number) => (ms / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// ---------------------------------------------------------------- TV
/** A cena, com o nome de quem lá está. Sem 3D fica a lista de quem ainda joga. */
function Cena({ pub, g, mais, criar }: { pub: Pub; g: PubArena; mais: object; criar: (o: OpcoesPalco, e: never) => Promise<Arena3D<never>> }) {
  const { sim, desistir } = usar3D()
  const [pronto, setPronto] = useState(false)
  const gente = useMemo(() => genteDe(pub, g.ids), [g.ids.join(), pub.players])
  const estado = useMemo(() => ({ fase: g.phase, gente, vivos: g.vivos, fim: fimDe(pub), ...mais }) as never, [g, gente, pub.timer])
  return <>
    {sim && <Cena3D perto={false} estado={estado} desistir={desistir} pronto={setPronto} className="fixed inset-0 -z-10" criar={o => criar(o, estado)} />}
    {!(sim && pronto) && <Caras pub={pub} ids={g.vivos} />}
  </>
}
/** Quem saiu bebe, e os primeiros a sair bebem a dobrar. */
const primeiros = (g: PubArena) => { const min = Math.min(...g.caidos.map(x => x.n)); return g.caidos.filter(x => x.n === min).map(x => x.id) }
function Fim({ pub, g }: { pub: Pub; g: PubArena }) {
  const nome = nomeDe(pub), p = primeiros(g), varios = g.vivos.length > 1
  if (!g.caidos.length) return <p className="regra tv-texto">Ninguém caiu. Estão todos de parabéns.</p>
  return <>
    <p className="regra tv-texto">{juntar(g.vivos.map(nome))} {manda(3, varios, pub.seco)}.</p>
    <p className="tv-texto max-w-[60ch] rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.4em]">{p.length > 4 ? `Saíram ${p.length} pessoas logo de início` : `${p.length > 1 ? 'Os primeiros a sair foram' : 'O primeiro a sair foi'} ${juntar(p.map(nome))}`}: {pub.seco ? 'desafio' : goles(2)}. {g.caidos.length > p.length && (pub.seco ? 'Os outros safaram-se.' : 'Os outros bebem 1 gole.')}</p>
  </>
}
const ganhou = (pub: Pub, g: PubArena) => `${g.vivos.length > 1 ? 'Ganham' : 'Ganha'} ${g.vivos.length > 5 ? `${g.vivos.length} pessoas` : juntar(g.vivos.map(nomeDe(pub)))}!`
const Restam = ({ g }: { g: PubArena }) => <p className="tv-texto rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.3em]">Ainda em jogo: <strong className="text-amarelo">{g.vivos.length}</strong></p>

function BombaTv({ pub, g }: { pub: Pub; g: PubBomba }) {
  const quem = juntar(g.bombas.map(b => nomeDe(pub)(b.com)))
  // o tiquetaque acelera sempre da mesma maneira: não diz quando rebenta
  const parada = pub.timer?.endsAt === null
  useEffect(() => {
    if (g.phase !== 'jogo' || parada) return
    const t0 = performance.now(); let id: ReturnType<typeof setTimeout>
    const f = () => { tocar('tique'); id = setTimeout(f, Math.max(150, 640 - (performance.now() - t0) * 0.038)) }
    f()
    return () => clearTimeout(id)
  }, [g.phase, g.n, parada])
  const passes = g.bombas.reduce((n, b) => n + b.v, 0)
  useEffect(() => { if (g.phase === 'jogo' && passes) tocar('atira') }, [passes])
  useEffect(() => { if (g.phase === 'bum') { tocar('bum'); tocar('espanto') } }, [g.phase, g.n])
  const titulo = g.phase === 'pronto' ? 'Bomba' : g.phase === 'contagem' ? 'Preparem os dedos!' : g.phase === 'jogo' ? `${quem}, ${g.bombas.length > 1 ? 'passem-na' : 'passa-a'}!` : g.phase === 'bum' ? `BUM! ${g.bombas.length > 1 ? 'Saem' : 'Sai'} ${quem}` : ganhou(pub, g)
  return (
    <Moldura titulo={titulo} sub={g.phase === 'pronto' ? REGRAS_ARENA.bomba : null}>
      <Cena pub={pub} g={g} mais={{ bombas: g.bombas }} criar={async (o, e) => new (await import('../mini3d/bomba')).Bomba3D(o, e) as never} />
      {g.phase === 'contagem' && <Contar pub={pub} />}
      {g.phase === 'jogo' && <Restam g={g} />}
      {g.phase === 'fim' && <Fim pub={pub} g={g} />}
    </Moldura>
  )
}

function CadeirasTv({ pub, g }: { pub: Pub; g: PubCadeiras }) {
  const nome = nomeDe(pub), sentados = Object.keys(g.tempos).length
  useEffect(() => { if (g.phase === 'sentar') tocar('trava'); if (g.phase === 'ronda') tocar('errado') }, [g.phase, g.n])
  useEffect(() => { if (g.phase === 'sentar' && sentados) tocar('ficha') }, [sentados])
  const rapido = Object.entries(g.tempos).filter(([, t]) => t < CEDO).sort((a, b) => a[1] - b[1])[0]
  const cedo = g.saem.filter(id => g.tempos[id] === CEDO)
  const titulo = g.phase === 'pronto' ? 'Dança das cadeiras' : g.phase === 'jogo' ? 'Dancem!' : g.phase === 'sentar' ? 'Sentem-se!' : g.phase === 'ronda' ? `${g.saem.length > 1 ? 'Ficam' : 'Fica'} de pé ${juntar(g.saem.map(nome))}!` : ganhou(pub, g)
  return (
    <Moldura titulo={titulo} sub={g.phase === 'pronto' ? REGRAS_ARENA.cadeiras : null}>
      <Cena pub={pub} g={g} mais={{ tempos: g.tempos, saem: g.saem, lugares: g.vivos.length - quantosSaem(g.vivos.length) }} criar={async (o, e) => new (await import('../mini3d/cadeiras')).Cadeiras3D(o, e) as never} />
      {g.phase === 'jogo' && <p className="tv-texto rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.3em]">{g.vivos.length} pessoas para {g.vivos.length - quantosSaem(g.vivos.length)} {g.vivos.length - quantosSaem(g.vivos.length) === 1 ? 'cadeira' : 'cadeiras'}</p>}
      {g.phase === 'ronda' && (rapido || cedo.length > 0) && <p className="tv-texto max-w-[60ch] rounded-2xl bg-ameixa/85 px-[0.9em] py-[0.4em]">{rapido && <>Mais rápido: <strong className="text-amarelo">{nome(rapido[0])}</strong>, em {virgula(rapido[1])} s. </>}{cedo.length > 0 && `${juntar(cedo.map(nome))} ${cedo.length > 1 ? 'tocaram' : 'tocou'} cedo demais.`}</p>}
      {g.phase === 'fim' && <Fim pub={pub} g={g} />}
    </Moldura>
  )
}

function LaserTv({ pub, g }: { pub: Pub; g: LaserGame }) {
  const fim = fimDe(pub)
  useEffect(() => {
    if (g.phase !== 'jogo' || fim === null) return
    const t = () => LASER_S * 1000 - (fim - Date.now())
    let i = g.passagens.findIndex(p => p > t())
    const id = setInterval(() => { if (i >= 0 && g.passagens[i] !== undefined && t() >= g.passagens[i] - 170) { i++; tocar('zum') } }, 12)
    return () => clearInterval(id)
  }, [g.phase, fim])
  const tocados = Object.values(g.tocou).reduce((n, x) => n + x + 1, 0)
  useEffect(() => { if (tocados) tocar('choque') }, [tocados])
  const nome = nomeDe(pub), titulo = g.phase === 'pronto' ? 'Salta o laser' : g.phase === 'contagem' ? 'Joelhos dobrados!' : g.phase === 'jogo' ? (g.vivos.length === 2 ? `${nome(g.vivos[0])} ou ${nome(g.vivos[1])}?` : g.n > 26 ? 'Está impossível!' : g.n > 10 ? 'Mais depressa!' : 'Saltem!') : ganhou(pub, g)
  return (
    <Moldura titulo={titulo} sub={g.phase === 'pronto' ? REGRAS_ARENA.laser : null}>
      <Cena pub={pub} g={g} mais={{ passagens: g.passagens, tocou: g.tocou }} criar={async (o, e) => new (await import('../mini3d/laser')).Laser3D(o, e) as never} />
      {g.phase === 'contagem' && <Contar pub={pub} />}
      {g.phase === 'jogo' && <Restam g={g} />}
      {g.phase === 'fim' && <Fim pub={pub} g={g} />}
    </Moldura>
  )
}

function ChaoTv({ pub, g }: { pub: Pub; g: ChaoGame }) {
  const nome = nomeDe(pub), caiu = usePassou(pub, CAIR_S * 1000, CAI_MS, g.phase === 'cair'), quem = caiu ? caiChao(g) : []
  useEffect(() => { if (caiu) { tocar(g.aguentou ? 'certo' : 'queda'); if (quem.length) tocar('espanto') } }, [caiu])
  useEffect(() => { if (g.phase === 'escolher') tocar('verde'); if (g.phase === 'cair') tocar('carta') }, [g.phase, g.n])
  const [simbolo, nomeS] = g.alvo === null ? ['', ''] : SIMBOLOS[g.alvo]
  const titulo = g.phase === 'pronto' ? 'Chão falso' : g.phase === 'decorar' ? 'Decorem o chão!' : g.phase === 'escolher' ? `Corram para ${nomeS}!` : g.phase === 'cair' ? (!caiu ? 'Era aqui?' : g.aguentou ? 'Ninguém acertou, mas o chão aguentou!' : !quem.length ? 'Acertaram todos!' : `${quem.length > 1 ? 'Caem' : 'Cai'} ${quem.length > 5 ? `${quem.length} pessoas` : juntar(quem.map(nome))}!`) : ganhou(pub, g)
  return (
    <Moldura titulo={titulo} sub={g.phase === 'pronto' ? REGRAS_ARENA.chao : null}>
      <Cena pub={pub} g={g} mais={{ mapa: g.mapa, alvo: g.alvo, escolhas: g.escolhas, aguentou: g.aguentou }} criar={async (o, e) => new (await import('../mini3d/chao')).Chao3D(o, e) as never} />
      {(g.phase === 'escolher' || g.phase === 'cair') && <p key={g.n} aria-hidden className="duelo-entra fixed right-[4vw] top-[16vh] grid size-[24vh] place-items-center rounded-[3vh] border-[0.9vh] border-ameixa bg-claro text-[15vh] leading-none">{simbolo}</p>}
      {(g.phase === 'decorar' || g.phase === 'escolher') && <Temporizador pub={pub} className="tv-texto w-full max-w-[34vw]" />}
      {g.phase === 'fim' && <Fim pub={pub} g={g} />}
    </Moldura>
  )
}

export function ArenaTv({ pub, g }: { pub: Pub; g: PubArena }) {
  const antes = useRef(g.phase)
  useEffect(() => {
    const h = antes.current; antes.current = g.phase
    if (h === g.phase) return
    if (g.phase === 'fim') { tocar('vitoria'); tocar('aplauso'); festa() } else if (g.phase === 'contagem' || (g.phase === 'jogo' && h === 'contagem')) tocar(g.phase === 'jogo' ? 'verde' : 'carta')
  }, [g.phase])
  return g.kind === 'bomba' ? <BombaTv pub={pub} g={g} /> : g.kind === 'cadeiras' ? <CadeirasTv pub={pub} g={g} /> : g.kind === 'laser' ? <LaserTv pub={pub} g={g} /> : <ChaoTv pub={pub} g={g} />
}

// ---------------------------------------------------------------- telemóvel
const TINTAS = [['amarelo', '#ffe600'], ['azul', '#3f8cff'], ['vermelho', '#ff3b4f'], ['verde', '#35d04a']] as const
const baralhar = <T,>(xs: readonly T[]) => xs.map(x => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1])
/** A cor pedida, escrita noutra cor para enganar, e os botões sempre noutra ordem. */
const nova = () => { const pede = Math.floor(Math.random() * 4); return { pede, tinta: (pede + 1 + Math.floor(Math.random() * 3)) % 4, ordem: baralhar([0, 1, 2, 3]), k: Math.random() } }

function ComBomba({ pub, g, id, v, act }: { pub: Pub; g: PubBomba; id: string; v: number; act: Act }) {
  const [q, setQ] = useState(nova)
  const [certo, setCerto] = useState(false)
  const [errou, setErrou] = useState(false)
  const feito = useRef(false)
  const de = g.bombas.find(b => b.com === id)?.de
  const fugir = g.vivos.filter(x => x !== id && !g.bombas.some(b => b.com === x))
  // não se devolve a quem a atirou, a não ser que não haja mais ninguém
  const [tres, setTres] = useState<string[]>([])
  useEffect(() => { vibrar([120, 50, 120]) }, [])
  useEffect(() => { const semDe = fugir.filter(x => x !== de), pode = semDe.length ? semDe : fugir; setTres(t => { const fica = t.filter(x => pode.includes(x)); return [...fica, ...baralhar(pode.filter(x => !fica.includes(x)))].slice(0, 3) }) }, [fugir.join()])
  const cor = (c: number) => {
    if (errou) return
    if (c === q.pede) { vibrar(20); return setCerto(true) }
    vibrar(200); setErrou(true); setTimeout(() => { setErrou(false); setQ(nova()) }, 800)
  }
  const atirar = (para: string) => { if (feito.current) return; feito.current = true; vibrar(40); act({ type: 'bomba.passar', playerId: id, para, v }); setTimeout(() => { feito.current = false }, 900) }
  if (certo) return (
    <div className="space-y-3">
      <Cabeca t="Atira-a a alguém!" />
      {genteDe(pub, tres).map(p => <button key={p.id} aria-label={`Atirar a ${p.nome}`} onPointerDown={() => atirar(p.id)} className="flex min-h-[clamp(4.5rem,14dvh,7rem)] w-full touch-none items-center gap-4 rounded-3xl bg-amarelo px-5 text-left font-letreiro text-3xl text-ameixa"><span className="text-5xl">{p.avatar}</span>{p.nome}</button>)}
    </div>
  )
  return (
    <div className="space-y-3">
      <div className={`grid min-h-28 place-items-center rounded-3xl bg-ameixa p-3 text-center ${errou ? 'abana' : ''}`}><p className="text-lg font-semibold">{errou ? 'Errado! Outra vez.' : 'Tens a bomba! Toca na cor:'}</p>{!errou && <p key={q.k} role="status" className="font-letreiro text-5xl leading-tight" style={{ color: TINTAS[q.tinta][1] }}>{TINTAS[q.pede][0]}</p>}</div>
      <div className="grid grid-cols-2 gap-3">{q.ordem.map(c => <button key={c} aria-label={`Cor ${TINTAS[c][0]}`} data-certa={c === q.pede || undefined} onPointerDown={() => cor(c)} className="h-[clamp(6.5rem,20dvh,11rem)] touch-none rounded-3xl border-4 border-ameixa" style={{ background: TINTAS[c][1], opacity: errou ? 0.35 : 1 }} />)}</div>
    </div>
  )
}
function BombaTelemovel({ pub, g, id, act }: { pub: Pub; g: PubBomba; id: string; act: Act }) {
  const minha = g.bombas.find(b => b.com === id), nome = nomeDe(pub)
  useEffect(() => { if (g.phase === 'bum' && minha) vibrar([300, 80, 500]) }, [g.phase])
  if (g.phase === 'bum') return <Cabeca t={minha ? 'BUM! Rebentou-te na mão' : 'Desta escapaste!'}>{minha ? <Paga pub={pub} g={g} id={id} /> : `${g.bombas.length > 1 ? 'Saem' : 'Sai'} ${juntar(g.bombas.map(b => nome(b.com)))}.`}</Cabeca>
  if (g.phase === 'contagem') return <Cabeca t="Bomba">Dedos prontos…</Cabeca>
  if (minha) return <ComBomba key={minha.v} pub={pub} g={g} id={id} v={minha.v} act={act} />
  return <div className="space-y-4"><Cabeca t="Não é contigo. Ainda." /><div className="rounded-3xl bg-ameixa p-5 text-xl">{g.bombas.length > 1 ? 'As bombas estão com' : 'A bomba está com'} <strong className="text-amarelo">{juntar(g.bombas.map(b => nome(b.com)))}</strong>.</div></div>
}

function Sentar({ act, id }: { act: Act; id: string }) {
  const [onde] = useState(() => Math.floor(Math.random() * 6))
  const t0 = useRef(0)
  useEffect(() => { t0.current = performance.now(); vibrar(60) }, [])
  return (
    <div className="space-y-4"><Cabeca t="Senta-te!" />
      <div className="grid grid-cols-2 gap-3">{[0, 1, 2, 3, 4, 5].map(i => i === onde
        ? <button key={i} aria-label="Sentar" onPointerDown={() => { vibrar(30); act({ type: 'cadeira.sentar', playerId: id, ms: Math.round(performance.now() - t0.current) }) }} className="h-[clamp(5.5rem,16dvh,9rem)] touch-none rounded-3xl bg-amarelo text-6xl">🪑</button>
        : <span key={i} className="h-[clamp(5.5rem,16dvh,9rem)] rounded-3xl bg-ameixa/60" />)}</div>
    </div>
  )
}
function CadeirasTelemovel({ pub, g, id, act }: { pub: Pub; g: PubCadeiras; id: string; act: Act }) {
  const t = g.tempos[id], sai = g.saem.includes(id)
  useEffect(() => { if (g.phase === 'ronda') vibrar(sai ? [200, 60, 300] : 40) }, [g.phase])
  if (g.phase === 'ronda') return <Cabeca t={sai ? 'Ficaste de pé!' : 'Tens lugar!'}>{sai ? <>{t === CEDO ? 'Tocaste antes de a música parar. ' : t === undefined ? 'Não tocaste na cadeira. ' : ''}<Paga pub={pub} g={g} id={id} /></> : t !== undefined && t < CEDO ? `Sentaste-te em ${virgula(t)} s.` : 'Desta vez safaste-te.'}</Cabeca>
  if (t !== undefined) return <Cabeca t={t === CEDO ? 'Cedo demais!' : 'Sentado!'}>{t === CEDO ? 'A música ainda estava a tocar. Ficas atrás de quem se sentou.' : `Em ${virgula(t)} s.`}</Cabeca>
  if (g.phase === 'sentar') return <Sentar act={act} id={id} />
  return <button aria-label="Música a tocar" onPointerDown={() => { vibrar(200); act({ type: 'cadeira.sentar', playerId: id, ms: -1 }) }} className={`${BOTAO} bg-ciano`}><span className="danca-notas text-7xl">🎶</span><span>Dança!<span className="mt-2 block font-sans text-lg font-semibold px-5 text-balance text-center">Não toques enquanto houver música</span></span></button>
}

/** O fim desta fase, sem saltar uns milésimos de cada vez que a TV manda notícias. */
function useFim(pub: Pub) { const f = fimDe(pub), r = useRef(f); if (f === null || r.current === null || Math.abs(f - r.current) > 400) r.current = f; return r.current }
function LaserSaltar({ pub, g, id, act, toques }: { pub: Pub; g: LaserGame; id: string; act: Act; toques: (v: number) => void }) {
  const { total } = useContador(toques, true)
  const fim = useFim(pub), avatar = pub.players.find(p => p.id === id)?.avatar
  const ponto = useRef<HTMLSpanElement>(null), eu = useRef<HTMLSpanElement>(null), risco = useRef<HTMLSpanElement>(null), caixa = useRef<HTMLButtonElement>(null)
  const salto = useRef(-9999), i = useRef(-1)
  const [diz, setDiz] = useState('Toca para saltar')
  const agora = () => (fim === null ? -1 : LASER_S * 1000 - (fim - Date.now()))
  useEffect(() => {
    if (fim === null) return
    if (i.current < 0) i.current = g.passagens.findIndex(p => p > agora())
    let q = 0
    const f = () => {
      q = requestAnimationFrame(f)
      const t = agora(), no = saltoLaser(g.passagens, i.current), a = voltaLaser(g.passagens, t) * Math.PI * 2, h = Math.max(0, 1 - ((t - salto.current - no.ate / 2) / (no.ate / 2)) ** 2), alto = caixa.current?.clientHeight ?? 400, r = alto * 0.36
      if (ponto.current) ponto.current.style.transform = `translate(${Math.sin(a) * r}px, ${Math.cos(a) * r}px) scale(${1 + 0.35 * Math.max(0, Math.cos(a))})`
      if (risco.current) risco.current.style.opacity = String(Math.max(0, Math.cos(a)) ** 6)
      if (eu.current) eu.current.style.transform = `translateY(${-h * alto * 0.22}px)`
      const p = g.passagens[i.current]
      if (p !== undefined && t > p + 95) {
        const ar = p - salto.current, ok = ar >= no.de && ar <= no.ate
        total.current = i.current + 1
        if (!ok) { vibrar([160, 40, 200]); act({ type: 'laser.toque', playerId: id, i: i.current }); caixa.current?.animate([{ background: '#ff2f4d' }, { background: '#ff2f4d', offset: 0.4 }, {}], 450) }
        setDiz(ok ? 'Boa!' : ar < no.de || ar > 2000 ? 'Apanhou-te!' : 'Saltaste cedo demais')
        i.current++
      }
    }
    f()
    return () => cancelAnimationFrame(q)
  }, [fim])
  const saltar = () => { const t = agora(); if (t < 0 || t - salto.current < saltoLaser(g.passagens, i.current).volta) return; salto.current = t; vibrar(12) }
  return (
    <div className="space-y-3">
      <button ref={caixa} aria-label="Saltar" onPointerDown={saltar} onContextMenu={e => e.preventDefault()} className={`${BOTAO} bg-ameixa!`}>
        <span className="absolute inset-x-0 bottom-[12%] h-1 bg-claro/25" /><span ref={risco} className="absolute inset-x-0 bottom-[12%] h-2 bg-[#ff2f6a] shadow-[0_0_28px_6px_#ff2f6a]" />
        <span ref={eu} className="absolute bottom-[13%] text-[clamp(4.5rem,17dvh,8rem)] leading-none">{avatar}</span>
        <span ref={ponto} className="absolute size-7 rounded-full bg-[#ffdbe6] shadow-[0_0_24px_9px_#ff2f6a]" />
      </button>
      <p role="status" className="font-letreiro text-2xl text-amarelo">{diz}</p>
    </div>
  )
}

function ChaoTelemovel({ pub, g, id, act }: { pub: Pub; g: ChaoGame; id: string; act: Act }) {
  const caiu = usePassou(pub, CAIR_S * 1000, CAI_MS + 200, g.phase === 'cair'), cai = caiChao(g).includes(id)
  const [meu, setMeu] = useState<number | null>(null)
  const ultimo = useRef(0)
  useEffect(() => { setMeu(null); if (g.phase === 'escolher') vibrar(60) }, [g.phase, g.n])
  useEffect(() => { if (caiu) vibrar(cai ? [200, 60, 300] : 40) }, [caiu])
  if (g.phase === 'decorar') return <Cabeca t="Olha para a TV!">Decora onde está cada símbolo. Já se vão esconder.</Cabeca>
  if (g.phase === 'cair') return <Cabeca t={!caiu ? 'Será que era aqui?' : cai ? 'Caíste!' : 'Estás a salvo!'}>{!caiu ? 'Olha para a TV.' : cai ? <Paga pub={pub} g={g} id={id} /> : g.aguentou ? 'Ninguém acertou, mas o chão aguentou.' : 'Prepara-te para a próxima.'}</Cabeca>
  const [s, n] = SIMBOLOS[g.alvo ?? 0], onde = meu ?? g.escolhas[id] ?? null
  // mudar de ideias é permitido, mas sem afogar a TV em mensagens
  const ir = (v: number) => { if (v === onde || performance.now() - ultimo.current < 250) return; ultimo.current = performance.now(); setMeu(v); vibrar(20); act({ type: 'chao.escolher', playerId: id, v }) }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4"><span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-claro text-4xl">{s}</span><h2 role="status" className="font-letreiro text-2xl leading-tight text-amarelo">Onde está {n}?</h2></div>
      <div className="grid grid-cols-4 gap-2">{Array.from({ length: LADRILHOS }, (_, i) => <button key={i} aria-label={`Ladrilho ${i + 1}`} aria-pressed={onde === i} onPointerDown={() => ir(i)} className={`h-[clamp(3.7rem,11dvh,5.8rem)] touch-none rounded-2xl border-4 text-3xl ${onde === i ? 'border-claro bg-amarelo' : 'border-transparent bg-[#7a35e0]'}`}>{onde === i ? pub.players.find(p => p.id === id)?.avatar : ''}</button>)}</div>
      <Temporizador pub={pub} />
    </div>
  )
}

/** Quanto bebe quem acabou de sair. */
function Paga({ pub, g, id }: { pub: Pub; g: PubArena; id: string }) {
  const primeiro = !g.caidos.length || primeiros(g).includes(id)
  return <>{pub.seco ? (primeiro ? 'Fazes um desafio.' : 'Agora assistes.') : primeiro ? 'Foste dos primeiros a sair: bebes 2 goles.' : 'Bebes 1 gole.'}</>
}
export function ArenaTelemovel({ pub, g, priv, act, toques }: { pub: Pub; g: PubArena; priv: Priv; act: Act; toques: (v: number) => void }) {
  const id = priv.id, vivo = g.vivos.includes(id)
  if (g.phase === 'pronto') return <Cabeca t={jogos[g.kind].nome}>{REGRAS_ARENA[g.kind]}</Cabeca>
  if (g.phase === 'fim') return <Cabeca t={vivo ? 'Ganhaste!' : 'Acabou!'}>{vivo ? (pub.seco ? 'Escolhe quem faz um desafio.' : 'Distribui 3 goles.') : <Paga pub={pub} g={g} id={id} />}</Cabeca>
  if (!vivo) return <Cabeca t="Estás de fora"><Paga pub={pub} g={g} id={id} /> {`Saíram ${g.caidos.length} de ${g.ids.length}. Agora chateia os outros: usa as reações.`}</Cabeca>
  if (g.kind === 'bomba') return <BombaTelemovel pub={pub} g={g} id={id} act={act} />
  if (g.kind === 'cadeiras') return <CadeirasTelemovel key={g.n} pub={pub} g={g} id={id} act={act} />
  if (g.kind === 'chao') return <ChaoTelemovel pub={pub} g={g} id={id} act={act} />
  return g.phase === 'contagem' ? <Cabeca t="Salta o laser">Dedo pronto…</Cabeca> : <LaserSaltar pub={pub} g={g} id={id} act={act} toques={toques} />
}
