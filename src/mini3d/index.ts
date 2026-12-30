import type { TipoDuelo } from '../engine/types'
import { Braco } from './braco'
import type { EstadoMini, OpcoesMini } from './estado'
import type { Palco } from './palco'
import { Penaltis3D } from './penaltis'
import { pecas } from './pessoa'
import { Rolha } from './rolha'
import { Setas } from './setas'
import { Shot } from './shot'
import { TorreCopos } from './torre'

const CENAS: Partial<Record<TipoDuelo, new (o: OpcoesMini, e: EstadoMini) => Palco<EstadoMini>>> = { penaltis: Penaltis3D, shot: Shot, braco: Braco, torre: TorreCopos, setas: Setas, rolha: Rolha }
export const abrirMini = (tipo: TipoDuelo, o: OpcoesMini, e: EstadoMini) => new CENAS[tipo]!(o, e)
/** Os jogos com pessoas trazem os modelos; os outros não precisam deles. */
export const prepararMini = (tipo: TipoDuelo) => (tipo === 'penaltis' || tipo === 'braco' ? pecas() : null)
