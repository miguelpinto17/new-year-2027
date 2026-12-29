import { useState } from 'react'
import { useVoltar } from '../lib/app'
import { ComoApp } from './ComoApp'
import { MAX_PASSE } from '../net/passe'
import { AVATARES } from '../engine/avatares'
import type { Player } from '../engine/types'
import type { Pub } from '../engine/views'
import type { Act } from './Comuns'

interface Pedir { comandar: (p: string) => void; erro: string | null }

export function FormPasse({ comandar, erro }: Pedir) {
  const [passe, setPasse] = useState('')
  return (
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); comandar(passe); setPasse('') }}>
      <div className="flex gap-2"><input className="campo min-w-0 text-lg" type="password" aria-label="Palavra-passe do comando" placeholder="Palavra-passe" autoComplete="off" maxLength={MAX_PASSE} value={passe} onChange={e => setPasse(e.target.value)} />
        <button className="btn btn-amarelo" disabled={!passe.trim()}>Comandar</button></div>
      {erro && <p role="alert" className="font-semibold text-rubi">{erro}</p>}
    </form>
  )
}

/** O emoji de cada pessoa, no topo do telemóvel. Tocar abre a escolha; os que já têm dono ficam bloqueados. */
export function MeuEmoji({ pub, eu, act, pedir }: { pub: Pub; eu: Player; act: Act; pedir: Pedir | null }) {
  const [aberto, setAberto] = useState(false)
  useVoltar(aberto, () => setAberto(false))
  const dono = (x: string) => pub.players.find(p => p.avatar === x && p.id !== eu.id)
  return (
    <>
      <button className="flex min-h-11 min-w-0 items-center gap-2 font-bold" aria-label={`${eu.name}, trocar de emoji`} onClick={() => setAberto(true)}>
        <span className="flex shrink-0 items-center gap-1 rounded-xl bg-ameixa px-2 py-1 text-2xl">{eu.avatar}<span aria-hidden="true" className="text-sm text-amarelo">▾</span></span>
        <span className="truncate">{eu.name}</span>
      </button>
      {aberto && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-ameixa" role="dialog" aria-modal="true" aria-label="Escolhe o teu emoji">
          <div className="mx-auto max-w-xl space-y-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3"><h2 className="font-letreiro text-2xl leading-tight text-amarelo">Escolhe o teu emoji</h2><button className="btn" onClick={() => setAberto(false)}>Fechar</button></div>
            <p className="text-base text-suave">Os que estão esbatidos já têm dono.</p>
            <div className="grid grid-cols-5 gap-2">{AVATARES.map(x => (
              <button key={x} aria-label={dono(x) ? `${x}, é de ${dono(x)!.name}` : `Ficar com ${x}`} aria-pressed={eu.avatar === x} disabled={!!dono(x)}
                onClick={() => { act({ type: 'player.avatar', playerId: eu.id, avatar: x }); setAberto(false) }}
                className={`grid min-h-14 place-items-center rounded-2xl text-3xl disabled:opacity-25 ${eu.avatar === x ? 'bg-amarelo' : 'bg-botao'}`}>{x}</button>))}</div>
            {pedir && <div className="space-y-2 pt-3">
              <h2 className="font-letreiro text-2xl leading-tight text-amarelo">Comandar a TV</h2>
              <p className="text-base text-suave">Continuas a jogar e passas também a escolher os jogos.</p>
              <FormPasse {...pedir} />
            </div>}
            <ComoApp />
          </div>
        </div>
      )}
    </>
  )
}
