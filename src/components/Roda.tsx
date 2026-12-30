import { useEffect, useMemo, useState } from 'react'
import { fatias, textoFatia } from '../engine/roda'
import type { Roda } from '../engine/types'
import type { Pub } from '../engine/views'
import { vibrar } from '../lib/util'
import { tocar } from '../lib/sound'
import { Cena3D } from './Cena3D'
import type { Act } from './Comuns'
import { usar3D } from './Vista3D'

const CORES = ['#ffe600', '#00d9ff', '#b6f500', '#ff9a1f', '#b98aff', '#ff5fae', '#6cb4ff', '#dbee00']
const ponto = (graus: number, r: number) => { const a = ((graus - 90) * Math.PI) / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}` }

function Disco({ r, seco }: { r: Roda; seco: boolean }) {
  const lista = fatias(seco)
  const passo = 360 / lista.length
  // começa parada: o ângulo só muda depois do primeiro desenho, para a volta se ver
  const [angulo, setAngulo] = useState(0)
  useEffect(() => {
    if (r.fase === 'espera') return
    const id = requestAnimationFrame(() => setAngulo(360 * 7 - (r.fatia + 0.5) * passo))
    return () => cancelAnimationFrame(id)
  }, [r.fase, r.fatia, passo])
  return (
    <svg viewBox="-108 -118 216 226" className="w-[min(66vh,86vw)]" role="img" aria-label="Roda dos castigos">
      <circle r="104" fill="#2a0038" />
      <g className="roda-disco" style={{ transform: `rotate(${angulo}deg)` }}>
        {lista.map((f, i) => (
          <g key={f.nome}>
            <path d={`M0 0L${ponto(i * passo, 98)}A98 98 0 0 1 ${ponto((i + 1) * passo, 98)}Z`} fill={CORES[i]} stroke="#2a0038" strokeWidth="2" />
            <text transform={`rotate(${(i + 0.5) * passo - 90})`} x="86" dy="0.36em" textAnchor="end" className="font-letreiro" fontSize={f.nome.length > 10 ? 9 : 12} fill="#2a0038">{f.nome}</text>
          </g>
        ))}
        <circle r="13" fill="#2a0038" stroke="#ffe600" strokeWidth="3" />
      </g>
      <path d="M-11 -117H11L0 -90Z" fill="#fff" stroke="#2a0038" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  )
}

/** Em 3D, com a roda desenhada por baixo até estar pronta ou se o PC não aguentar. */
function Roda3D({ r, seco }: { r: Roda; seco: boolean }) {
  const { sim, desistir } = usar3D()
  const [pronta, setPronta] = useState(false)
  const estado = useMemo(() => ({ fase: r.fase, fatia: r.fatia }), [r.fase, r.fatia])
  let antes = 0
  const tique = () => { const t = performance.now(); if (t - antes > 60) { antes = t; tocar('tique') } }
  return (
    <div className="relative">
      <div className={pronta ? 'invisible' : ''}><Disco r={r} seco={seco} /></div>
      {sim && <Cena3D perto={false} estado={estado} desistir={desistir} pronto={setPronta} className="absolute -inset-[4%]"
        criar={async o => { const m = await import('../mini3d/roda'); return new m.Roda3D(o, estado, fatias(seco).map(f => f.nome), CORES, tique) }} />}
    </div>
  )
}

export function RodaTv({ pub, r }: { pub: Pub; r: Roda }) {
  const p = pub.players.find(x => x.id === r.quem)
  return (
    <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
      <div className="space-y-[3vh]">
        <p className="tv-texto font-semibold">Roda dos castigos</p>
        <h2 className="duelo-entra titulo text-[clamp(2rem,min(5vw,10vh),6rem)] leading-tight text-amarelo [overflow-wrap:anywhere]">{p?.avatar} {p?.name}</h2>
        {r.fase === 'fim'
          ? <p key="fim" role="status" className="vira frase-m">{textoFatia(r, pub.seco)}</p>
          : <p className="tv-texto">{r.fase === 'gira' ? 'Reza baixinho...' : pub.online.includes(r.quem) ? 'Gira a roda no teu telemóvel.' : 'Girem a roda aqui no PC.'}</p>}
      </div>
      <Roda3D key={r.id} r={r} seco={pub.seco} />
    </div>
  )
}

export function RodaTelemovel({ pub, r, id, act }: { pub: Pub; r: Roda; id: string; act: Act }) {
  const eu = r.quem === id
  const nome = pub.players.find(p => p.id === r.quem)?.name ?? ''
  useEffect(() => { if (eu && r.fase === 'espera') vibrar([80, 60, 200]) }, [])
  if (r.fase === 'fim') return (
    <div role="status" className={`space-y-2 rounded-3xl p-6 text-ameixa ${eu ? 'bg-amarelo' : 'bg-ciano'}`}>
      <h2 className="font-letreiro text-3xl leading-tight">{eu ? 'Calhou-te isto' : `Calhou isto a ${nome}`}</h2>
      <p className="text-xl font-bold">{textoFatia(r, pub.seco)}.</p>
    </div>
  )
  if (!eu) return <div className="space-y-3"><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{nome} vai à roda dos castigos</h2><p className="text-lg">Desta vez não és tu. Olha para a TV.</p></div>
  if (r.fase === 'gira') return <p role="status" className="grid min-h-[50dvh] place-items-center rounded-3xl bg-botao p-6 text-center font-letreiro text-3xl">Olha para a TV e reza!</p>
  return (
    <div className="space-y-4">
      <h2 className="font-letreiro text-3xl leading-tight text-amarelo">Vais à roda dos castigos</h2>
      <button className="btn btn-amarelo min-h-[40dvh] w-full text-4xl" onClick={() => { vibrar(60); act({ type: 'roda.girar', playerId: id }) }}>Girar a roda</button>
    </div>
  )
}
