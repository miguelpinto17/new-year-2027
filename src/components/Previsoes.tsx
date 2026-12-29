import { useState } from 'react'
import { goles } from '../engine/decks'
import { MAX_POR_AUTOR, MAX_PREVISAO } from '../engine/previsoes'
import type { Priv, Pub, PubPrevisoes } from '../engine/views'
import { faltaParaMeiaNoite, vibrar } from '../lib/util'
import { Qr, Temporizador, type Act } from './Comuns'
import { juntar } from './Votos'

const nomeDe = (pub: Pub) => (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
const frase = (pub: Pub, sobre: string, texto: string) => `Em 2027, ${nomeDe(pub)(sobre)} ${texto}`
const quantas = (n: number) => (n === 1 ? '1 previsão' : `${n} previsões`)

export function PrevisoesTv({ pub, g, room }: { pub: Pub; g: PubPrevisoes; room: string }) {
  const nome = nomeDe(pub)
  if (g.phase === 'aviso') return (
    <div className="space-y-[3vh]">
      <h2 className="duelo-entra titulo text-[clamp(2.4rem,min(7.4vw,14vh),8.6rem)] leading-none text-amarelo">Previsões para 2027</h2>
      <p className="frase-m">O ano está a acabar. O que vai acontecer a esta gente?</p>
      <p className="tv-texto max-w-[56ch]">Cada um escreve no telemóvel uma previsão sobre alguém do grupo. Ficam fechadas até à meia-noite. Depois, abrem-se uma a uma e tentam adivinhar quem as escreveu.</p>
    </div>
  )
  if (g.phase === 'escrever') return (
    <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
      <div className="space-y-[3vh]">
        <h2 className="frase">Escrevam o futuro de alguém</h2>
        <p className="tv-texto max-w-[46ch]">Peguem no telemóvel, escolham uma pessoa e completem a frase “Em 2027, …”.</p>
        <p className="regra tv-texto" role="status">{pub.previsoes ? `${quantas(pub.previsoes)} de ${g.prontos.length === 1 ? '1 pessoa' : `${g.prontos.length} pessoas`}` : 'Ainda não há previsões'}</p>
        <Temporizador pub={pub} className="tv-texto max-w-[34em]" />
      </div>
      <Qr room={room} papel="jogador" className="w-[min(46vh,80vw)]" />
    </div>
  )
  if (g.phase === 'guardadas') return (
    <div className="space-y-[3vh]">
      <h2 className="frase">{pub.previsoes ? (pub.previsoes === 1 ? '1 previsão guardada' : `${pub.previsoes} previsões guardadas`) : 'Ninguém arriscou'}</h2>
      <p className="tv-texto">{pub.previsoes ? 'Só se abrem depois da meia-noite, no menu dos jogos.' : 'Se mudarem de ideias, há um botão para isso no menu dos jogos.'}</p>
    </div>
  )
  if (g.phase === 'fim') return (
    <div className="space-y-[3vh]"><h2 className="frase">E é este o vosso 2027</h2><p className="tv-texto">Daqui a um ano, fazem-se as contas.</p></div>
  )
  const certos = pub.players.filter(p => p.id !== g.autor && g.votos[p.id] === g.autor).map(p => p.name)
  const votou = Object.keys(g.votos).filter(id => id !== g.autor).length > 0
  return (
    <div className="space-y-[2.6vh]">
      <p className="tv-texto font-semibold">Previsão {g.n} de {g.total}</p>
      <p key={g.n} className={`vira [overflow-wrap:anywhere] ${g.phase === 'quem' || g.texto.length > 45 ? 'frase-m max-w-none!' : 'frase'}`}>{frase(pub, g.sobre, g.texto)}.</p>
      {g.phase === 'ler' ? <>
        <h2 className="tv-texto font-semibold text-amarelo">Quem escreveu isto?</h2>
        <Temporizador pub={pub} className="tv-texto w-full" />
        <p className="tv-texto">{g.voted.length === 1 ? '1 pessoa já votou.' : `${g.voted.length} pessoas já votaram.`} Votem no telemóvel.</p>
      </> : <>
        <h2 className="duelo-entra titulo text-[clamp(2rem,min(5.4vw,10vh),6.4rem)] leading-tight text-amarelo">Foi {nome(g.autor ?? '')}!</h2>
        <p className="regra tv-texto max-w-full">{certos.length ? `${certos.length === 1 ? 'Acertou' : 'Acertaram'} ${juntar(certos)}. ${pub.seco ? 'Quem falhou bate palmas.' : `Quem falhou bebe ${goles(1)}.`}`
          : `${votou ? 'Ninguém acertou. ' : ''}${nome(g.autor ?? '')} ${pub.seco ? 'escolhe quem faz um desafio' : `distribui ${goles(3)}`}.`}</p>
      </>}
    </div>
  )
}

export function PrevisoesTelemovel({ pub, g, priv, act }: { pub: Pub; g: PubPrevisoes; priv: Priv; act: Act }) {
  const [sobre, setSobre] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const nome = nomeDe(pub)
  const pessoas = (rotulo: string, marcado: string | null, escolher: (id: string) => void) => (
    <div className="grid grid-cols-2 gap-2">{pub.players.filter(p => p.id !== priv.id).map(p => (
      <button key={p.id} type="button" aria-label={`${rotulo} ${p.name}`} aria-pressed={marcado === p.id} onClick={() => { vibrar(30); escolher(p.id) }}
        className={`btn min-h-14 justify-start ${marcado === p.id ? 'btn-amarelo' : ''}`}><span>{p.avatar}</span><span className="truncate">{p.name}</span></button>))}</div>
  )
  if (g.phase === 'escrever') {
    const cheia = priv.previsoes.length >= MAX_POR_AUTOR
    return (
      <div className="space-y-4">
        <Temporizador pub={pub} />
        <h2 className="text-2xl font-semibold leading-snug">O que vai acontecer em 2027?</h2>
        {cheia ? <p className="font-semibold">Já escreveste {MAX_POR_AUTOR}. Agora é esperar pela meia-noite.</p>
          : !sobre ? <><p className="text-lg">A quem?</p>{pessoas('Prever sobre', null, setSobre)}</>
            : <form className="space-y-3" onSubmit={e => { e.preventDefault(); act({ type: 'previsao.nova', playerId: priv.id, sobre, texto }); setTexto(''); setSobre(null) }}>
                <label className="block space-y-1"><span className="font-letreiro text-2xl leading-tight text-amarelo">Em 2027, {nome(sobre)}…</span>
                  <textarea className="campo min-h-20 resize-none text-lg" rows={2} maxLength={MAX_PREVISAO} autoCapitalize="none" autoComplete="off" placeholder="vai voltar para o ex até março" value={texto} onChange={e => setTexto(e.target.value.replace(/\n/g, ' '))} /></label>
                <button className="btn btn-amarelo min-h-14 w-full text-lg" disabled={texto.trim().length < 3}>Guardar a previsão</button>
                <button type="button" className="btn w-full" onClick={() => setSobre(null)}>Escolher outra pessoa</button>
              </form>}
        {priv.previsoes.length > 0 && <ul className="space-y-2" aria-label="As tuas previsões">{priv.previsoes.map(p => (
          <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-botao/60 p-3"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{frase(pub, p.sobre, p.texto)}.</span>
            <button className="btn shrink-0" aria-label={`Apagar a previsão sobre ${nome(p.sobre)}`} onClick={() => act({ type: 'previsao.tirar', playerId: priv.id, id: p.id })}>Apagar</button></li>))}</ul>}
      </div>
    )
  }
  if (g.phase === 'ler') return (
    <div className="space-y-4">
      <Temporizador pub={pub} />
      <p className="text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{frase(pub, g.sobre, g.texto)}.</p>
      <h2 className="font-letreiro text-2xl leading-tight text-amarelo">Quem escreveu isto?</h2>
      {priv.minhaPrevisao && <p className="rounded-2xl bg-botao/60 p-3">Foste tu. Vota noutra pessoa para disfarçar; o teu voto não conta.</p>}
      {pessoas('Votar em', priv.vote, em => act({ type: 'previsao.votar', playerId: priv.id, em }))}
    </div>
  )
  if (g.phase === 'quem') return (
    <div role="status" className={`space-y-2 rounded-3xl p-6 text-ameixa ${g.autor === priv.id ? 'bg-amarelo' : priv.vote === g.autor ? 'bg-lima' : 'bg-rubi'}`}>
      <h2 className="font-letreiro text-3xl leading-tight">{g.autor === priv.id ? 'Era a tua previsão' : priv.vote === g.autor ? 'Acertaste!' : priv.vote ? 'Falhaste!' : 'Não votaste'}</h2>
      <p className="text-lg font-semibold">{g.autor === priv.id ? 'Olha para a TV e vê quem te descobriu.' : `Foi ${nome(g.autor ?? '')}.`}</p>
    </div>
  )
  return <p className="text-lg">{g.phase === 'aviso' ? 'Vêm aí as previsões para 2027. Pensa em alguém.' : g.phase === 'fim' ? 'As previsões estão todas abertas.' : faltaParaMeiaNoite() > 0 ? 'As previsões estão fechadas até à meia-noite.' : 'Olha para a TV.'}</p>
}
