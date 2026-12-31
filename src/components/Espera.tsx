import { useMemo, useState } from 'react'
import { aspetoDe } from '../engine/aspeto'
import type { Player } from '../engine/types'
import type { Gente } from '../mini3d/boneco'
import { vibrar } from '../lib/util'
import { ABRIR_BONECO } from './Emoji'
import { Cena3D } from './Cena3D'
import { usar3D } from './Vista3D'

/** Ao fim deste tempo o boneco fica quieto, para poupar a bateria. */
const DANCA = 15_000

/** O telemóvel entre jogos: o boneco de cada um, em grande. Um toque põe-no a festejar. */
export function Espera({ eu }: { eu: Player }) {
  const { sim, desistir } = usar3D()
  const [vez, setVez] = useState(0)
  const aspeto = JSON.stringify(aspetoDe(eu))
  const estado = useMemo<Gente>(() => ({ id: eu.id, nome: eu.name, avatar: eu.avatar, aspeto: JSON.parse(aspeto) }), [eu.id, eu.name, eu.avatar, aspeto])
  return (
    <div className="space-y-4">
      <div className="espera relative h-[42dvh] min-h-56 overflow-hidden rounded-[2rem]">
        {sim ? <Cena3D key={`${vez}-${aspeto}-${eu.avatar}`} perto estado={estado} desistir={desistir} className="absolute inset-0" criar={async o => {
          const { Provador } = await import('../mini3d/provador')
          const p = new Provador(o, estado); p.festejar()
          setTimeout(() => p.parar(), DANCA)
          return p
        }} /> : <span className="grid h-full place-items-center text-[30vw]" aria-hidden="true">{eu.avatar}</span>}
        {sim && <button className="absolute inset-0" aria-label="Pôr o boneco a dançar" onClick={() => { vibrar(30); setVez(v => v + 1) }} />}
      </div>
      <h2 className="font-letreiro text-3xl leading-tight">O próximo jogo aparece na TV</h2>
      <button className="btn min-h-14 w-full text-lg" onClick={() => dispatchEvent(new Event(ABRIR_BONECO))}>{eu.aspeto ? 'Mudar o meu boneco' : 'Vestir o meu boneco'}</button>
    </div>
  )
}
