import type { Penaltis, Ronda } from '../engine/types'
import type { Gente } from './boneco'
import type { OpcoesPalco } from './palco'

type Par<T> = [T, T]
export interface EstadoMini { jogadas: Par<number[]>; /** o que cada telemóvel vai dizendo: pressão ou força */ vivos: Par<number>; valores: Par<number | undefined>; pen: Penaltis | null; ron?: Ronda | null; aJogar: boolean; ganha: 0 | 1 | null }
/** O que muda a cada instante no telemóvel de quem joga; a cena lê-o sem passar pelo React. */
export interface Vivo { x: number; y: number; mostra: boolean }
export interface OpcoesMini extends OpcoesPalco { semente: number; cores: Par<string>; /** quem joga, para as personagens terem a sua cara */ gente?: Gente[]; /** no telemóvel, qual dos dois sou eu */ meu: 0 | 1 | null; vivo: Vivo; /** nos reflexos, os milissegundos até ao verde */ espera?: number }
