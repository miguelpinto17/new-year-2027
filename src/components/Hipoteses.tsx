import { useState } from 'react'
import { MAX_LIMITE, MIN_LIMITE } from '../engine/desafio'
import type { Priv, Pub, PubDesafio } from '../engine/views'
import { vibrar } from '../lib/util'
import type { Act } from './Comuns'

const nomeDe = (pub: Pub) => (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
const frase = (d: PubDesafio) => `Quais são as hipóteses de ${d.texto}?`
const iguais = (d: PubDesafio) => d.paga.length > 0

export function HipotesesTv({ pub, d }: { pub: Pub; d: PubDesafio }) {
  const nome = nomeDe(pub)
  const h = d.hip!
  const alvo = d.quem[0]
  if (d.recusou) return (
    <div className="space-y-[3vh]">
      <p className="tv-texto font-semibold [overflow-wrap:anywhere]">{nome(d.autor)}: {frase(d)}</p>
      <h2 className="duelo-entra titulo text-[clamp(2rem,min(6vw,11vh),7rem)] leading-tight text-amarelo">{nome(alvo)} não quis arriscar</h2>
      <p className="regra tv-texto max-w-full">{nome(alvo)} {pub.seco ? 'confessa uma vergonha' : 'bebe 2 goles'}.</p>
    </div>
  )
  return (
    <div className="space-y-[2.6vh]">
      <p className="tv-texto font-semibold">{nome(d.autor)} pergunta a {nome(alvo)}:</p>
      <h2 className={`${d.fase === 'limite' && d.texto.length <= 45 ? 'frase' : 'frase-m'} [overflow-wrap:anywhere] text-amarelo`}>{frase(d)}</h2>
      {d.fase === 'limite' ? <p className="regra tv-texto max-w-full">{nome(alvo)} escolhe no telemóvel até que número vai.</p> : <>
        <ul className="grid grid-cols-2 gap-[2vw]">
          {[d.autor, alvo].map((id, i) => {
            const n = h.nums[id]
            const pronto = d.votaram.includes(id)
            return (
              <li key={id} className={`bloco px-[0.8em] py-[0.4em] text-center text-[clamp(1.2rem,min(2.4vw,4.4vh),3rem)] ${i ? 'bg-ciano' : 'bg-laranja'}`}>
                <p className="truncate font-letreiro">{nome(id)}</p>
                <p key={`${d.fase}-${n}`} className={`font-letreiro text-[clamp(3rem,min(12vw,16vh),13rem)] leading-none ${d.fase === 'fim' ? 'duelo-entra' : ''}`}>{n ?? '?'}</p>
                {d.fase === 'numeros' && <p className="font-semibold">{pronto ? 'Já escolheu' : 'A escolher…'}</p>}
              </li>)
          })}
        </ul>
        {d.fase === 'fim'
          ? <p role="status" className="duelo-entra font-letreiro text-[clamp(1.6rem,min(4vw,7vh),5rem)] leading-tight text-amarelo">{iguais(d) ? `Iguais! ${nome(alvo)} tem de o fazer!` : `Diferentes. ${nome(alvo)} safa-se!`}</p>
          : <p className="tv-texto">{d.fase === 'contagem' ? 'Já escolheram os dois. Serão iguais?' : `Cada um escolhe em segredo um número de 1 a ${h.limite}.`}</p>}
      </>}
    </div>
  )
}

/** Um número escrito à mão, entre min e max. */
function Numero({ min, max, botao, enviar }: { min: number; max: number; botao: (n: number | null) => string; enviar: (n: number) => void }) {
  const [v, setV] = useState('')
  const n = Number(v)
  const vale = v !== '' && n >= min && n <= max
  return (
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (vale) { vibrar(40); enviar(n) } }}>
      <input className="campo text-center font-letreiro text-4xl" inputMode="numeric" autoComplete="off" aria-label={`Número de ${min} a ${max}`} placeholder={`${min} a ${max}`}
        value={v} onChange={e => setV(e.target.value.replace(/\D/g, '').slice(0, 3))} />
      {v !== '' && !vale && <p role="alert" className="font-semibold text-amarelo">Tem de ser de {min} a {max}.</p>}
      <button className="btn btn-amarelo min-h-16 w-full text-xl" disabled={!vale}>{botao(vale ? n : null)}</button>
    </form>
  )
}

export function HipotesesTelemovel({ pub, d, priv, act }: { pub: Pub; d: PubDesafio; priv: Priv; act: Act }) {
  const nome = nomeDe(pub)
  const h = d.hip!
  const alvo = d.quem[0]
  const souAlvo = priv.id === alvo
  const jogo = souAlvo || priv.id === d.autor
  const limite = (n: number) => act({ type: 'desafio.limite', playerId: priv.id, n })
  const cabeca = <><h2 className="font-letreiro text-2xl leading-tight text-amarelo">{nome(d.autor)} pergunta{souAlvo ? '-te' : ` a ${nome(alvo)}`}:</h2>
    <p className="text-2xl font-semibold leading-snug [overflow-wrap:anywhere]">{frase(d)}</p></>
  if (d.fase === 'fim') return (
    <div role="status" className={`space-y-2 rounded-3xl p-6 text-ameixa ${!souAlvo ? 'bg-amarelo' : iguais(d) ? 'bg-rubi' : 'bg-lima'}`}>
      <h2 className="font-letreiro text-3xl leading-tight">{d.recusou ? (souAlvo ? 'Não quiseste arriscar' : `${nome(alvo)} não quis arriscar`)
        : iguais(d) ? (souAlvo ? 'Iguais! Tens de o fazer!' : `Iguais! ${nome(alvo)} tem de o fazer!`) : souAlvo ? 'Safaste-te!' : `${nome(alvo)} safa-se!`}</h2>
      <p className="text-xl font-bold [overflow-wrap:anywhere]">{d.recusou ? `${souAlvo ? (pub.seco ? 'Confessas' : 'Bebes') : pub.seco ? 'Confessa' : 'Bebe'} ${pub.seco ? 'uma vergonha' : '2 goles'}.` : `${nome(d.autor)}: ${h.nums[d.autor]}. ${nome(alvo)}: ${h.nums[alvo]}.`}</p>
      {!d.recusou && iguais(d) && <p className="text-lg [overflow-wrap:anywhere]">{frase(d)}</p>}
    </div>
  )
  if (d.fase === 'limite') return (
    <div className="space-y-4">
      {cabeca}
      {souAlvo ? <>
        <p className="text-lg">Até que número vão? Quanto maior, mais difícil é calhar o mesmo.</p>
        <div className="grid grid-cols-4 gap-2">{[10, 20, 50, 100].map(n => <button key={n} type="button" aria-label={`De 1 a ${n}`} className="btn min-h-16 text-xl" onClick={() => { vibrar(40); limite(n) }}>{n}</button>)}</div>
        <Numero min={MIN_LIMITE} max={MAX_LIMITE} botao={n => (n ? `De 1 a ${n}` : 'Ou escreve outro')} enviar={limite} />
        <button className="btn min-h-14 w-full" onClick={() => act({ type: 'desafio.recusar', playerId: priv.id })}>Não arrisco, {pub.seco ? 'confesso uma vergonha' : 'bebo 2 goles'}</button>
      </> : <p className="text-lg">{nome(alvo)} está a escolher até que número vão.</p>}
    </div>
  )
  return (
    <div className="space-y-4">
      {cabeca}
      <p className="text-lg">De 1 a <strong>{h.limite}</strong>. Se saírem iguais, {souAlvo ? 'tens' : `${nome(alvo)} tem`} de o fazer.</p>
      {!jogo ? <p className="text-suave">Olha para a TV: os números aparecem ao mesmo tempo.</p>
        : priv.meuNumero !== null ? <p role="status" className="text-xl font-semibold text-amarelo">Escolheste o {priv.meuNumero}. Não digas a ninguém.</p>
        : <Numero min={1} max={h.limite!} botao={n => (n ? `Fico com o ${n}` : 'Escolhe o teu número')} enviar={n => act({ type: 'desafio.numero', playerId: priv.id, n })} />}
    </div>
  )
}
