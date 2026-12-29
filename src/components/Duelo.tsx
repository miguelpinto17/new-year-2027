import { useEffect, useRef, useState } from 'react'
import { ALVO_MS, textoPenalti, TOQUES_MS } from '../engine/duelo'
import type { Duelo, TipoDuelo } from '../engine/types'
import type { Pub } from '../engine/views'
import { useTick, vibrar } from '../lib/util'
import { Temporizador, type Act } from './Comuns'
import { Parado } from './Parado'

const jogos: Record<TipoDuelo, { nome: string; regra: string; tv: string }> = {
  toques: { nome: 'Dedo furioso', regra: 'Quem tocar mais vezes no ecrã em 10 segundos ganha.', tv: 'Toquem! Toquem! Toquem!' },
  reflexos: { nome: 'Reflexos', regra: 'O ecrã vai ficar verde. O primeiro a tocar ganha. Quem tocar antes perde.', tv: 'Esperem pelo verde...' },
  relogio: { nome: 'Relógio na cabeça', regra: `Parem o relógio aos ${ALVO_MS / 1000} segundos certos, sem o verem.`, tv: 'Silêncio, estão a contar...' },
}
const segundos = (ms: number) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`
function resultado(tipo: TipoDuelo, v: number | undefined) {
  if (v === undefined) return 'Sem resposta'
  if (v < 0) return 'Tocou cedo demais'
  return tipo === 'toques' ? `${v} ${v === 1 ? 'toque' : 'toques'}` : tipo === 'reflexos' ? `${v} ms` : segundos(v)
}

export function DueloTv({ pub, d }: { pub: Pub; d: Duelo }) {
  const [vivos, setVivos] = useState<Record<string, number>>({})
  useEffect(() => {
    setVivos({})
    const f = (e: Event) => { const { id, v } = (e as CustomEvent<{ id: string; v: number }>).detail; setVivos(x => ({ ...x, [id]: v })) }
    addEventListener('nye-toques', f)
    return () => removeEventListener('nye-toques', f)
  }, [d.id])
  const j = jogos[d.tipo]
  const ps = d.quem.map(id => pub.players.find(p => p.id === id))
  const nome = (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
  const perde = d.vencedor && d.quem.find(id => id !== d.vencedor)
  const max = Math.max(60, ...Object.values(vivos))
  return (
    <div className="space-y-[2.6vh]">
      {d.fase === 'anuncio' && <h2 className="duelo-entra titulo text-[clamp(2.8rem,min(9vw,17vh),10rem)] leading-none text-amarelo">Pausa! Duelo!</h2>}
      {d.fase === 'contagem' && <h2 className="frase-m">Preparem os dedos</h2>}
      {d.fase === 'jogo' && <h2 className="frase-m">{j.tv}</h2>}
      {d.fase === 'fim' && <h2 className="duelo-entra titulo text-[clamp(2rem,min(5.4vw,10vh),6.4rem)] leading-none text-amarelo">{perde ? `Penálti para ${nome(perde)}!` : 'Empate! Penálti para os dois!'}</h2>}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-[1.6vw]">
        {ps.map((p, i) => {
          const id = d.quem[i]
          const apagado = d.fase === 'fim' && d.vencedor && d.vencedor !== id
          return [
            i === 1 && <span key="x" className="titulo text-[clamp(1.6rem,4vw,5rem)]">contra</span>,
            <div key={id} className={`bloco min-w-0 px-[1.4vw] py-[2.2vh] text-center ${i ? 'bg-ciano' : 'bg-laranja'} ${apagado ? 'opacity-60' : ''}`}>
              <p className="text-[clamp(2.4rem,10vh,6.5rem)] leading-none">{p?.avatar}</p>
              <p className="mt-[1vh] truncate font-letreiro text-[clamp(1.3rem,min(2.8vw,5.4vh),3.6rem)] leading-tight">{p?.name}</p>
              <p className="tv-texto font-bold">{
                d.fase === 'anuncio' ? (d.prontos.includes(id) ? 'Está a postos' : 'Pega no telemóvel!')
                  : d.fase === 'fim' ? resultado(d.tipo, d.valores[id])
                    : d.fase === 'jogo' && d.tipo === 'toques' ? `${d.valores[id] ?? vivos[id] ?? 0}`
                      : d.valores[id] !== undefined ? 'Já está' : '...'}</p>
              {d.fase === 'jogo' && d.tipo === 'toques' && <span className="mt-[1vh] block h-[2.4vh] overflow-hidden rounded-full bg-ameixa/25"><span className="block h-full rounded-full bg-ameixa" style={{ width: `${(100 * (d.valores[id] ?? vivos[id] ?? 0)) / max}%`, transition: 'width .3s' }} /></span>}
            </div>,
          ]
        })}
      </div>
      {d.fase === 'anuncio' && <p className="tv-texto"><strong className="text-amarelo">{j.nome}.</strong> {j.regra} Começa quando os dois carregarem em Estou a postos.</p>}
      {d.fase === 'contagem' && <Temporizador pub={pub} className="tv-texto w-full max-w-xl" />}
      {d.fase === 'fim' && <p className="regra text-[clamp(1.2rem,min(2.4vw,4.6vh),3rem)]">{textoPenalti(d, pub.seco)}.</p>}
    </div>
  )
}

const GRANDE = 'grid min-h-[55dvh] w-full touch-none select-none place-items-center rounded-3xl p-4 text-center font-letreiro text-4xl leading-tight text-ameixa'
/** Toque imediato, sem esperar que o dedo levante; o teclado também serve. */
const aoTocar = (f: () => void) => ({ onPointerDown: f, onClick: (e: React.MouseEvent) => { if (e.detail === 0) f() } })

function Toques({ fim, toques }: { fim: (v: number) => void; toques: (v: number) => void }) {
  const [n, setN] = useState(0)
  const conta = useRef(0)
  const [t0] = useState(() => Date.now())
  const acabou = useRef(false)
  useTick(100)
  useEffect(() => {
    let dito = 0
    const i = setInterval(() => { if (conta.current !== dito) toques((dito = conta.current)) }, 700)
    const t = setTimeout(() => { acabou.current = true; clearInterval(i); vibrar(200); fim(conta.current) }, TOQUES_MS)
    return () => { clearInterval(i); clearTimeout(t) }
  }, [])
  return (
    <div className="space-y-3">
      <p className="text-center text-2xl font-bold tabular-nums">{Math.max(0, Math.ceil((t0 + TOQUES_MS - Date.now()) / 1000))} s</p>
      <button aria-label="Tocar" className={`${GRANDE} bg-amarelo active:bg-lima`} {...aoTocar(() => { if (!acabou.current) { setN(++conta.current); vibrar(8) } })}>
        <span><span className="block text-8xl leading-none">{n}</span>Toca sem parar!</span>
      </button>
    </div>
  )
}

function Reflexos({ espera, fim }: { espera: number; fim: (v: number) => void }) {
  const [verde, setVerde] = useState(false)
  const desde = useRef(0)
  useEffect(() => { const t = setTimeout(() => { setVerde(true); vibrar(40) }, espera); return () => clearTimeout(t) }, [espera])
  // conta a partir do momento em que o verde aparece mesmo no ecrã
  useEffect(() => { if (verde) { desde.current = performance.now(); requestAnimationFrame(() => { desde.current = performance.now() }) } }, [verde])
  return <button aria-label={verde ? 'Tocar agora' : 'Esperar'} className={`${GRANDE} ${verde ? 'bg-lima' : 'bg-rubi'}`}
    {...aoTocar(() => fim(verde ? performance.now() - desde.current : -1))}>{verde ? 'Toca!' : 'Espera pelo verde...'}</button>
}

function Relogio({ fim }: { fim: (v: number) => void }) {
  const [t0] = useState(() => performance.now())
  useTick(50)
  const t = performance.now() - t0
  return <button aria-label="Parar o relógio" className={`${GRANDE} bg-ciano`} {...aoTocar(() => fim(performance.now() - t0))}>
    <span><span className="block text-7xl leading-none tabular-nums">{t < 2500 ? (t / 1000).toFixed(1).replace('.', ',') : '?'}</span>Para aos {ALVO_MS / 1000} segundos</span></button>
}

export function DueloTelemovel({ pub, d, id, act, toques }: { pub: Pub; d: Duelo; id: string; act: Act; toques: (v: number) => void }) {
  const eu = d.quem.includes(id)
  const [feito, setFeito] = useState(false)
  const nomes = d.quem.map(x => pub.players.find(p => p.id === x)?.name ?? '')
  const outro = nomes[d.quem[0] === id ? 1 : 0]
  useEffect(() => { if (eu && d.fase === 'anuncio') vibrar([120, 60, 120, 60, 300]) }, [])
  if (!eu) return (
    <div className="space-y-5">
      <h2 className="font-letreiro text-3xl leading-tight text-amarelo">{d.fase === 'fim' ? (d.vencedor ? `Ganhou ${nomes[d.quem.indexOf(d.vencedor)]}` : 'Empate') : `Duelo! ${nomes.join(' contra ')}`}</h2>
      {d.fase !== 'fim' && <p className="text-lg">Desta vez safaste-te. Faz barulho.</p>}
      <Parado pub={pub} id={id} />
    </div>
  )
  if (d.fase === 'anuncio') {
    const pronto = d.prontos.includes(id)
    return (
      <div className="space-y-4">
        <h2 className="font-letreiro text-4xl leading-tight text-amarelo">Duelo contra {outro}!</h2>
        <p className="text-lg"><strong>{jogos[d.tipo].nome}.</strong> {jogos[d.tipo].regra}</p>
        <button className="btn btn-amarelo min-h-28 w-full text-2xl" disabled={pronto} onClick={() => { vibrar(40); act({ type: 'duelo.pronto', playerId: id }) }}>{pronto ? `À espera de ${outro}` : 'Estou a postos'}</button>
        <p className="text-suave">Quem perder leva penálti.</p>
      </div>
    )
  }
  if (d.fase === 'contagem') return <div className="space-y-4"><h2 className="font-letreiro text-4xl text-amarelo">{jogos[d.tipo].nome}</h2><p className="text-lg">{jogos[d.tipo].regra}</p><Temporizador pub={pub} className="text-3xl" /></div>
  if (d.fase === 'fim') return (
    <div role="status" className={`space-y-2 rounded-3xl p-6 text-ameixa ${d.vencedor === id ? 'bg-lima' : 'bg-rubi'}`}>
      <h2 className="font-letreiro text-4xl leading-tight">{d.vencedor === id ? 'Ganhaste!' : d.vencedor ? 'Penálti!' : 'Empate! Penálti para os dois!'}</h2>
      <p className="text-lg font-semibold">Tu: {resultado(d.tipo, d.valores[id])}. {outro}: {resultado(d.tipo, d.valores[d.quem.find(x => x !== id)!])}.</p>
      {d.vencedor !== id && <p className="text-xl font-bold">{textoPenalti(d, pub.seco)}.</p>}
    </div>
  )
  const fim = (v: number) => { if (feito) return; setFeito(true); act({ type: 'duelo.valor', playerId: id, v }) }
  if (feito || d.valores[id] !== undefined) return <p role="status" className="grid min-h-[55dvh] place-items-center rounded-3xl bg-botao p-6 text-center font-letreiro text-3xl">Já está. Olha para a TV!</p>
  if (d.tipo === 'toques') return <Toques fim={fim} toques={toques} />
  return d.tipo === 'reflexos' ? <Reflexos espera={d.espera} fim={fim} /> : <Relogio fim={fim} />
}
