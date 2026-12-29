import { useEffect, useMemo, useState } from 'react'
import ideias from '../data/missoes.json'
import { goles } from '../engine/decks'
import { MAX_MISSAO } from '../engine/missao'
import type { Priv, Pub, PubMissao } from '../engine/views'
import { useVoltar } from '../lib/app'
import { useTick, vibrar } from '../lib/util'
import { Temporizador, type Act } from './Comuns'
import { juntar } from './Votos'

const nomeDe = (pub: Pub) => (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
const minutos = (ms: number) => { const m = Math.ceil(ms / 60_000); return m <= 0 ? 'O tempo acabou.' : m === 1 ? 'Falta menos de 1 minuto.' : `Faltam ${m} minutos.` }

function desfecho(pub: Pub, c: PubMissao): { titulo: string; conta: string } {
  const nome = nomeDe(pub)
  const alvo = nome(c.alvo), autor = nome(c.autor)
  const paga = (quem: string, n: number) => (pub.seco ? `${quem} faz 10 agachamentos.` : `${quem} bebe ${goles(n)}.`)
  if (c.fim === 'recusou') return { titulo: `${alvo} não quis arriscar`, conta: paga(alvo, 2) }
  if (c.fim === 'expirou') return { titulo: `${alvo} não fez a missão a tempo`, conta: paga(alvo, 2) }
  if (c.fim === 'apanhado') {
    const falsos = c.repararam.filter(id => id !== c.por).map(nome)
    return {
      titulo: `Missão falhada: ${c.por ? `quem descobriu foi ${nome(c.por)}` : 'houve quem reparasse'}`,
      conta: `${paga(alvo, 3)}${c.por && falsos.length && !pub.seco ? ` ${juntar(falsos)} ${falsos.length > 1 ? 'erraram e bebem' : 'errou e bebe'} ${goles(1)}.` : ''}`,
    }
  }
  const falsos = c.repararam.map(nome)
  return { titulo: `${alvo} enganou toda a gente!`, conta: `Quem mandou paga: ${paga(autor, 3)}${falsos.length && !pub.seco ? ` ${juntar(falsos)} ${falsos.length > 1 ? 'erraram e bebem' : 'errou e bebe'} ${goles(1)}.` : ''}` }
}

export function MissaoTv({ pub, c }: { pub: Pub; c: PubMissao }) {
  const nome = nomeDe(pub)
  const alvo = pub.players.find(p => p.id === c.alvo)
  if (c.fase === 'fim') {
    const { titulo, conta } = desfecho(pub, c)
    return (
      <div className="space-y-[3vh]">
        <h2 className="duelo-entra frase-m max-w-none! text-amarelo">{titulo}</h2>
        <p className="tv-texto">A missão que {nome(c.autor)} mandou a {nome(c.alvo)}:</p>
        <p className="frase-m max-w-none! [overflow-wrap:anywhere]">{c.texto}</p>
        <p className="regra tv-texto max-w-full">{conta}</p>
      </div>
    )
  }
  return (
    <div className="space-y-[3vh]">
      <h2 className="duelo-entra titulo text-[clamp(2.2rem,min(6.4vw,12vh),7.4rem)] leading-none text-amarelo">Missão secreta!</h2>
      <p className="frase-m max-w-none! [overflow-wrap:anywhere]">{c.fase === 'reparou' ? `${alvo?.avatar} ${alvo?.name} acabou de cumprir uma. Alguém reparou?` : `${juntar(c.repararam.map(nome))}: o que foi?`}</p>
      {c.fase === 'reparou' ? <>
        <Temporizador pub={pub} className="tv-texto w-full max-w-3xl" />
        <p className="tv-texto">Respondam no telemóvel. {c.responderam.length === 1 ? '1 pessoa já respondeu.' : `${c.responderam.length} pessoas já responderam.`} Quem disser que reparou vai ter de o provar.</p>
      </> : <p className="tv-texto max-w-[52ch]">Digam em voz alta o que acham que {alvo?.name} fez. Quem mandou a missão decide, no telemóvel, se alguém acertou.</p>}
    </div>
  )
}

export function MissaoTelemovel({ pub, c, priv, act }: { pub: Pub; c: PubMissao; priv: Priv; act: Act }) {
  const nome = nomeDe(pub)
  const minha = priv.missaoNaTv
  if (c.fase === 'fim') {
    const { titulo, conta } = desfecho(pub, c)
    return <div role="status" className="space-y-3 rounded-3xl bg-amarelo p-6 text-ameixa"><h2 className="font-letreiro text-3xl leading-tight">{titulo}</h2><p className="text-lg [overflow-wrap:anywhere]">{c.texto}</p><p className="text-lg font-bold">{conta}</p></div>
  }
  const texto = minha && <p className="rounded-2xl bg-botao/60 p-4 text-lg [overflow-wrap:anywhere]">{c.fase === 'dizer' && minha.souAutor ? 'A missão era: ' : ''}<strong>{minha.texto}</strong></p>
  if (c.fase === 'dizer') return minha?.souAutor ? (
    <div className="space-y-4">
      <h2 className="font-letreiro text-3xl leading-tight text-amarelo">Quem acertou?</h2>
      {texto}
      <p className="text-suave">Ouve o que dizem e escolhe. A TV mostra a missão a seguir, por isso não vale a pena mentir.</p>
      <div className="grid gap-2">{c.repararam.map(id => <button key={id} className="btn min-h-14 text-lg" onClick={() => act({ type: 'missao.julgar', playerId: priv.id, quem: id })}>Acertou {nome(id)}</button>)}
        <button className="btn btn-amarelo min-h-14 text-lg" onClick={() => act({ type: 'missao.julgar', playerId: priv.id, quem: null })}>Ninguém acertou</button></div>
    </div>
  ) : (
    <div className="space-y-4"><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{c.repararam.includes(priv.id) ? 'Diz em voz alta o que viste' : 'Ouve as acusações'}</h2>{texto}<p className="text-lg">Quem mandou a missão decide se alguém acertou.</p></div>
  )
  if (minha) return <div className="space-y-4"><Temporizador pub={pub} /><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{minha.souAutor ? 'A tua missão está na TV' : 'Cara de póquer!'}</h2>{texto}<p className="text-lg">{minha.souAutor ? 'Não te denuncies. O grupo está a dizer se reparou.' : 'Se ninguém reparou, ganhas.'}</p></div>
  return (
    <div className="space-y-4">
      <Temporizador pub={pub} />
      <h2 className="font-letreiro text-3xl leading-tight text-amarelo">{nome(c.alvo)} cumpriu uma missão secreta. Reparaste?</h2>
      <div className="grid gap-3">{([1, 0] as const).map(v => (
        <button key={v} aria-label={`Missão: ${v ? 'reparei' : 'não reparei'}`} aria-pressed={priv.reparei === v} onClick={() => { vibrar(30); act({ type: 'missao.reparei', playerId: priv.id, v }) }}
          className={`min-h-28 rounded-3xl border-4 p-3 font-letreiro text-2xl leading-tight text-ameixa ${v ? 'bg-lima' : 'bg-laranja'} ${priv.reparei === v ? 'border-claro' : 'border-transparent'} ${priv.reparei !== null && priv.reparei !== v ? 'opacity-50' : ''}`}>{v ? 'Reparei!' : 'Não dei por nada'}</button>))}</div>
      <p className="text-suave">Se disseres que reparaste, vais ter de explicar o quê. Se errares, pagas.</p>
    </div>
  )
}

/** As que me mandaram. Ficam fechadas, para ninguém as ler por cima do ombro. */
export function MissoesRecebidas({ pub, priv, act }: { pub: Pub; priv: Priv; act: Act }) {
  const [aberta, setAberta] = useState(false)
  const nome = nomeDe(pub)
  const n = priv.missoes.length
  useTick(10_000)
  const agora = useMemo(() => Date.now(), [priv])
  useEffect(() => { if (n) vibrar([60, 40, 60, 40, 160]) }, [n])
  if (!n) return null
  if (!aberta) return <button className="btn mb-5 min-h-14 w-full border-4 border-ciano text-lg" onClick={() => setAberta(true)}>{n === 1 ? 'Tens uma missão secreta' : `Tens ${n} missões secretas`}</button>
  return (
    <section className="mb-5 space-y-4 rounded-3xl border-4 border-ciano p-4" aria-label="Missões secretas">
      {priv.missoes.map(m => (
        <div key={m.id} className="space-y-3">
          <p className="text-suave">{nome(m.autor)} mandou-te uma missão. Ninguém pode reparar.</p>
          <p className="text-2xl font-semibold leading-snug [overflow-wrap:anywhere]">{m.texto}</p>
          {m.feita ? <p role="status" className="font-semibold text-amarelo">Já está. Aparece na TV na próxima pausa.</p> : <>
            <p className="text-suave">{minutos(m.falta - (Date.now() - agora))} Se ninguém reparar, paga {nome(m.autor)}.</p>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-amarelo min-h-14" onClick={() => act({ type: 'missao.feita', playerId: priv.id, id: m.id })}>Já fiz</button>
              <button className="btn min-h-14" onClick={() => act({ type: 'missao.recusar', playerId: priv.id, id: m.id })}>Não faço, pago já</button>
            </div></>}
        </div>))}
      <button className="btn w-full" onClick={() => setAberta(false)}>Esconder</button>
    </section>
  )
}

export function MandarMissao({ pub, priv, act }: { pub: Pub; priv: Priv; act: Act }) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [alvo, setAlvo] = useState<string | null>(null)
  const [volta, setVolta] = useState(0)
  const nome = nomeDe(pub)
  const sugestoes = useMemo(() => (ideias as string[]).map(t => ({ t, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, 3), [volta, aberto])
  useVoltar(aberto, () => setAberto(false))
  if (!pub.desafiar || pub.players.length < 3) return null
  if (!aberto) return <button className="btn min-h-14 w-full" onClick={() => setAberto(true)}>Missão secreta</button>
  const e = priv.enviada
  const existe = alvo && pub.players.some(p => p.id === alvo) && !pub.cheios.includes(alvo) ? alvo : null
  const enviar = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!existe || texto.trim().length < 3) return
    vibrar([40, 40, 80])
    act({ type: 'missao.nova', playerId: priv.id, alvo: existe, texto })
    setAberto(false); setTexto(''); setAlvo(null)
  }
  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-ameixa" role="dialog" aria-modal="true" aria-label="Mandar uma missão secreta">
      <form className="mx-auto max-w-xl space-y-5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]" onSubmit={enviar}>
        <div className="flex items-center justify-between gap-3"><h2 className="font-letreiro text-3xl leading-tight text-amarelo">Missão secreta</h2><button type="button" className="btn" onClick={() => setAberto(false)}>Fechar</button></div>
        {e ? <div className="space-y-4">
          <p className="text-lg">Mandaste uma missão a {nome(e.alvo)}. Só podes mandar outra quando esta acabar.</p>
          <p className="rounded-2xl bg-botao/60 p-4 text-lg font-semibold [overflow-wrap:anywhere]">{e.texto}</p>
          {e.feita ? <p className="text-suave">Já houve resposta. Aparece na TV na próxima pausa.</p>
            : <button type="button" className="btn w-full" onClick={() => act({ type: 'missao.tirar', playerId: priv.id, id: e.id })}>Retirar a missão</button>}
        </div> : <>
          <p className="text-suave">Só a pessoa que escolheres a vai ver. Tem 20 minutos para a cumprir sem ninguém reparar. Se conseguir, pagas tu.</p>
          <div className="space-y-2">
            <label className="block space-y-1"><span className="text-lg font-semibold">Missão</span>
              <textarea className="campo min-h-20 resize-none text-lg" rows={2} maxLength={MAX_MISSAO} placeholder="O que tem de fazer às escondidas?" value={texto} onChange={x => setTexto(x.target.value.replace(/\n/g, ' '))} /></label>
            <div className="flex flex-wrap gap-2">
              {sugestoes.map(({ t }) => <button key={t} type="button" className="rounded-xl bg-botao min-h-11 px-3 py-2 text-left text-sm" onClick={() => setTexto(t)}>{t}</button>)}
              <button type="button" className="min-h-11 px-2 py-2 text-sm font-semibold text-amarelo underline" onClick={() => setVolta(volta + 1)}>Outras ideias</button>
            </div>
          </div>
          <fieldset className="space-y-2"><legend className="text-lg font-semibold">Para quem?</legend>
            <div className="grid grid-cols-2 gap-2">{pub.players.filter(p => p.id !== priv.id).map(p => (
              <button key={p.id} type="button" disabled={pub.cheios.includes(p.id)} aria-label={`Mandar a missão a ${p.name}`} aria-pressed={existe === p.id} onClick={() => setAlvo(p.id)}
                className={`btn justify-start ${existe === p.id ? 'btn-amarelo' : ''}`}><span>{p.avatar}</span><span className="truncate">{p.name}</span></button>))}</div>
          </fieldset>
          <button className="btn btn-amarelo min-h-16 w-full text-xl" disabled={!existe || texto.trim().length < 3}>{texto.trim().length < 3 ? 'Escreve a missão' : !existe ? 'Escolhe a pessoa' : 'Mandar em segredo'}</button>
        </>}
      </form>
    </div>
  )
}
