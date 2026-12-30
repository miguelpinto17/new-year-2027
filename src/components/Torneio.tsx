import { ALVOS, empatados, JOGOS_TORNEIO, podioTorneio } from '../engine/torneio'
import type { TipoTorneio, TorneioGame } from '../engine/types'
import type { Priv, Pub } from '../engine/views'
import { jogos } from '../lib/jogos'
import type { Act } from './Comuns'
import { Festa3D } from './Festa'
import { juntar } from './Votos'

const TIPOS: Record<TipoTorneio, string> = { rapidos: 'Só jogos rápidos', todos: 'Com quiz e Impostor' }
const vitorias = (n: number) => (n === 1 ? '1 vitória' : `${n} vitórias`)

export function ConfigTorneio({ g, act }: { g: TorneioGame; act: Act }) {
  const por = (alvo: number, tipo: TipoTorneio) => act({ type: 'torneio.config', alvo, tipo })
  return (
    <div className="space-y-4">
      <div className="space-y-2" role="group" aria-label="Vitórias para ganhar o torneio">
        <p className="font-semibold">Ganha quem chegar primeiro a</p>
        <div className="flex flex-wrap items-center gap-2">{ALVOS.map(n => <button key={n} aria-pressed={g.alvo === n} onClick={() => por(n, g.tipo)} className={`btn w-14 px-0 text-[1.2em] ${g.alvo === n ? 'btn-amarelo' : ''}`}>{n}</button>)}<span className="font-semibold">vitórias</span></div>
      </div>
      <div className="space-y-2" role="group" aria-label="Jogos do torneio">
        <p className="font-semibold">Jogos</p>
        <div className="flex flex-wrap gap-2">{(Object.keys(TIPOS) as TipoTorneio[]).map(t => <button key={t} aria-pressed={g.tipo === t} onClick={() => por(g.alvo, t)} className={`btn ${g.tipo === t ? 'btn-amarelo' : ''}`}>{TIPOS[t]}</button>)}</div>
        <p className="text-suave">{juntar(JOGOS_TORNEIO[g.tipo].map(id => jogos[id].nome.replace(', Luz Vermelha', '')))}.</p>
      </div>
    </div>
  )
}

export function TorneioTv({ pub, g, act }: { pub: Pub; g: TorneioGame; act: Act }) {
  const t = pub.torneio
  const nome = (id: string) => pub.players.find(p => p.id === id)?.name ?? ''
  if (g.phase === 'preparar' || !t) return (
    <div className="space-y-[2.6vh]">
      <h2 className="titulo text-[clamp(2.4rem,min(7vw,13vh),8rem)] leading-none text-amarelo">Torneio</h2>
      <p className="tv-texto max-w-[60ch]">Jogos diferentes, um a seguir ao outro. Quem ganha um jogo soma uma vitória e, nos jogos de equipas, somam todos os que ganharam.</p>
      <div className="painel tv-texto w-fit max-w-full px-[1.6vw] py-[2.2vh]"><ConfigTorneio g={g} act={act} /></div>
    </div>
  )
  if (g.phase === 'fim') {
    const lugares = podioTorneio(pub, t)
    return (
      <div className="flex flex-1 flex-col gap-[1.6vh]">
        <Festa3D pub={pub} lugares={lugares} resto coroa className="fixed inset-0 -z-10" />
        <h2 className="duelo-entra titulo text-[clamp(2.2rem,min(6vw,11vh),7rem)] leading-none text-amarelo">{juntar(lugares[0].map(nome))} ganha o torneio!</h2>
        <p className="regra tv-texto">{vitorias(t.vitorias[lugares[0][0]])} em {t.n} {t.n === 1 ? 'jogo' : 'jogos'}. {pub.seco ? 'O resto do grupo faz uma vénia.' : 'Bebem todos os outros.'}</p>
      </div>
    )
  }
  const linhas = pub.players.map(p => ({ p, n: t.vitorias[p.id] ?? 0 })).sort((a, b) => b.n - a.n)
  const max = linhas[0]?.n ?? 0
  const empate = empatados(t)
  const colunas = linhas.length > 12 ? 3 : linhas.length > 6 ? 2 : 1
  return (
    <div className="space-y-[2.2vh]">
      <p className="tv-texto font-semibold">{t.n ? `Torneio, depois de ${t.n} ${t.n === 1 ? 'jogo' : 'jogos'}` : 'Torneio'}. Ganha quem chegar primeiro a {t.alvo} vitórias.</p>
      {t.ultimo && <h2 className="frase-m max-w-none!">{!t.ultimo.ganhou.length ? `${jogos[t.ultimo.jogo].nome}: ninguém ganhou` : `${t.ultimo.ganhou.length > 1 ? 'Mais uma vitória para' : 'Vitória de'} ${juntar(t.ultimo.ganhou.map(nome))}`}</h2>}
      <ol className="grid gap-x-[1.6vw] gap-y-[1vh]" style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${Math.ceil(linhas.length / colunas)}, auto)`, gridAutoFlow: 'column' }}>
        {linhas.map(({ p, n }) => (
          <li key={p.id} className={`flex items-center gap-[0.5em] rounded-2xl px-[0.8em] py-[0.3em] text-[clamp(1rem,min(1.8vw,3.2vh),2.2rem)] ${n && n === max ? 'bg-amarelo text-ameixa' : 'bg-ameixa'}`}>
            <span className="shrink-0">{p.avatar}</span><span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
            <span className="flex shrink-0 gap-[0.22em]" role="img" aria-label={vitorias(n)}>{Array.from({ length: Math.max(t.alvo, n) }, (_, i) => <span key={i} className={`size-[0.8em] rounded-full border-[0.13em] border-current ${i < n ? 'bg-current' : 'opacity-45'}`} />)}</span>
          </li>))}
      </ol>
      <p className="regra tv-texto">{empate.length ? 'Desempate' : t.n ? 'A seguir' : 'Para começar'}: {jogos[t.proximo].nome}{empate.length > 0 && `. Jogam todos, mas só ${empate.length > 4 ? `contam os ${empate.length} da frente` : `contam ${juntar(empate.map(nome))}`}`}</p>
    </div>
  )
}

export function TorneioTelemovel({ pub, g, priv }: { pub: Pub; g: TorneioGame; priv: Priv }) {
  const t = pub.torneio
  if (g.phase === 'preparar' || !t) return <h2 className="text-2xl font-semibold">Vai começar um torneio. Vê as regras na TV</h2>
  const n = t.vitorias[priv.id] ?? 0
  if (g.phase === 'fim') { const eu = podioTorneio(pub, t)[0]?.includes(priv.id); return <div role="status" className={`vira space-y-2 rounded-3xl p-6 text-ameixa ${eu ? 'bg-amarelo' : 'bg-roxo'}`}><h2 className="font-letreiro text-4xl leading-tight">{eu ? 'Ganhaste o torneio!' : 'Acabou o torneio'}</h2><p className="text-xl font-semibold">Fizeste {vitorias(n)}.</p></div> }
  return (
    <div role="status" className="space-y-3 rounded-3xl bg-roxo p-6 text-ameixa">
      <h2 className="font-letreiro text-4xl leading-tight">{n ? vitorias(n) : 'Ainda sem vitórias'}</h2>
      <p className="text-lg font-semibold">{t.ultimo?.ganhou.includes(priv.id) ? 'Ganhaste o último jogo. ' : ''}{empatados(t).length ? (n >= t.alvo ? 'Estás no desempate!' : 'Falta só o desempate.') : t.alvo - n === 1 ? 'Só te falta uma!' : `Faltam-te ${t.alvo - n}.`}</p>
      <p>A seguir: {jogos[t.proximo].nome}.</p>
    </div>
  )
}
