import { quizCartas, goles } from '../engine/decks'
import { valorDe } from '../engine/reducer'
import type { Pub, PubQuiz, Priv } from '../engine/views'
import { vibrar } from '../lib/util'
import { Qr, Temporizador, type Act } from './Comuns'
import { juntar } from './Votos'

export const CORES = ['#ffe600', '#00d9ff', '#ff9a1f', '#b6f500']
const NIVEL = ['Fácil', 'Média', 'Difícil']
const sinal = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
const pontos = (n: number) => (n < 0 ? `−${-n}` : String(n))

export function classificacao(pub: Pub, g: PubQuiz) {
  const xs = pub.players.map(p => ({ p, v: g.pontos[p.id] ?? 0 })).sort((a, b) => b.v - a.v)
  return xs.map(x => ({ ...x, lugar: 1 + xs.filter(y => y.v > x.v).length }))
}
const Cabeca = ({ g, d }: { g: PubQuiz; d: number }) => (
  <p className="tv-texto flex flex-wrap items-center gap-x-[1.2em] gap-y-1 font-semibold">
    <span>Pergunta {g.n + 1} de {g.total}</span>
    <span className="rounded-xl bg-ameixa px-[0.7em] py-[0.15em] text-amarelo">{NIVEL[d]}, vale {valorDe(d)}</span>
    {g.phase === 'pergunta' && <span className="text-suave">Errar custa {valorDe(d) / 2}</span>}
  </p>
)

export function QuizTv({ pub, g, room }: { pub: Pub; g: PubQuiz; room: string }) {
  const c = quizCartas[g.index]
  if (g.phase === 'pronto') return (
    <div className="grid items-center gap-[4vw] md:grid-cols-[1fr_auto]">
      <div className="space-y-[3.2vh]">
        <h2 className="frase">{g.total} perguntas, um só sabichão</h2>
        <p className="tv-texto max-w-[50ch]">Cada um responde no seu telemóvel. Quanto mais depressa acertares, mais pontos ganhas. Se errares, perdes pontos. Se não souberes, podes não responder.</p>
        <p className="tv-texto">Começa fácil e acaba difícil: 100, 200 e 300 pontos.</p>
        <p className="tv-texto"><strong className="text-amarelo">{pub.online.length} {pub.online.length === 1 ? 'telemóvel ligado' : 'telemóveis ligados'}</strong></p>
      </div>
      <Qr room={room} papel="jogador" className="w-[min(50vh,80vw)]" />
    </div>
  )
  const tabela = classificacao(pub, g)
  if (g.phase === 'fim') {
    const primeiros = tabela.filter(x => x.lugar === 1)
    const pior = tabela.at(-1)?.v
    const ultimos = tabela.filter(x => x.v === pior)
    const empate = primeiros.length === tabela.length
    return (
      <div className="space-y-[2.6vh]">
        <h2 className="frase-m">{!tabela.length || empate ? 'Empate geral!' : `${juntar(primeiros.map(x => x.p.name))} ${primeiros.length > 1 ? 'ganham' : 'ganha'} o quiz!`}</h2>
        <ol className="painel tv-texto gap-x-[3vw] px-[1.8vw] py-[1.8vh] md:columns-2">
          {tabela.map(({ p, v, lugar }) => (
            <li key={p.id} className={`flex break-inside-avoid items-baseline gap-[0.7em] ${lugar === 1 ? 'text-amarelo' : ''}`}>
              <span className="w-[1.6em] text-right font-letreiro">{lugar}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{p.avatar} {p.name}</span>
              <span className="font-bold tabular-nums">{pontos(v)}</span>
            </li>
          ))}
        </ol>
        {!empate && <p className="regra tv-texto max-w-[64ch]">{pub.seco
          ? `${juntar(primeiros.map(x => x.p.name))} ${primeiros.length > 1 ? 'escolhem' : 'escolhe'} o desafio. ${juntar(ultimos.map(x => x.p.name))} ${ultimos.length > 1 ? 'cumprem-no' : 'cumpre-o'}.`
          : `${juntar(primeiros.map(x => x.p.name))} ${primeiros.length > 1 ? 'distribuem' : 'distribui'} ${goles(3)}. ${juntar(ultimos.map(x => x.p.name))} ${ultimos.length > 1 ? 'bebem' : 'bebe'} ${goles(3)}.`}</p>}
      </div>
    )
  }
  const fim = g.phase === 'resposta'
  return (
    <div className="space-y-[2.4vh]">
      <Cabeca g={g} d={c.d} />
      <p key={g.n} className="vira frase-m">{c.p}</p>
      {g.phase === 'ler'
        ? <p className="tv-texto">Preparem os dedos...</p>
        : <ol className="grid w-full gap-[1.4vh] sm:grid-cols-2 sm:gap-x-[1.6vw]">
            {c.o.map((o, n) => {
              const quem = pub.players.filter(p => g.answers[p.id]?.o === n)
              return (
                <li key={o} className={`bloco tv-texto flex items-center gap-4 px-[1.4vw] py-[1.6vh] font-bold ${fim && n !== c.c ? 'opacity-60' : ''}`} style={{ background: CORES[n] }}>
                  <span className="font-letreiro text-[1.7em] leading-none">{n + 1}</span>
                  <span className="min-w-0 flex-1">{o}
                    {fim && quem.length > 0 && <span className="line-clamp-2 block text-[0.68em] font-medium leading-tight">{juntar(quem.map(p => p.name))}</span>}</span>
                  {fim && n === c.c && <span className="rounded-xl bg-ameixa px-[0.7em] py-[0.2em] text-claro">Certa</span>}
                </li>
              )
            })}
          </ol>}
      {!fim && pub.timer && <Temporizador pub={pub} className="tv-texto w-full" />}
      {g.phase === 'pergunta' && <p className="tv-texto"><strong className="text-amarelo">{g.answered.length} de {Math.max(g.answered.length, pub.online.filter(id => !pub.fora.includes(id)).length || pub.players.length)}</strong> já responderam</p>}
      {fim && tabela.length > 0 && (
        <ol className="painel tv-texto grid grid-cols-5 gap-[1vw] px-[1.4vw] py-[1.4vh]" aria-label="Os cinco primeiros">
          {tabela.slice(0, 5).map(({ p, v, lugar }) => (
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

export function QuizTelemovel({ pub, g, priv, act }: { pub: Pub; g: PubQuiz; priv: Priv; act: Act }) {
  const c = quizCartas[g.index]
  const eu = classificacao(pub, g).find(x => x.p.id === priv.id)
  const placar = eu && <p className="text-lg">Tens <strong className="text-amarelo">{pontos(eu.v)}</strong> pontos e vais em {eu.lugar}.º lugar.</p>
  if (g.phase === 'pronto') return (
    <div className="space-y-5">
      <h2 className="text-2xl font-semibold">Vem aí o quiz</h2>
      <p className="text-lg">Responde depressa e bem. Se errares, perdes pontos. Se não responderes, não perdes nada.</p>
    </div>
  )
  if (g.phase === 'ler') return (
    <div className="space-y-4">
      <p className="font-semibold text-amarelo">Pergunta {g.n + 1}, vale {valorDe(c.d)}</p>
      <h2 className="text-3xl font-semibold leading-snug">{c.p}</h2>
      <p className="text-suave">As respostas aparecem já a seguir.</p>
    </div>
  )
  if (g.phase === 'pergunta') {
    const minha = priv.vote
    return (
      <div className="space-y-4">
        <Temporizador pub={pub} />
        <h2 className="text-xl font-semibold leading-snug">{c.p}</h2>
        <div className="grid gap-3">
          {c.o.map((o, n) => (
            <button key={o} aria-label={`Responder ${o}`} aria-pressed={minha === String(n)} disabled={minha !== null} onClick={() => { vibrar(30); act({ type: 'quiz.answer', playerId: priv.id, o: n }) }}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border-4 px-4 text-left text-xl font-bold text-ameixa ${minha === String(n) ? 'border-claro opacity-100!' : 'border-transparent'}`} style={{ background: CORES[n] }}>
              <span className="font-letreiro text-2xl">{n + 1}</span>{o}
            </button>
          ))}
        </div>
        <p className="text-suave" role="status">{minha !== null ? 'Resposta fechada. Agora faz cara de quem sabe.' : `Errar custa ${valorDe(c.d) / 2} pontos.`}</p>
      </div>
    )
  }
  if (g.phase === 'fim') return (
    <div className="space-y-5">
      <h2 className="font-letreiro text-4xl leading-tight text-amarelo">{eu?.lugar === 1 ? 'Ganhaste!' : `Ficaste em ${eu?.lugar}.º lugar`}</h2>
      <p className="text-lg">Fizeste {pontos(eu?.v ?? 0)} pontos.</p>
    </div>
  )
  const ganho = g.ganhos[priv.id]
  return (
    <div className="space-y-3 text-center" role="status">
      <p className={`rounded-3xl p-6 font-letreiro text-5xl leading-tight text-ameixa ${ganho === undefined ? 'bg-roxo' : ganho > 0 ? 'bg-lima' : 'bg-rubi'}`}>
        {ganho === undefined ? 'Sem resposta' : ganho > 0 ? 'Certo!' : 'Errado!'}<span className="block text-3xl">{ganho === undefined ? 'nem ganhas nem perdes' : sinal(ganho)}</span></p>
      <p className="text-lg">A resposta certa era <strong>{c.o[c.c]}</strong></p>
      {placar}
    </div>
  )
}
