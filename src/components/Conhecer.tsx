import { useState } from 'react'
import { goles } from '../engine/decks'
import { conhecerCartas, ERRADA, MAX_RESPOSTA, melhores, pontosJustos, POR_FICHA } from '../engine/conhecer'
import type { Player } from '../engine/types'
import type { Priv, Pub, PubConhecer } from '../engine/views'
import { vibrar } from '../lib/util'
import { Qr, Temporizador, type Act } from './Comuns'
import { CORES } from './Quiz'
import { juntar } from './Votos'

const pontos = (n: number) => (n < 0 ? `−${-n}` : String(n))
const sinal = (n: number) => (n > 0 ? `+${n}` : pontos(n))
const certas = (n: number) => (n === 1 ? '1 certa' : `${n} certas`)
type Linha = { p: Player; v: number; lugar: number }
function ordenar(ps: Player[], valor: (id: string) => number): Linha[] {
  const xs = ps.map(p => ({ p, v: valor(p.id) })).sort((a, b) => b.v - a.v)
  return xs.map(x => ({ ...x, lugar: 1 + xs.filter(y => y.v > x.v).length }))
}
const geral = (pub: Pub, g: PubConhecer) => ordenar(pub.players, id => pontosJustos(g, id))
const daRonda = (pub: Pub, g: PubConhecer) => ordenar(pub.players.filter(p => p.id !== g.ordem[g.at]), id => g.ronda[id] ?? 0)
const pessoa = (pub: Pub, id: string) => pub.players.find(p => p.id === id)
const nomes = (pub: Pub, ids: string[]) => juntar(ids.map(id => pessoa(pub, id)?.name ?? '').filter(Boolean))
/** "Ana, qual é...": a mesma pergunta que a pessoa leu no telemóvel dela. */
const dita = (nome: string, q: number) => { const { p } = conhecerCartas[q]; return `${nome}, ${p[0].toLocaleLowerCase('pt')}${p.slice(1)}` }

function Tabela({ linhas, extra, colunas = 'md:columns-2' }: { linhas: Linha[]; extra?: (id: string) => string; colunas?: string }) {
  return (
    <ol className={`painel tv-texto gap-x-[3vw] px-[1.8vw] py-[1.6vh] leading-snug! ${colunas}`}>
      {linhas.map(({ p, v, lugar }) => (
        <li key={p.id} className={`flex break-inside-avoid items-baseline gap-[0.7em] ${lugar === 1 && v > 0 ? 'text-amarelo' : ''}`}>
          <span className="w-[1.6em] text-right font-letreiro">{lugar}</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{p.avatar} {p.name}</span>
          {extra && <span className="text-[0.8em] text-suave">{extra(p.id)}</span>}
          <span className="min-w-[3em] text-right font-bold tabular-nums">{pontos(v)}</span>
        </li>
      ))}
    </ol>
  )
}

export function ConhecerTv({ pub, g, room }: { pub: Pub; g: PubConhecer; room: string }) {
  if (g.phase === 'escrever') {
    const faltam = pub.players.filter(p => !g.prontos.includes(p.id))
    return (
      <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
        <div className="space-y-[2.6vh]">
          <h2 className="frase">Quem te conhece?</h2>
          <p className="tv-texto max-w-[50ch]">Cada um responde no telemóvel, com sinceridade, a {POR_FICHA} perguntas sobre si. Depois o grupo tenta adivinhar, uma pessoa de cada vez.</p>
          <p className="tv-texto max-w-[54ch]"><strong className="text-amarelo">{g.prontos.length} de {pub.players.length} {g.prontos.length === 1 ? 'pronto' : 'prontos'}.</strong>{faltam.length > 0 && ` ${faltam.length === 1 ? 'Falta' : 'Faltam'}: ${juntar(faltam.map(p => p.name))}`}</p>
          <p className="tv-mini text-suave">Cada ronda dura cerca de 3 minutos. Podem acabar depois de qualquer ronda.</p>
        </div>
        <Qr room={room} papel="jogador" className="w-[min(46vh,80vw)]" />
      </div>
    )
  }
  if (g.phase === 'fim') {
    const tabela = geral(pub, g)
    const max = tabela[0]?.v ?? 0
    const primeiros = tabela.filter(x => x.v === max)
    const ultimos = tabela.filter(x => x.v === tabela.at(-1)!.v)
    const empate = primeiros.length === tabela.length
    const n1 = juntar(primeiros.map(x => x.p.name)), n2 = juntar(ultimos.map(x => x.p.name))
    return (
      <div className="space-y-[2.2vh]">
        <h2 className="frase-m max-w-none!">{empate ? 'Empate geral!' : `${n1} ${primeiros.length > 1 ? 'são' : 'é'} quem melhor conhece este grupo!`}</h2>
        <Tabela linhas={tabela} />
        {!empate && <p className="regra tv-texto max-w-[64ch]">{pub.seco ? `${n1} ${primeiros.length > 1 ? 'escolhem' : 'escolhe'} o desafio. ${n2} ${ultimos.length > 1 ? 'cumprem-no' : 'cumpre-o'}.`
          : `${n1} ${primeiros.length > 1 ? 'distribuem' : 'distribui'} ${goles(3)}. ${n2} ${ultimos.length > 1 ? 'bebem' : 'bebe'} ${goles(3)}.`}</p>}
      </div>
    )
  }
  const alvo = pessoa(pub, g.ordem[g.at])
  if (!alvo) return null
  if (g.phase === 'pessoa') return (
    <div className="space-y-[3vh]">
      <p className="tv-texto font-semibold">Pessoa {g.at + 1} de {g.ordem.length}</p>
      <h2 className="titulo text-[clamp(2.6rem,min(8vw,16vh),9rem)] leading-tight text-amarelo [overflow-wrap:anywhere]">{alvo.avatar} {alvo.name}</h2>
      <p className="frase-m">Quem conhece melhor esta pessoa?</p>
      <p className="tv-texto max-w-[56ch]">{g.total} perguntas. Cada resposta certa vale 100 pontos, mais até 50 pela rapidez. Cada errada tira {-ERRADA}. Se não fizeres ideia, não respondas.</p>
      <p className="tv-texto text-suave">{alvo.name}, cara de póquer: nada de ajudas.</p>
    </div>
  )
  if (g.phase === 'ronda') {
    const quem = melhores(g.ronda)
    const top = geral(pub, g).filter(x => x.lugar <= 3).slice(0, 3)
    return (
      <div className="space-y-[2vh]">
        <h2 className="frase-m max-w-none!">{quem.length ? `${alvo.name}, quem te conhece melhor ${quem.length > 1 ? 'são' : 'é'} ${nomes(pub, quem)}!` : `${alvo.name}, ninguém te conhece!`}</h2>
        <Tabela linhas={daRonda(pub, g)} extra={id => certas(g.acertos[id] ?? 0)} />
        <p className="regra tv-texto max-w-full">{!quem.length ? (pub.seco ? 'Todos fazem um desafio.' : `Bebem todos ${goles(1)}.`) : pub.seco ? `${nomes(pub, quem)} ${quem.length > 1 ? 'escolhem' : 'escolhe'} quem faz um desafio.` : `${nomes(pub, quem)} ${quem.length > 1 ? 'distribuem' : 'distribui'} ${goles(2)}.`}</p>
        {g.at > 0 && <p className="tv-texto"><strong className="text-amarelo">Classificação geral:</strong> {top.map(x => `${x.lugar}. ${x.p.name} (${pontos(x.v)})`).join(', ')}</p>}
      </div>
    )
  }
  const fim = g.phase === 'resposta'
  return (
    <div className="space-y-[2.2vh]">
      <p className="tv-texto flex flex-wrap items-center gap-x-[1.2em] gap-y-1 font-semibold">
        <span className="rounded-xl bg-ameixa px-[0.7em] py-[0.15em] text-amarelo">{alvo.avatar} {alvo.name}</span>
        <span>Pergunta {g.n + 1} de {g.total}</span>
      </p>
      <p key={g.n} className="vira frase-m">{dita(alvo.name, g.q)}</p>
      {g.phase === 'ler' ? <p className="tv-texto">Pensem no que {alvo.name} respondeu...</p>
        : <ol className="grid w-full gap-[1.4vh] sm:grid-cols-2 sm:gap-x-[1.6vw]">
            {g.opcoes.map((o, n) => {
              const quem = Object.keys(g.answers).filter(id => g.answers[id].o === n)
              return (
                <li key={o} className={`bloco tv-texto flex items-center gap-4 px-[1.4vw] py-[1.4vh] font-bold ${fim && n !== g.certa ? 'opacity-60' : ''}`} style={{ background: CORES[n] }}>
                  <span className="font-letreiro text-[1.7em] leading-none">{n + 1}</span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{o}
                    {fim && quem.length > 0 && <span className="line-clamp-2 block text-[0.68em] font-medium leading-tight">{nomes(pub, quem)}</span>}</span>
                  {fim && n === g.certa && <span className="rounded-xl bg-ameixa px-[0.7em] py-[0.2em] text-claro">Certa</span>}
                </li>
              )
            })}
          </ol>}
      {!fim && <Temporizador pub={pub} className="tv-texto w-full" />}
      {g.phase === 'pergunta' && <p className="tv-texto"><strong className="text-amarelo">{g.answered.length} de {Math.max(g.answered.length, pub.online.filter(id => id !== alvo.id && !pub.fora.includes(id)).length || pub.players.length - 1)}</strong> já responderam</p>}
      {fim && (
        <ol className="painel tv-texto grid grid-cols-5 gap-[1vw] px-[1.4vw] py-[1.2vh]" aria-label={"Os cinco primeiros desta ronda"}>
          {daRonda(pub, g).slice(0, 5).map(({ p, v, lugar }) => (
            <li key={p.id} className="min-w-0">
              <span className="block truncate font-semibold">{lugar}. {p.name}</span>
              <span className="text-[1.25em] font-bold leading-tight text-amarelo tabular-nums">{pontos(v)}</span>
              {!!g.ganhos[p.id] && <span className={`ml-2 text-[0.85em] ${g.ganhos[p.id] > 0 ? 'text-lima' : 'text-rubi'}`}>{sinal(g.ganhos[p.id])}</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function Ficha({ priv, act }: { priv: Priv; act: Act }) {
  const ficha = priv.ficha!
  const [mudar, setMudar] = useState<number | null>(null)
  const [outra, setOutra] = useState<string | null>(null)
  const falta = ficha.findIndex(f => f.r === null)
  const i = mudar ?? falta
  if (i < 0) return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Já está tudo. Não mostres a ninguém</h2>
      <ul className="space-y-2">{ficha.map((f, n) => (
        <li key={n} className="flex items-center gap-3 rounded-2xl bg-botao/60 p-3">
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block text-suave">{conhecerCartas[f.q].p}</span><strong>{f.r}</strong></span>
          <button className="btn shrink-0" aria-label={`Mudar a resposta: ${conhecerCartas[f.q].p}`} onClick={() => setMudar(n)}>Mudar</button>
        </li>))}</ul>
    </div>
  )
  const c = conhecerCartas[ficha[i].q]
  const dar = (r: string) => { vibrar(30); act({ type: 'ficha.responder', playerId: priv.id, i, r }); setMudar(null); setOutra(null) }
  return (
    <div className="space-y-4">
      <p className="font-semibold text-amarelo">Pergunta {i + 1} de {ficha.length}, sobre ti</p>
      <h2 className="text-2xl font-semibold leading-snug">{c.p}</h2>
      {outra === null ? <>
        <div className="grid gap-2">{c.o.map(o => (
          <button key={o} aria-label={`Escolher ${o}`} aria-pressed={ficha[i].r === o} className={`btn min-h-12 justify-start text-left text-lg ${ficha[i].r === o ? 'btn-amarelo' : ''}`} onClick={() => dar(o)}>{o}</button>))}</div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn min-h-12" onClick={() => setOutra('')}>Outra resposta</button>
          <button className="btn min-h-12" onClick={() => act({ type: 'ficha.trocar', playerId: priv.id, i })}>Trocar pergunta</button>
        </div>
        <p className="text-suave">Diz a verdade: três destas opções vão servir para enganar o grupo.</p>
      </> : (
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); dar(outra) }}>
          <label className="block space-y-1"><span>Escreve uma resposta curta</span><input className="campo text-lg" autoFocus maxLength={MAX_RESPOSTA} autoComplete="off" value={outra} onChange={e => setOutra(e.target.value)} /></label>
          <button className="btn btn-amarelo min-h-14 w-full text-lg" disabled={!outra.trim()}>Guardar resposta</button>
          <button type="button" className="btn w-full" onClick={() => setOutra(null)}>Voltar às opções</button>
        </form>
      )}
      {mudar !== null && <button className="btn w-full" onClick={() => { setMudar(null); setOutra(null) }}>Deixar como estava</button>}
    </div>
  )
}

export function ConhecerTelemovel({ pub, g, priv, act }: { pub: Pub; g: PubConhecer; priv: Priv; act: Act }) {
  if (g.phase === 'escrever') return priv.ficha ? <Ficha priv={priv} act={act} /> : <p className="text-lg">A preparar as tuas perguntas...</p>
  const alvo = pessoa(pub, g.ordem[g.at])
  const souEu = alvo?.id === priv.id
  if (g.phase === 'fim') {
    const eu = geral(pub, g).find(x => x.p.id === priv.id)
    return (
      <div className="space-y-4">
        <h2 className="font-letreiro text-4xl leading-tight text-amarelo">{eu?.lugar === 1 && eu.v > 0 ? 'Ganhaste!' : `Ficaste em ${eu?.lugar}.º lugar`}</h2>
        <p className="text-lg">Fizeste {pontos(eu?.v ?? 0)} pontos.</p>
        <p className="text-suave">Nas perguntas sobre ti, recebeste a média que fizeste nas outras.</p>
      </div>
    )
  }
  if (!alvo) return null
  if (g.phase === 'ronda') {
    const eu = daRonda(pub, g).find(x => x.p.id === priv.id)
    return (
      <div className="space-y-3">
        <h2 className="font-letreiro text-3xl leading-tight text-amarelo">{souEu ? 'Já sabes quem te conhece' : `Ficaste em ${eu?.lugar}.º lugar nesta ronda`}</h2>
        {!souEu && <p className="text-lg">{certas(g.acertos[priv.id] ?? 0)} em {g.total}, {pontos(eu?.v ?? 0)} pontos.</p>}
      </div>
    )
  }
  if (souEu) return (
    <div className="space-y-4">
      <h2 className="font-letreiro text-4xl leading-tight text-amarelo">Agora és tu!</h2>
      <p className="text-lg">O grupo está a adivinhar as tuas respostas. Não dês pistas.</p>
      {g.phase === 'resposta' && <p className="text-lg" role="status">Acertaram {Object.values(g.answers).filter(a => a.o === g.certa).length} de {Object.keys(g.answers).length}.</p>}
    </div>
  )
  if (g.phase === 'pessoa') return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">{alvo.name}: conheces bem esta pessoa?</h2>
      <p className="text-lg">Cada resposta certa vale 100 pontos, mais até 50 pela rapidez. Cada errada tira {-ERRADA}. Não responder não tira nada.</p>
    </div>
  )
  if (g.phase === 'ler') return (
    <div className="space-y-4">
      <p className="font-semibold text-amarelo">Pergunta {g.n + 1} de {g.total}</p>
      <h2 className="text-3xl font-semibold leading-snug">{dita(alvo.name, g.q)}</h2>
      <p className="text-suave">As opções aparecem já a seguir.</p>
    </div>
  )
  if (g.phase === 'pergunta') return (
    <div className="space-y-4">
      <Temporizador pub={pub} />
      <h2 className="text-xl font-semibold leading-snug">{dita(alvo.name, g.q)}</h2>
      <div className="grid gap-3">
        {g.opcoes.map((o, n) => {
          const minha = priv.vote === String(n)
          return (
            <button key={o} aria-label={`Responder ${o}`} aria-pressed={minha} disabled={priv.vote !== null} onClick={() => { vibrar(30); act({ type: 'quiz.answer', playerId: priv.id, o: n }) }}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border-4 px-4 text-left text-xl font-bold text-ameixa ${minha ? 'border-claro opacity-100!' : 'border-transparent'}`} style={{ background: CORES[n] }}>
              <span className="font-letreiro text-2xl">{n + 1}</span><span className="min-w-0 [overflow-wrap:anywhere]">{o}</span>
            </button>
          )
        })}
      </div>
      <p className="text-suave" role="status">{priv.vote !== null ? 'Resposta fechada.' : `Errar custa ${-ERRADA} pontos.`}</p>
    </div>
  )
  const ganho = g.ganhos[priv.id]
  return (
    <div className="space-y-3 text-center" role="status">
      <p className={`rounded-3xl p-6 font-letreiro text-5xl leading-tight text-ameixa ${ganho === undefined ? 'bg-roxo' : ganho > 0 ? 'bg-lima' : 'bg-rubi'}`}>
        {ganho === undefined ? 'Sem resposta' : ganho > 0 ? 'Certo!' : 'Errado!'}<span className="block text-3xl">{ganho === undefined ? 'nem ganhas nem perdes' : sinal(ganho)}</span></p>
      <p className="text-lg">{alvo.name} respondeu: <strong>{g.certa === null ? '' : g.opcoes[g.certa]}</strong></p>
    </div>
  )
}
