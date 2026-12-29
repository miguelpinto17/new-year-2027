import { useState } from 'react'
import { MAX_FRASE, MAX_FRASES } from '../engine/caixa'
import type { DeckCaixa } from '../engine/types'
import type { Priv } from '../engine/views'
import { vibrar } from '../lib/util'
import type { Act } from './Comuns'

const jogos: Record<DeckCaixa, { nome: string; inicio: string; exemplo: string }> = {
  euNunca: { nome: 'Eu Nunca', inicio: 'Eu nunca', exemplo: 'fingi que não vi uma mensagem' },
  maisProvavel: { nome: 'Mais Provável', inicio: 'Quem é mais provável', exemplo: 'adormecer antes da meia-noite' },
}
/** Fica fora do componente para não se perder quando o ecrã muda a meio da frase. */
let rascunho: { deck: DeckCaixa; texto: string } = { deck: 'euNunca', texto: '' }

/** Enquanto se espera, escrevem-se frases que saem no jogo sem dizer de quem são. */
export function Caixa({ priv, act }: { priv: Priv; act: Act }) {
  const [{ deck, texto }, set] = useState(rascunho)
  const mudar = (x: typeof rascunho) => { rascunho = x; set(x) }
  const cheia = priv.frases.length >= MAX_FRASES
  return (
    <section className="space-y-4 rounded-3xl bg-botao/60 p-4">
      <div className="space-y-1">
        <h3 className="font-letreiro text-2xl leading-tight text-amarelo">Caixa de frases</h3>
        <p className="text-base text-suave">Escreve uma frase para o grupo. Aparece na TV a meio do jogo, sem o teu nome.</p>
      </div>
      {cheia ? <p className="font-semibold">Já tens {MAX_FRASES} na caixa. Quando sair uma, podes escrever outra.</p>
        : <form className="space-y-3" onSubmit={e => { e.preventDefault(); vibrar(30); act({ type: 'frase.nova', playerId: priv.id, deck, texto }); mudar({ deck, texto: '' }) }}>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Para que jogo">{(Object.keys(jogos) as DeckCaixa[]).map(d => (
              <button key={d} type="button" aria-pressed={deck === d} className={`btn ${deck === d ? 'btn-amarelo' : ''}`} onClick={() => mudar({ deck: d, texto })}>{jogos[d].nome}</button>))}</div>
            <label className="block space-y-1"><span className="text-lg font-semibold">{jogos[deck].inicio}…</span>
              <textarea className="campo min-h-20 resize-none text-lg" rows={2} maxLength={MAX_FRASE} autoCapitalize="none" autoComplete="off" placeholder={jogos[deck].exemplo} value={texto} onChange={e => mudar({ deck, texto: e.target.value.replace(/\n/g, ' ') })} /></label>
            <button className="btn btn-amarelo min-h-14 w-full text-lg" disabled={texto.trim().length < 3}>Pôr na caixa</button>
          </form>}
      {priv.frases.length > 0 && <ul className="space-y-2" aria-label="As tuas frases à espera">{priv.frases.map(f => (
        <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-ameixa p-3">
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{jogos[f.deck].inicio} {f.texto}{f.deck === 'maisProvavel' && '?'}</span>
          <button className="btn shrink-0" aria-label={`Tirar da caixa: ${f.texto}`} onClick={() => act({ type: 'frase.tirar', playerId: priv.id, id: f.id })}>Tirar</button>
        </li>))}</ul>}
    </section>
  )
}
