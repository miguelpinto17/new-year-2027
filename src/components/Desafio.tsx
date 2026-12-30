import { useMemo, useState } from 'react'
import hipoteses from '../data/hipoteses.json'
import ideias from '../data/ideias.json'
import { MAX_DESAFIO, MAX_PRECO } from '../engine/desafio'
import { JOGOS, TEM_3D } from '../engine/mini'
import type { TipoDuelo } from '../engine/types'
import type { Priv, Pub, PubDesafio } from '../engine/views'
import { useVoltar } from '../lib/app'
import { useTick, vibrar } from '../lib/util'
import type { Act } from './Comuns'
import { HipotesesTelemovel, HipotesesTv } from './Hipoteses'
import { INFO } from './Mini'
import { juntar } from './Votos'

const nomeDe = (pub: Pub) => (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
/** Quem desafia quem, dito em voz alta. */
function chamada(pub: Pub, d: PubDesafio) {
  const nome = nomeDe(pub)
  if (d.quem.includes(d.autor)) return `${nome(d.autor)} desafia ${nome(d.quem.find(x => x !== d.autor)!)}`
  return `${nome(d.autor)} desafia ${juntar(d.quem.map(nome))}`
}
function desfecho(pub: Pub, d: PubDesafio) {
  const nome = nomeDe(pub)
  if (d.quem.length === 1) return d.recusou ? `${nome(d.quem[0])} não quis arriscar` : d.ganha[0] === d.autor ? `${nome(d.quem[0])} não conseguiu` : `${nome(d.quem[0])} conseguiu!`
  return d.ganha.length ? `Ganhou ${nome(d.ganha[0])}!` : 'Empate!'
}
const conta = (d: PubDesafio, v: 0 | 1) => Object.values(d.votos).filter(x => x === v).length

export function DesafioTv({ pub, d }: { pub: Pub; d: PubDesafio }) {
  const nome = nomeDe(pub)
  const pessoa = (id: string) => { const p = pub.players.find(x => x.id === id); return p ? `${p.avatar} ${p.name}` : '' }
  if (d.hip) return <HipotesesTv pub={pub} d={d} />
  const votos = conta(d, 0) + conta(d, 1)
  if (d.fase === 'fim') return (
    <div className="space-y-[3vh]">
      <p className="tv-texto font-semibold">{d.texto}</p>
      <h2 className="duelo-entra titulo text-[clamp(2rem,min(6vw,11vh),7rem)] leading-tight text-amarelo">{desfecho(pub, d)}</h2>
      {votos > 0 && <p className="tv-texto">{d.quem.length === 2 ? `${nome(d.quem[0])} ${conta(d, 0)}, ${nome(d.quem[1])} ${conta(d, 1)}` : `Conseguiu ${conta(d, 0)}, não conseguiu ${conta(d, 1)}`}</p>}
      <p className="regra max-w-full text-[clamp(1.2rem,min(2.6vw,5vh),3.2rem)] [overflow-wrap:anywhere]">{d.paga.length > 1 ? 'Pagam' : 'Paga'} {juntar(d.paga.map(nome))}: {d.preco}</p>
    </div>
  )
  return (
    <div className="space-y-[2.6vh]">
      <h2 key={d.fase} className="duelo-entra frase-m max-w-none! text-amarelo">{d.fase === 'voto' ? (d.quem.length === 2 ? 'Quem ganhou? Votem!' : `${nome(d.quem[0])} conseguiu? Votem!`) : `${chamada(pub, d)}!`}</h2>
      <p className={`${d.texto.length > 55 ? 'frase-m' : 'frase'} [overflow-wrap:anywhere]`}>{d.texto}</p>
      <ul className="flex flex-wrap gap-[1vw]">
        {d.quem.map((id, i) => <li key={id} className={`bloco px-[0.8em] py-[0.3em] font-letreiro text-[clamp(1.2rem,min(2.8vw,5vh),3.4rem)] ${i ? 'bg-ciano' : 'bg-laranja'}`}>{pessoa(id)}</li>)}
      </ul>
      <p className="regra tv-texto max-w-full [overflow-wrap:anywhere]">Preço da derrota: {d.preco}</p>
      {d.fase === 'voto' ? <p className="tv-texto">{d.votaram.length === 1 ? '1 pessoa já votou.' : `${d.votaram.length} pessoas já votaram.`} Votem no telemóvel.</p>
        : d.quem.length === 1 && <p className="tv-texto">Se {nome(d.quem[0])} conseguir, paga {nome(d.autor)}.</p>}
    </div>
  )
}

export function DesafioTelemovel({ pub, d, priv, act }: { pub: Pub; d: PubDesafio; priv: Priv; act: Act }) {
  const nome = nomeDe(pub)
  const jogo = d.quem.includes(priv.id)
  const autor = d.autor === priv.id
  if (d.hip) return <HipotesesTelemovel pub={pub} d={d} priv={priv} act={act} />
  const cabeca = <><h2 className="font-letreiro text-3xl leading-tight text-amarelo">{jogo && !autor ? `${nome(d.autor)} desafia-te!` : chamada(pub, d)}</h2>
    <p className="text-2xl font-semibold leading-snug [overflow-wrap:anywhere]">{d.texto}</p><p className="text-lg [overflow-wrap:anywhere]">Preço da derrota: <strong>{d.preco}</strong></p></>
  if (d.fase === 'fim') return (
    <div className="space-y-5">
      <div role="status" className={`space-y-2 rounded-3xl p-6 text-ameixa ${d.paga.includes(priv.id) ? 'bg-rubi' : d.ganha.includes(priv.id) ? 'bg-lima' : 'bg-amarelo'}`}>
        <h2 className="font-letreiro text-3xl leading-tight">{desfecho(pub, d)}</h2>
        <p className="text-xl font-bold [overflow-wrap:anywhere]">{d.paga.includes(priv.id) ? 'Pagas tu' : `${d.paga.length > 1 ? 'Pagam' : 'Paga'} ${juntar(d.paga.map(nome))}`}: {d.preco}</p>
      </div>
    </div>
  )
  if (d.fase === 'voto') return (
    <div className="space-y-4">
      {cabeca}
      {jogo ? <p className="text-lg">O grupo está a votar. Faz uma cara simpática.</p> : <>
        <div className="grid gap-3">{(d.quem.length === 2 ? d.quem.map(x => `Ganhou ${nome(x)}`) : ['Conseguiu', 'Não conseguiu']).map((t, i) => (
          <button key={t} aria-label={`Julgar: ${t}`} aria-pressed={priv.votoDesafio === i} onClick={() => { vibrar(30); act({ type: 'desafio.voto', playerId: priv.id, v: i as 0 | 1 }) }}
            className={`min-h-24 rounded-3xl border-4 p-3 font-letreiro text-2xl leading-tight text-ameixa ${i ? 'bg-ciano' : 'bg-laranja'} ${priv.votoDesafio === i ? 'border-claro' : 'border-transparent'} ${priv.votoDesafio !== null && priv.votoDesafio !== i ? 'opacity-50' : ''}`}>{t}</button>))}</div>
        <p className="text-suave" role="status">{priv.votoDesafio === null ? 'Votos secretos até ao fim.' : 'Voto feito.'}</p></>}
    </div>
  )
  return (
    <div className="space-y-4">
      {cabeca}
      {autor && <button className="btn btn-amarelo min-h-20 w-full text-xl" onClick={() => act({ type: 'desafio.votar', playerId: priv.id })}>Já acabou, o grupo que vote</button>}
      {jogo && !autor && <button className="btn min-h-14 w-full" onClick={() => act({ type: 'desafio.recusar', playerId: priv.id })}>Não arrisco, pago já</button>}
      {!jogo && !autor && <p className="text-suave">Quando acabar, votas aqui em quem ganhou.</p>}
    </div>
  )
}

const PRECOS = ['2 goles', '3 goles', 'Tirar uma peça de roupa', 'Confessar uma fantasia']
const PRECOS_SECO = ['Tirar uma peça de roupa', 'Confessar uma fantasia', 'Fingir um orgasmo']

/** O formulário fica montado mesmo quando está escondido, para não se perder o que já se escreveu. */
export function Desafiar({ pub, priv, act, pode }: { pub: Pub; priv: Priv; act: Act; pode: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [mini, setMini] = useState(true)
  const [jogo, setJogo] = useState<TipoDuelo | null>(null)
  const [emHip, setHip] = useState(false)
  const hip = emHip && !mini
  const [texto, setTexto] = useState('')
  const [quem, setQuem] = useState<string[]>([])
  const [preco, setPreco] = useState('')
  const [volta, setVolta] = useState(0)
  useTick(1000)
  const livre = useMemo(() => Date.now() + priv.descanso, [priv])
  const falta = Math.ceil((livre - Date.now()) / 1000)
  const vez = useMemo(() => Date.now() + (priv.naFila ?? 0), [priv])
  const naFila = Math.ceil((vez - Date.now()) / 1000)
  const sugestoes = useMemo(() => ((hip ? hipoteses : ideias) as string[]).map(t => ({ t, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, 3), [volta, aberto, hip])
  useVoltar(aberto && pode && pub.desafiar, () => setAberto(false))
  if (!pode || !pub.desafiar || pub.players.length < 2) return null
  if (pub.fila.includes(priv.id)) return <p role="status" className="text-center font-semibold text-amarelo">{naFila > 0 ? `O teu desafio está na fila. Aparece daqui a cerca de ${Math.ceil(naFila / 60)} min.` : 'O teu desafio está na fila. Aparece na próxima pausa.'}</p>
  if (!aberto) return (
    <button className="btn btn-amarelo min-h-14 w-full" disabled={falta > 0 || pub.desafio?.autor === priv.id || pub.duelo?.autor === priv.id} onClick={() => setAberto(true)}>
      {falta > 0 ? `Desafiar daqui a ${falta > 60 ? `${Math.ceil(falta / 60)} min` : `${falta} s`}` : 'Desafia alguém'}</button>
  )
  // num minijogo joga-se no telemóvel: quem não tem o seu ligado não entra
  const existem = quem.filter(id => pub.players.some(p => p.id === id) && !pub.fora.includes(id) && (!mini || pub.online.includes(id)))
  const pronto = (mini ? jogo : texto.trim()) && (hip || preco.trim()) && existem.length > 0
  const escolher = (id: string) => setQuem(existem.includes(id) ? existem.filter(x => x !== id) : [...existem, id].slice(hip ? -1 : -2))
  const modo = (v: boolean) => { if (v !== hip) { setHip(v); setTexto(''); setQuem([]) } }
  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!pronto) return
    vibrar([40, 40, 80])
    act({ type: 'desafio.novo', playerId: priv.id, texto: mini ? '' : texto, quem: existem, preco: hip ? '' : preco, ...(mini ? { mini: jogo! } : hip ? { hip } : {}) })
    setAberto(false); setJogo(null); setTexto(''); setQuem([]); setPreco('')
  }
  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-ameixa" role="dialog" aria-modal="true" aria-label="Desafia alguém">
      <form className="mx-auto max-w-xl space-y-5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]" onSubmit={enviar}>
        <div className="flex items-center justify-between gap-3"><h2 className="font-letreiro text-3xl text-amarelo">Desafia alguém</h2><button type="button" className="btn" onClick={() => setAberto(false)}>Fechar</button></div>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Minijogo ou desafio livre">{[true, false].map(v => (
          <button key={String(v)} type="button" aria-pressed={mini === v} onClick={() => setMini(v)} className={`btn min-h-20 font-letreiro text-xl leading-tight ${mini === v ? 'btn-amarelo' : ''}`}>{v ? 'Minijogo' : 'Desafio livre'}</button>))}</div>
        {mini && <fieldset className="space-y-2"><legend className="text-lg font-semibold">Que jogo?</legend>
          <div className="grid grid-cols-2 gap-2">{JOGOS.map(t => <button key={t} type="button" aria-pressed={jogo === t} onClick={() => setJogo(t)} className={`btn min-h-14 leading-tight ${jogo === t ? 'btn-amarelo' : ''}`}><span>{INFO[t].nome}</span>{TEM_3D.includes(t) && <span className="rounded-md bg-ciano px-1.5 text-sm font-bold text-ameixa">3D</span>}</button>)}</div>
          <p className="min-h-12 text-suave" role="status">{jogo ? INFO[jogo].regra : 'Jogam os dois no telemóvel e a TV mostra tudo.'}</p>
        </fieldset>}
        {!mini && <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de desafio">{[false, true].map(v => (
          <button key={String(v)} type="button" aria-pressed={hip === v} onClick={() => modo(v)} className={`btn min-h-14 leading-tight ${hip === v ? 'btn-amarelo' : ''}`}>{v ? 'Quais são as hipóteses?' : 'Desafio normal'}</button>))}</div>}
        {hip && <p className="text-suave">A outra pessoa escolhe até que número vão. Depois, cada um escolhe um número em segredo: se forem iguais, ela tem de o fazer.</p>}
        {!mini && <div className="space-y-2">
          <label className="block space-y-1"><span className="text-lg font-semibold">{hip ? 'Quais são as hipóteses de…' : 'Desafio'}</span>
            <textarea className="campo min-h-20 resize-none text-lg" rows={2} maxLength={MAX_DESAFIO} autoCapitalize={hip ? 'none' : 'sentences'} placeholder={hip ? '…ligares agora ao teu ex?' : 'O que têm de fazer?'} value={texto} onChange={e => setTexto(e.target.value.replace(/\n/g, ' '))} /></label>
          <div className="flex flex-wrap gap-2">
            {sugestoes.map(({ t }) => <button key={t} type="button" className="rounded-xl bg-botao min-h-11 px-3 py-2 text-left text-sm" onClick={() => setTexto(t)}>{t}</button>)}
            <button type="button" className="min-h-11 px-2 py-2 text-sm font-semibold text-amarelo underline" onClick={() => setVolta(volta + 1)}>Outras ideias</button>
          </div>
        </div>}
        <fieldset className="space-y-2"><legend className="text-lg font-semibold">Quem desafias?</legend>
          {!hip && <p className="text-suave">{mini ? 'Escolhe uma pessoa para jogares contra ela, ou duas para se enfrentarem.' : existem.length === 2 ? 'Um contra o outro. O grupo decide quem ganhou.' : existem.length === 1 ? 'Sem adversário: se conseguir, pagas tu. Escolhe outra pessoa para ser um duelo.' : 'Uma pessoa, ou duas para se enfrentarem.'}</p>}
          <div className="grid grid-cols-2 gap-2">{pub.players.filter(p => p.id !== priv.id).map(p => (
            <button key={p.id} type="button" aria-label={`Desafiar ${p.name}`} aria-pressed={existem.includes(p.id)} onClick={() => escolher(p.id)}
              disabled={pub.fora.includes(p.id) || (mini && !pub.online.includes(p.id))} className={`btn justify-start ${existem.includes(p.id) ? 'btn-amarelo' : ''}`}><span>{p.avatar}</span><span className="truncate">{p.name}</span></button>))}</div>
        </fieldset>
        {!hip && <fieldset className="space-y-2"><legend className="text-lg font-semibold">Preço da derrota</legend>
          <div className="flex flex-wrap gap-2">{(pub.seco ? PRECOS_SECO : PRECOS).map(p => <button key={p} type="button" aria-pressed={preco === p} onClick={() => setPreco(p)} className={`btn ${preco === p ? 'btn-amarelo' : ''}`}>{p}</button>)}</div>
          <input className="campo text-lg" aria-label="Outro preço" maxLength={MAX_PRECO} autoComplete="off" placeholder="Ou escreve outro" value={preco} onChange={e => setPreco(e.target.value)} />
        </fieldset>}
        <button className="btn btn-amarelo min-h-16 w-full text-xl" disabled={!pronto}>{mini && !jogo ? 'Escolhe o jogo' : !mini && !texto.trim() ? 'Escreve o desafio' : !existem.length ? 'Escolhe quem desafias' : !hip && !preco.trim() ? 'Escolhe o preço' : 'Mandar para a TV'}</button>
      </form>
    </div>
  )
}
