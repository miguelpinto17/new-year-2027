import { useState } from 'react'
import { decksDe, MAX_FRASE, MAX_FRASES } from '../engine/caixa'
import type { DeckCaixa } from '../engine/types'
import type { Priv, Pub, PubFrases } from '../engine/views'
import { vibrar } from '../lib/util'
import { jogos as nomes } from '../lib/jogos'
import { Qr, Temporizador, type Act } from './Comuns'

const jogos: Record<DeckCaixa, { nome: string; inicio: string; exemplo: string }> = {
  euNunca: { nome: 'Eu Nunca', inicio: 'Eu nunca', exemplo: 'fiz sexo num elevador' },
  maisProvavel: { nome: 'Mais Provável', inicio: 'Quem tem mais probabilidade de', exemplo: 'acabar a noite sem roupa' },
}
/** Fica fora do componente para não se perder quando o ecrã muda a meio da frase. */
let rascunho: { deck: DeckCaixa; texto: string } = { deck: 'euNunca', texto: '' }

/** Escrevem-se frases que saem no jogo sem dizer de quem são. */
export function Caixa({ decks, priv, act }: { decks: DeckCaixa[]; priv: Priv; act: Act }) {
  const [{ deck: escolhido, texto }, set] = useState(rascunho)
  const mudar = (x: typeof rascunho) => { rascunho = x; set(x) }
  const deck = decks.includes(escolhido) ? escolhido : decks[0]
  const minhas = priv.frases.filter(f => decks.includes(f.deck))
  const cheia = minhas.filter(f => f.deck === deck).length >= MAX_FRASES
  return (
    <section className="space-y-4 rounded-3xl bg-botao/60 p-4" aria-label="Caixa de frases">
      {decks.length > 1 && <div className="grid grid-cols-2 gap-2" role="group" aria-label="Para que jogo">{decks.map(d => (
        <button key={d} type="button" aria-pressed={deck === d} className={`btn ${deck === d ? 'btn-amarelo' : ''}`} onClick={() => mudar({ deck: d, texto })}>{jogos[d].nome}</button>))}</div>}
      {cheia ? <p className="font-semibold">Já tens {MAX_FRASES} frases na caixa. Quando sair uma, podes escrever outra.</p>
        : <form className="space-y-3" onSubmit={e => { e.preventDefault(); vibrar(30); act({ type: 'frase.nova', playerId: priv.id, deck, texto }); mudar({ deck, texto: '' }) }}>
            <label className="block space-y-1"><span className="font-letreiro text-2xl leading-tight text-amarelo">{jogos[deck].inicio}…</span>
              <textarea className="campo min-h-20 resize-none text-lg" rows={2} maxLength={MAX_FRASE} autoCapitalize="none" autoComplete="off" placeholder={jogos[deck].exemplo} value={texto} onChange={e => mudar({ deck, texto: e.target.value.replace(/\n/g, ' ') })} /></label>
            <button className="btn btn-amarelo min-h-14 w-full text-lg" disabled={texto.trim().length < 3}>Pôr na caixa</button>
          </form>}
      <p className="text-base text-suave">Aparece na TV a meio do jogo, sem o teu nome.</p>
      {minhas.length > 0 && <ul className="space-y-2" aria-label="As tuas frases à espera">{minhas.map(f => (
        <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-ameixa p-3">
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{jogos[f.deck].inicio} {f.texto}{f.deck === 'maisProvavel' && '?'}</span>
          <button className="btn shrink-0" aria-label={`Tirar da caixa: ${f.texto}`} onClick={() => act({ type: 'frase.tirar', playerId: priv.id, id: f.id })}>Tirar</button>
        </li>))}</ul>}
    </section>
  )
}

/** Início do jogo no telemóvel, igual para quem joga e para quem também comanda. */
export function EscreverFrases({ pub, g, priv, act }: { pub: Pub; g: PubFrases; priv: Priv; act: Act }) {
  return (
    <div className="space-y-4">
      <Temporizador pub={pub} />
      <h2 className="text-2xl font-semibold leading-snug">Escreve uma frase para o grupo</h2>
      <Caixa decks={decksDe(g.id)} priv={priv} act={act} />
    </div>
  )
}

export function FrasesTv({ pub, g, room }: { pub: Pub; g: PubFrases; room: string }) {
  return (
    <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
      <div className="space-y-[3.2vh]">
        <p className="tv-texto font-semibold">{nomes[g.id].nome}</p>
        <h2 className="frase">Agora escrevem vocês</h2>
        <p className="tv-texto max-w-[46ch]">Peguem no telemóvel e completem a frase {decksDe(g.id).map(d => `“${jogos[d].inicio}…”`).join(' ou ')}. Vai aparecer a meio do jogo e ninguém saberá quem a escreveu.</p>
        <p className="regra tv-texto" role="status">{g.total === 0 ? 'A caixa ainda está vazia' : `${g.total === 1 ? '1 frase' : `${g.total} frases`} na caixa, de ${g.pessoas === 1 ? '1 pessoa' : `${g.pessoas} pessoas`}`}</p>
        <Temporizador pub={pub} className="tv-texto max-w-[34em]" />
      </div>
      <Qr room={room} papel="jogador" className="w-[min(46vh,80vw)]" />
    </div>
  )
}
