import type { TipoDuelo } from '../engine/types'
import { Reflexos3D, Relogio3D, Toques3D } from './arcada'
import { Braco } from './braco'
import type { EstadoMini, OpcoesMini } from './estado'
import type { Palco } from './palco'
import { Penaltis3D } from './penaltis'
import { pecas } from './pessoa'
import { Pistola3D, Sumo3D } from './rondas'
import { Rolha } from './rolha'
import { Setas } from './setas'
import { Shot } from './shot'
import { TorreCopos } from './torre'

const CENAS: Partial<Record<TipoDuelo, new (o: OpcoesMini, e: EstadoMini) => Palco<EstadoMini>>> = { penaltis: Penaltis3D, shot: Shot, braco: Braco, torre: TorreCopos, setas: Setas, rolha: Rolha, toques: Toques3D, reflexos: Reflexos3D, relogio: Relogio3D, pistola: Pistola3D, sumo: Sumo3D }
export const abrirMini = (tipo: TipoDuelo, o: OpcoesMini, e: EstadoMini) => new CENAS[tipo]!(o, e)
/** Os jogos com pessoas trazem os modelos; os outros não precisam deles. */
export const prepararMini = (tipo: TipoDuelo) => (tipo === 'penaltis' || tipo === 'braco' ? pecas() : null)
