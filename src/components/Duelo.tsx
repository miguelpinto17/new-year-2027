import { useEffect, useRef, useState } from 'react'
import { ALVO_MS, textoPenalti, TOQUES_MS } from '../engine/duelo'
import type { TipoDuelo } from '../engine/types'
import { goles } from '../engine/decks'
import type { Priv, Pub, PubDuelo } from '../engine/views'
import { useTick, vibrar } from '../lib/util'
import { Temporizador, type Act } from './Comuns'
import { juntar } from './Votos'

const jogos: Record<TipoDuelo, { nome: string; regra: string; tv: string }> = {
  toques: { nome: 'Dedo furioso', regra: 'Quem tocar mais vezes no ecrã em 10 segundos ganha.', tv: 'Toquem! Toquem! Toquem!' },
  reflexos: { nome: 'Reflexos', regra: 'O ecrã vai ficar verde. O primeiro a tocar ganha. Quem tocar antes perde.', tv: 'Esperem pelo verde...' },
  relogio: { nome: 'Relógio na cabeça', regra: `Parem o relógio exatamente aos ${ALVO_MS / 1000} segundos, sem o verem.`, tv: 'Silêncio, estão a contar...' },
}
const segundos = (ms: number) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`
function resultado(tipo: TipoDuelo, v: number | undefined) {
  if (v === undefined) return 'Sem resposta'
  if (v < 0) return 'Tocou demasiado cedo'
  return tipo === 'toques' ? `${v} ${v === 1 ? 'toque' : 'toques'}` : tipo === 'reflexos' ? `${v} ms` : segundos(v)
}

/** Quem ganhou e perdeu a aposta. Num empate ninguém paga. */
function apostas(pub: Pub, d: PubDuelo) {
  const de = (id: string) => pub.players.filter(p => d.apostas[p.id] === id).map(p => p.name)
  if (!d.vencedor || !Object.keys(d.apostas).length) return null
  const certos = de(d.vencedor)
  const errados = de(d.quem.find(x => x !== d.vencedor)!)
  return [certos.length > 0 && `${certos.length > 1 ? 'Acertaram' : 'Acertou'} ${juntar(certos)}.`, errados.length > 0 && `${juntar(errados)} ${errados.length > 1 ? 'falharam e' : 'falhou e'} ${pub.seco ? (errados.length > 1 ? 'fazem 5 agachamentos' : 'faz 5 agachamentos') : `${errados.length > 1 ? 'bebem' : 'bebe'} ${goles(1)}`}.`].filter(Boolean).join(' ')
}

export function DueloTv({ pub, d }: { pub: Pub; d: PubDuelo }) {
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
      {d.fase === 'apostas' && <h2 className="duelo-entra titulo text-[clamp(2.2rem,min(6.4vw,12vh),7.4rem)] leading-none text-amarelo">Duelo! Quem ganha?</h2>}
      {d.fase === 'anuncio' && <h2 className="duelo-entra titulo text-[clamp(2.2rem,min(6.4vw,12vh),7.4rem)] leading-none text-amarelo">{d.apostaram.length ? 'Apostas fechadas!' : 'Pausa! Duelo!'}</h2>}
      {d.fase === 'contagem' && <h2 className="frase-m">Preparem os dedos</h2>}
      {d.fase === 'jogo' && <h2 className="frase-m">{j.tv}</h2>}
      {d.fase === 'fim' && <h2 className="duelo-entra titulo text-[clamp(2rem,min(5.4vw,10vh),6.4rem)] leading-none text-amarelo">{perde ? (pub.rodas ? `Ganhou ${nome(d.vencedor!)}!` : `Penálti para ${nome(perde)}!`) : 'Empate! Penálti para os dois!'}</h2>}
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
                d.fase === 'anuncio' || d.fase === 'apostas' ? (d.prontos.includes(id) ? 'Está a postos' : 'Pega no telemóvel!')
                  : d.fase === 'fim' ? resultado(d.tipo, d.valores[id])
                    : d.fase === 'jogo' && d.tipo === 'toques' ? `${d.valores[id] ?? vivos[id] ?? 0}`
                      : d.valores[id] !== undefined ? 'Já está' : '...'}</p>
              {d.fase !== 'apostas' && d.fase !== 'jogo' && d.apostaram.length > 0 && (() => {
                const de = pub.players.filter(x => d.apostas[x.id] === id)
                return <div className="mt-[1vh] rounded-2xl bg-ameixa px-[0.8vw] py-[1vh] text-claro">
                  <p className="tv-texto font-bold text-amarelo">{de.length === 1 ? '1 voto' : `${de.length} votos`}</p>
                  {de.length > 0 && (d.fase !== 'fim' || !d.vencedor) && <p className="tv-mini leading-snug">{juntar(de.map(x => x.name))}</p>}
                </div>
              })()}
              {d.fase === 'jogo' && d.tipo === 'toques' && <span className="mt-[1vh] block h-[2.4vh] overflow-hidden rounded-full bg-ameixa/25"><span className="block h-full rounded-full bg-ameixa" style={{ width: `${(100 * (d.valores[id] ?? vivos[id] ?? 0)) / max}%`, transition: 'width .3s' }} /></span>}
            </div>,
          ]
        })}
      </div>
      {d.fase === 'apostas' && <><Temporizador pub={pub} className="tv-texto w-full max-w-3xl" /><p className="tv-texto">Votem no telemóvel em quem vai ganhar. {d.apostaram.length === 1 ? '1 pessoa já votou.' : `${d.apostaram.length} pessoas já votaram.`} {pub.seco ? 'Quem falhar faz 5 agachamentos.' : 'Quem falhar bebe 1 gole.'}</p></>}
      {d.fase === 'anuncio' && <p className="tv-texto"><strong className="text-amarelo">{j.nome}.</strong> {j.regra} {d.prontos.length < 2 ? 'Começa quando os dois carregarem em “Estou a postos”.' : 'Estão os dois a postos: vai começar.'}</p>}
      {d.fase === 'contagem' && <Temporizador pub={pub} className="tv-texto w-full max-w-xl" />}
      {d.fase === 'fim' && <p className="regra text-[clamp(1.2rem,min(2.4vw,4.6vh),3rem)]">{perde && pub.rodas ? `${nome(perde)} vai à roda dos castigos.` : `${textoPenalti(d, pub.seco)}.`}</p>}
      {d.fase === 'fim' && apostas(pub, d) && <p className="tv-texto">{apostas(pub, d)}</p>}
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
    <span><span className="block text-7xl leading-none tabular-nums">{t < 2500 ? (t / 1000).toFixed(1).replace('.', ',') : '?'}</span>Para o relógio aos {ALVO_MS / 1000} segundos</span></button>
}

export function DueloTelemovel({ pub, d, priv, act, toques }: { pub: Pub; d: PubDuelo; priv: Priv; act: Act; toques: (v: number) => void }) {
  const id = priv.id
  const eu = d.quem.includes(id)
  const [feito, setFeito] = useState(false)
  const nomes = d.quem.map(x => pub.players.find(p => p.id === x)?.name ?? '')
  const outro = nomes[d.quem[0] === id ? 1 : 0]
  useEffect(() => { if (eu && d.fase === 'apostas') vibrar([120, 60, 120, 60, 300]) }, [])
  if (!eu && d.fase === 'apostas') return (
    <div className="space-y-4">
      <Temporizador pub={pub} />
      <h2 className="font-letreiro text-3xl leading-tight text-amarelo">Duelo! Quem vai ganhar?</h2>
      <div className="grid gap-3">{d.quem.map((x, i) => (
        <button key={x} aria-label={`Votar em ${nomes[i]}`} aria-pressed={priv.aposta === x} onClick={() => { vibrar(30); act({ type: 'duelo.aposta', playerId: id, em: x }) }}
          className={`min-h-32 rounded-3xl border-4 p-3 font-letreiro text-3xl leading-tight text-ameixa [overflow-wrap:anywhere] ${i ? 'bg-ciano' : 'bg-laranja'} ${priv.aposta === x ? 'border-claro' : 'border-transparent'} ${priv.aposta && priv.aposta !== x ? 'opacity-50' : ''}`}>{pub.players.find(p => p.id === x)?.avatar} {nomes[i]}</button>))}</div>
      <p className="text-suave" role="status">{priv.aposta ? 'Voto feito. Podes mudar até o tempo acabar.' : pub.seco ? 'Se falhares, fazes 5 agachamentos.' : 'Se falhares, bebes 1 gole.'}</p>
    </div>
  )
  if (!eu) return (
    <div className="space-y-5">
      <h2 className="font-letreiro text-3xl leading-tight text-amarelo">{d.fase === 'fim' ? (d.vencedor ? `Ganhou ${nomes[d.quem.indexOf(d.vencedor)]}` : 'Empate') : `Duelo! ${nomes.join(' contra ')}`}</h2>
      {priv.aposta ? <p className="text-lg">{d.fase !== 'fim' ? `Apostaste em ${nomes[d.quem.indexOf(priv.aposta)]}. Faz barulho.` : !d.vencedor ? 'Com o empate, ninguém paga a aposta.' : d.vencedor === priv.aposta ? 'Acertaste na aposta!' : pub.seco ? 'Falhaste a aposta: faz 5 agachamentos.' : 'Falhaste a aposta: bebe 1 gole.'}</p>
        : d.fase !== 'fim' && <p className="text-lg">Desta vez safaste-te. Faz barulho.</p>}
    </div>
  )
  if (d.fase === 'anuncio' || d.fase === 'apostas') {
    const pronto = d.prontos.includes(id)
    return (
      <div className="space-y-4">
        <h2 className="font-letreiro text-4xl leading-tight text-amarelo">Duelo contra {outro}!</h2>
        <p className="text-lg"><strong>{jogos[d.tipo].nome}.</strong> {jogos[d.tipo].regra}</p>
        <button className="btn btn-amarelo min-h-28 w-full text-2xl" disabled={pronto} onClick={() => { vibrar(40); act({ type: 'duelo.pronto', playerId: id }) }}>{!pronto ? 'Estou a postos' : d.fase === 'apostas' ? 'O grupo está a apostar' : d.prontos.length < 2 ? `À espera de ${outro}` : 'Vai começar'}</button>
        <p className="text-suave">{pub.rodas ? 'Quem perder vai à roda dos castigos.' : 'Quem perder leva um penálti.'}</p>
      </div>
    )
  }
  if (d.fase === 'contagem') return <div className="space-y-4"><h2 className="font-letreiro text-4xl text-amarelo">{jogos[d.tipo].nome}</h2><p className="text-lg">{jogos[d.tipo].regra}</p><Temporizador pub={pub} className="text-3xl" /></div>
  if (d.fase === 'fim') return (
    <div role="status" className={`space-y-2 rounded-3xl p-6 text-ameixa ${d.vencedor === id ? 'bg-lima' : 'bg-rubi'}`}>
      <h2 className="font-letreiro text-4xl leading-tight">{d.vencedor === id ? 'Ganhaste!' : d.vencedor ? (pub.rodas ? 'Perdeste!' : 'Penálti!') : 'Empate! Penálti para os dois!'}</h2>
      <p className="text-lg font-semibold">Tu: {resultado(d.tipo, d.valores[id])}. {outro}: {resultado(d.tipo, d.valores[d.quem.find(x => x !== id)!])}.</p>
      {d.vencedor !== id && <p className="text-xl font-bold">{d.vencedor && pub.rodas ? 'Vais à roda dos castigos.' : `${textoPenalti(d, pub.seco)}.`}</p>}
    </div>
  )
  const fim = (v: number) => { if (feito) return; setFeito(true); act({ type: 'duelo.valor', playerId: id, v }) }
  if (feito || d.valores[id] !== undefined) return <p role="status" className="grid min-h-[55dvh] place-items-center rounded-3xl bg-botao p-6 text-center font-letreiro text-3xl">Já está. Olha para a TV!</p>
  if (d.tipo === 'toques') return <Toques fim={fim} toques={toques} />
  return d.tipo === 'reflexos' ? <Reflexos espera={d.espera} fim={fim} /> : <Relogio fim={fim} />
}
