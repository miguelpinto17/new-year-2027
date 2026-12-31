import { useEffect, useState } from 'react'
import { useVoltar } from '../lib/app'
import { ComoApp } from './ComoApp'
import { MAX_PASSE } from '../net/passe'
import { AVATARES } from '../engine/avatares'
import type { Player } from '../engine/types'
import type { Pub } from '../engine/views'
import type { Act } from './Comuns'
import { VestirBoneco } from './VestirBoneco'

export const ABRIR_BONECO = 'nye-abrir-boneco'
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

/** O emoji de cada pessoa, no topo do telemóvel. Tocar abre a escolha do boneco e do emoji; os emojis que já têm dono ficam bloqueados. */
export function MeuEmoji({ chama, pub, eu, act, pedir }: { /** muda quando o jogo passa a precisar da pessoa */ chama: string; pub: Pub; eu: Player; act: Act; pedir: Pedir | null }) {
  const [aberto, setAberto] = useState(false)
  const [aba, setAba] = useState<'boneco' | 'emoji'>('boneco')
  // o botão do ecrã de espera também abre esta folha
  useEffect(() => { const abre = () => { setAba('boneco'); setAberto(true) }; addEventListener(ABRIR_BONECO, abre); return () => removeEventListener(ABRIR_BONECO, abre) }, [])
  // quem está a vestir o boneco não pode perder um duelo ou uma ronda
  useEffect(() => setAberto(false), [chama])
  useVoltar(aberto, () => setAberto(false))
  const dono = (x: string) => pub.players.find(p => p.avatar === x && p.id !== eu.id)
  return (
    <>
      <button className="flex min-h-11 min-w-0 items-center gap-2 font-bold" aria-label={`${eu.name}, mudar o boneco ou o emoji`} onClick={() => setAberto(true)}>
        <span className="flex shrink-0 items-center gap-1 app-emoji rounded-xl bg-ameixa px-2 py-1 text-2xl">{eu.avatar}<span aria-hidden="true" className="text-sm text-amarelo">▾</span></span>
        <span className="min-w-0 text-left leading-tight"><span className="block truncate">{eu.name}</span><span className="block truncate text-[0.8rem] font-semibold text-amarelo">Mudar</span></span>
      </button>
      {aberto && (
        <div className="fixed inset-0 z-30 overflow-y-auto folha-tel" role="dialog" aria-modal="true" aria-label="O teu boneco">
          <div className="mx-auto max-w-xl space-y-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3"><h2 className="font-letreiro text-2xl leading-tight text-amarelo">O teu boneco</h2><button className="btn" onClick={() => setAberto(false)}>Pronto</button></div>
            <div className="comuta">{([['boneco', 'Boneco'], ['emoji', 'Emoji']] as const).map(([id, nome]) => <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{nome}</button>)}</div>
            {aba === 'boneco' ? <VestirBoneco eu={eu} act={act} /> : <>
            <p className="text-base text-suave">Vai estampado na camisola do teu boneco. Os que estão esbatidos já têm dono.</p>
            <div className="grid grid-cols-5 gap-2">{AVATARES.map(x => (
              <button key={x} aria-label={dono(x) ? `${x}, é de ${dono(x)!.name}` : `Ficar com ${x}`} aria-pressed={eu.avatar === x} disabled={!!dono(x)}
                onClick={() => { act({ type: 'player.avatar', playerId: eu.id, avatar: x }); setAba('boneco') }}
                className={`grid min-h-14 place-items-center rounded-2xl text-3xl disabled:opacity-25 ${eu.avatar === x ? 'bg-amarelo' : 'bg-botao'}`}>{x}</button>))}</div></>}
            <div className="space-y-2 pt-3">
              <h2 className="font-letreiro text-2xl leading-tight text-amarelo">Vais sair por um bocado?</h2>
              <p className="text-base text-suave">Enquanto não voltares, ninguém te chama para duelos nem espera pelo teu voto. Os teus pontos ficam.</p>
              <button className="btn min-h-14 w-full text-lg" onClick={() => { act({ type: 'player.fora', playerId: eu.id, fora: !pub.fora.includes(eu.id) }); setAberto(false) }}>{pub.fora.includes(eu.id) ? 'Já voltei' : 'Já venho'}</button>
            </div>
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
