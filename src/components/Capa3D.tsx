import { useMemo } from 'react'
import { elenco } from '../lib/elenco'
import { faltaParaMeiaNoite, useTick } from '../lib/util'
import type { EstadoCapa } from '../mini3d/capa'
import { Cena3D } from './Cena3D'
import { textoFalta } from './Relogio'
import { usar3D } from './Vista3D'

export const FOTO = './cartazes/capa.webp'
const EMPURRAM = elenco([]).slice(0, 2)

/** Contagem com algarismos de largura fixa, para não tremer. */
export function Contagem() {
  useTick()
  const ms = faltaParaMeiaNoite()
  return <p role="timer" className="capa-conta">{ms > 0 && <span className="capa-conta-nota">Faltam</span>}<strong>{[...textoFalta(ms)].map((x, i) => <span key={i} className={/\d/.test(x) && ms > 0 ? 'digito' : ''}>{x}</span>)}</strong></p>
}

/** A capa ao vivo, com os bonecos da sala. Até estar pronta, ou sem 3D, fica a fotografia. */
export function Capa3D({ gente, sala = false }: { gente: EstadoCapa['gente']; sala?: boolean }) {
  const { sim, desistir } = usar3D()
  const estado = useMemo<EstadoCapa>(() => ({ gente, desvio: 0.17, ...(sala ? { sala: { empurram: EMPURRAM } } : {}) }), [gente, sala])
  return <>
    <img src={FOTO} alt="" className="size-full object-cover" />
    {sim && <Cena3D perto={false} estado={estado} desistir={desistir} className="absolute inset-0" criar={async o => new (await import('../mini3d/capa')).Capa(o, estado)} />}
  </>
}
