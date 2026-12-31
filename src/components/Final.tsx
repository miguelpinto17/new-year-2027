import { goles } from '../engine/decks'
import type { Pub } from '../engine/views'
import { Festa3D } from './Festa'
import { pode3D } from './Vista3D'

export interface Conta { /** o que têm de fazer */ faz: string; quem: string; mau?: boolean }
export const mandam = (quem: string, n: number, varios: boolean, seco: boolean): Conta => ({ quem, faz: seco ? (varios ? 'Escolhem quem faz um desafio' : 'Escolhe quem faz um desafio') : `${varios ? 'Distribuem' : 'Distribui'} ${goles(n)}` })
export const bebem = (quem: string, n: number, varios: boolean, seco: boolean): Conta => ({ quem, mau: true, faz: seco ? (varios ? 'Fazem um desafio' : 'Faz um desafio') : `${varios ? 'Bebem' : 'Bebe'} ${goles(n)}` })

/** O fecho de todos os jogos: quem manda e quem bebe. */
export function Final({ contas, nota }: { contas: Conta[]; nota?: string | false }) {
  return (
    <div className="final">
      <div className="final-contas">{contas.map((c, i) => <div key={i} className={`final-conta ${c.mau ? 'final-mau' : ''}`} style={{ animationDelay: `${0.25 + i * 0.18}s` }}>
        <p className="final-faz">{c.faz}</p>{c.quem && <p className="final-quem">{c.quem}</p>}</div>)}</div>
      {nota && <p className="final-nota">{nota}</p>}
    </div>
  )
}

/** Fim de um jogo sem cena própria: o pódio em 3D, com o grupo a dançar. Sem 3D, fica a tabela. */
export function FinalPodio({ pub, titulo, lugares, contas, children }: { pub: Pub; titulo: string; lugares: string[][]; contas: Conta[]; children: React.ReactNode }) {
  const ha = pode3D() && lugares.length > 0
  return (
    <div className="flex flex-1 flex-col justify-between gap-[2vh]">
      {ha && <Festa3D pub={pub} lugares={lugares} resto coroa tapa={0.3} className="fixed inset-0 -z-10" />}
      <h2 className="duelo-entra titulo max-w-[24ch] text-[clamp(2rem,min(5vw,9vh),6rem)] leading-none text-amarelo text-balance [overflow-wrap:anywhere]">{titulo}</h2>
      {!ha && children}
      <Final contas={contas} />
    </div>
  )
}
/** Os três primeiros degraus, a partir de uma lista já ordenada. Com empates grandes não há pódio. */
export function degraus(linhas: { id: string; v: number }[]): string[][] {
  const vs = [...new Set(linhas.map(l => l.v))].sort((a, b) => b - a).slice(0, 3), l = vs.map(v => linhas.filter(x => x.v === v).map(x => x.id))
  const fim = l.findIndex(x => x.length > 4)
  return fim < 0 ? l : l.slice(0, fim)
}
