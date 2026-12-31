import { useEffect, useMemo, useRef, useState } from 'react'
import { aspetoDe, aspetoSorteado, CABELOS, OPCOES, type Parte, TONS } from '../engine/aspeto'
import type { Player } from '../engine/types'
import { Cena3D } from './Cena3D'
import type { Act } from './Comuns'
import { usar3D } from './Vista3D'

const GRUPOS: [Parte, string, string[]?][] = [
  ['corte', 'Penteado'], ['cor', 'Cor do cabelo', CABELOS], ['pele', 'Pele', TONS], ['barba', 'Barba'], ['oculos', 'Óculos'], ['topo', 'Na cabeça'],
]
const carregar = () => import('../mini3d/provador')

/** O boneco com que cada pessoa aparece nos jogos em 3D. Cada toque fica logo guardado. */
export function VestirBoneco({ eu, act }: { eu: Player; act: Act }) {
  // responde no momento, sem esperar pela TV; quando a TV responde, manda o que ela disser
  const [aspeto, setAspeto] = useState(() => aspetoDe(eu))
  const mandado = useRef(0)
  const daTv = JSON.stringify(aspetoDe(eu))
  useEffect(() => { if (Date.now() - mandado.current > 1500) setAspeto(JSON.parse(daTv)) }, [daTv])
  const por = (a: typeof aspeto) => { mandado.current = Date.now(); setAspeto(a); act({ type: 'player.aspeto', playerId: eu.id, aspeto: a }) }
  const { sim, desistir } = usar3D()
  const estado = useMemo(() => ({ id: eu.id, nome: eu.name, avatar: eu.avatar, aspeto }), [eu.id, eu.name, eu.avatar, aspeto])
  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-10 -mx-4 px-4 pb-3">
        <div className="relative h-[34dvh] min-h-44 overflow-hidden rounded-3xl bg-botao shadow-[0_10px_24px_#1a0024]">
          {sim ? <Cena3D perto estado={estado} desistir={desistir} className="absolute inset-0" criar={async o => new (await carregar()).Provador(o, estado)} />
            : <p className="grid h-full place-items-center p-6 text-center text-lg">Este telemóvel não mostra o boneco em 3D. Escolhe na mesma: ele aparece assim na TV.</p>}
          <button className="btn btn-amarelo absolute right-2 bottom-2" onClick={() => por(aspetoSorteado(Math.random))}>À sorte</button>
        </div>
      </div>
      {GRUPOS.map(([k, titulo, cores]) => (
        <fieldset key={k} className="space-y-2">
          <legend className="text-lg font-semibold">{titulo}</legend>
          <div className="flex flex-wrap gap-2">{OPCOES[k].map((nome, i) => cores
            ? <button key={nome} type="button" aria-label={nome} title={nome} aria-pressed={aspeto[k] === i} onClick={() => por({ ...aspeto, [k]: i })} style={{ background: cores[i] }}
              className={`size-12 rounded-full border-4 ${aspeto[k] === i ? 'border-amarelo' : 'border-botao'}`} />
            : <button key={nome} type="button" aria-pressed={aspeto[k] === i} onClick={() => por({ ...aspeto, [k]: i })} className={`btn ${aspeto[k] === i ? 'btn-amarelo' : ''}`}>{nome}</button>)}</div>
        </fieldset>))}
    </div>
  )
}
