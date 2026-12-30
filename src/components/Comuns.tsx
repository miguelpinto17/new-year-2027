import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { MAX_POR_PESSOA, tamanhos, timeLeft } from '../engine/reducer'
import type { Action, Player, Suit } from '../engine/types'
import type { Pub, PubGame } from '../engine/views'
import { nivelNome } from '../engine/decks'
import { controlos, naipes } from '../lib/jogos'
import { useTick } from '../lib/util'
import type { Papel } from '../net/protocol'

export type Act = (a: Action) => void

export const enderecoSala = (room: string, papel: Papel) => `${location.origin}${location.pathname}?room=${room}#/${papel}`
const soNestePc = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)

export function Qr({ room, papel, className = '' }: { room: string; papel: Papel; className?: string }) {
  return (
    <div className={`painel p-4 text-center ${className}`}>
      <div className="rounded-2xl bg-white p-[6%]">
        <QRCodeSVG value={enderecoSala(room, papel)} size={512} className="h-auto w-full" title={`QR code para entrar como ${papel}`} />
      </div>
      <p className="tv-mini mt-3">Código <strong className="ml-1 text-[1.6em] tracking-widest text-amarelo">{room}</strong></p>
      {soNestePc && <p className="mt-2 text-sm text-rubi">Este endereço só abre neste PC. Para usar telemóveis, abre o site publicado ou o endereço de rede.</p>}
    </div>
  )
}

export function Temporizador({ pub, className = '' }: { pub: Pub; className?: string }) {
  useTick(200)
  if (!pub.timer) return null
  const left = timeLeft(pub.timer, Date.now())
  const s = Math.ceil(left / 1000)
  const parado = pub.timer.endsAt === null
  return (
    <div className={className} role="timer" aria-label={`${s} segundos`}>
      <div className="flex items-center gap-4 rounded-[0.9em] bg-ameixa px-[0.5em] py-[0.25em]">
        <span className={`font-letreiro tabular-nums ${s <= 5 && !parado ? 'text-rubi' : 'text-amarelo'}`} style={{ fontSize: '2.4em', lineHeight: 1, minWidth: '1.4em' }}>{s}</span>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-botao">
          <div className={`h-full rounded-full ${s <= 5 ? 'bg-rubi' : 'bg-amarelo'}`} style={{ width: `${(100 * left) / pub.timer.total}%`, transition: 'width .2s linear' }} />
        </div>
        {parado && <span className="font-semibold text-amarelo">Em pausa</span>}
      </div>
    </div>
  )
}

export function Botoes({ pub, act, tv }: { pub: Pub; act: Act; tv?: boolean }) {
  const lista = controlos(pub)
  // no telemóvel, muitos botões vão a três por linha, para sobrar espaço para o jogo
  const muitos = lista.filter(c => c.tipo !== 'principal').length > 4
  return (
    <div className={tv ? 'tv-mini flex flex-wrap items-center gap-3' : muitos ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-2'}>
      {lista.map(c => (
        <button key={c.key} onClick={e => { if (tv && e.detail) e.currentTarget.blur(); act(c.action) }}
          className={`btn ${c.tipo === 'principal' ? `btn-amarelo ${tv ? '' : 'col-span-full min-h-20 text-2xl'}` : tv ? '' : muitos ? 'min-h-12 px-1.5 text-base' : 'min-h-14 text-lg'}`}>
          {c.label}
          {tv && <kbd className={`rounded-md border px-1.5 py-0.5 font-sans text-sm font-normal ${c.tipo === 'principal' ? 'border-ameixa/50' : 'border-claro/30 text-suave'}`}>{c.tecla}</kbd>}
        </button>
      ))}
    </div>
  )
}

/** tirar: com um telemóvel a comandar, só ele tira pessoas; a TV deixa de mostrar os botões. */
export function Grupo({ pub, act, tirar = true }: { pub: Pub; act: Act; tirar?: boolean }) {
  const [nome, setNome] = useState('')
  const linha = (p: Player) => (
    <li key={p.id} className="flex break-inside-avoid items-center gap-2 min-h-9 py-0.5 lg:py-0">
      <span aria-hidden="true">{p.avatar}</span>
      <span className="min-w-0 flex-1 truncate">{p.name}{pub.online.includes(p.id) && <span className="ml-2 text-sm text-suave">{pub.fora.includes(p.id) ? 'já vem' : 'no telemóvel'}</span>}</span>
      {tirar && pub.fora.includes(p.id) && <button className="btn min-h-9 px-2 py-0 text-sm" aria-label={`${p.name} já voltou`} onClick={() => act({ type: 'player.fora', playerId: p.id, fora: false })}>Já voltou</button>}
      {tirar && <button className="min-h-11 min-w-11 rounded-lg lg:min-h-9 lg:min-w-9 text-xl text-suave hover:text-rubi" onClick={() => act({ type: 'player.remove', id: p.id })} aria-label={`Tirar ${p.name} do grupo`}>×</button>}
    </li>
  )
  return (
    <div className="space-y-4">
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); act({ type: 'player.add', name: nome }); setNome('') }}>
        <label className="sr-only" htmlFor="novo-nome">Nome</label>
        <input id="novo-nome" className="campo" maxLength={16} autoComplete="off" placeholder="Nome de quem vai jogar" value={nome} onChange={e => setNome(e.target.value)} />
        <button className="btn" disabled={!nome.trim()}>Juntar</button>
      </form>
      {pub.players.length === 0
        ? <p className="text-suave">Junta os nomes do grupo.</p>
        : <section>
            <h3 className="mb-1 font-semibold">{pub.players.length === 1 ? '1 pessoa' : `${pub.players.length} pessoas`}</h3>
            <ul className="gap-x-8 sm:columns-2">{pub.players.map(linha)}</ul>
          </section>}
    </div>
  )
}

/** Só existe no telemóvel que comanda. O código da sala e o comando ficam. */
export function ApagarTudo({ act }: { act: Act }) {
  const [certeza, setCerteza] = useState(false)
  if (!certeza) return <button className="btn w-full" onClick={() => setCerteza(true)}>Começar do zero</button>
  return (
    <div className="space-y-3 rounded-3xl bg-botao/60 p-4" role="alert">
      <p className="text-lg font-semibold">Apagar toda a gente, os pontos e as frases?</p>
      <p className="text-suave">Não dá para voltar atrás. A sala e o comando mantêm-se, e cada um volta a escolher o nome.</p>
      <div className="flex flex-wrap gap-3"><button className="btn bg-laranja! text-ameixa" onClick={() => { act({ type: 'zerar' }); setCerteza(false) }}>Apagar tudo</button><button className="btn" onClick={() => setCerteza(false)}>Cancelar</button></div>
    </div>
  )
}

function Interruptor({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: string }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => set(!on)} className="flex min-h-11 items-center gap-3 text-left">
      <span className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${on ? 'border-amarelo bg-amarelo' : 'border-suave bg-botao'}`}>
        <span className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full transition-[left] ${on ? 'left-6 bg-ameixa' : 'left-1 bg-claro'}`} />
      </span>
      {children}
    </button>
  )
}

const VOLUMES = ['desligada', 'baixa', 'normal'] as const
/** Cada toque passa ao volume seguinte. Com o som desligado, a música também se cala. */
export function Musica({ pub, act, className = 'min-h-10 px-3 py-1' }: { pub: Pub; act: Act; className?: string }) {
  return <button className={`btn ${className}`} disabled={!pub.som} onClick={e => { if (e.detail) e.currentTarget.blur(); act({ type: 'musica', v: ((pub.musica + 2) % 3) as 0 | 1 | 2 }) }}>Música {pub.som ? VOLUMES[pub.musica] : 'desligada'}</button>
}

const EFEITOS = ['baixos', 'normais', 'altos'] as const
/** O volume dos efeitos, à parte do da música. */
export function Efeitos({ pub, act, className = 'min-h-10 px-3 py-1' }: { pub: Pub; act: Act; className?: string }) {
  return <button className={`btn ${className}`} disabled={!pub.som} onClick={e => { if (e.detail) e.currentTarget.blur(); act({ type: 'efeitos', v: ((pub.efeitos + 1) % 3) as 0 | 1 | 2 }) }}>Efeitos {pub.som ? EFEITOS[pub.efeitos] : 'desligados'}</button>
}

export function Opcoes({ pub, act }: { pub: Pub; act: Act }) {
  return (
    <div className="flex flex-wrap gap-x-7 gap-y-1">
      <Interruptor on={pub.seco} set={value => act({ type: 'set', key: 'seco', value })}>Sem álcool</Interruptor>
      <Interruptor on={pub.som} set={value => act({ type: 'set', key: 'som', value })}>Som</Interruptor>
      <Musica pub={pub} act={act} />
      <Efeitos pub={pub} act={act} />
      <Interruptor on={pub.relogio} set={value => act({ type: 'set', key: 'relogio', value })}>Mostrar relógio</Interruptor>
      <Interruptor on={pub.duelos} set={value => act({ type: 'set', key: 'duelos', value })}>Duelos surpresa</Interruptor>
      <Interruptor on={pub.desafiar} set={value => act({ type: 'set', key: 'desafiar', value })}>Desafios e missões</Interruptor>
      <Interruptor on={pub.rodas} set={value => act({ type: 'set', key: 'rodas', value })}>Roda dos castigos</Interruptor>
    </div>
  )
}

export function Niveis({ pub, act }: { pub: Pub; act: Act }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Nível do Eu Nunca">
      {(Object.keys(nivelNome) as (keyof typeof nivelNome)[]).map(n => (
        <button key={n} aria-pressed={pub.nivel === n} onClick={() => act({ type: 'nivel', value: n })}
          className={`btn ${pub.nivel === n ? 'btn-amarelo' : ''}`}>{nivelNome[n]}</button>
      ))}
    </div>
  )
}

export function ConfigPalavras({ pub, g, act }: { pub: Pub; g: Extract<PubGame, { kind: 'palavras' }>; act: Act }) {
  const { porPessoa, tamanho } = g
  const set = (p: number, t: number) => act({ type: 'words.config', porPessoa: p, tamanho: t })
  const n = pub.players.length
  const ts = tamanhos(n, tamanho)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="min-w-44 font-semibold">Palavras por pessoa</span>
        <span className="flex items-center gap-3">
          <button className="btn w-12 px-0" aria-label="Menos uma palavra" disabled={porPessoa <= 1} onClick={() => set(porPessoa - 1, tamanho)}>−</button>
          <strong className="min-w-6 text-center text-[1.5em] tabular-nums" aria-live="polite">{porPessoa}</strong>
          <button className="btn w-12 px-0" aria-label="Mais uma palavra" disabled={porPessoa >= MAX_POR_PESSOA} onClick={() => set(porPessoa + 1, tamanho)}>+</button>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label="Pessoas por grupo">
        <span className="min-w-44 font-semibold">Pessoas por grupo</span>
        <span className="flex gap-2">{[2, 3, 4].map(t => (
          <button key={t} aria-pressed={tamanho === t} onClick={() => set(porPessoa, t)} className={`btn w-12 px-0 ${tamanho === t ? 'btn-amarelo' : ''}`}>{t}</button>
        ))}</span>
      </div>
      <p className="text-suave">{n < 4 ? 'São precisas pelo menos 4 pessoas.' : `${n} pessoas: ${ts.length} grupos de ${[...new Set(ts)].join(' ou ')}.`}</p>
    </div>
  )
}

export function Apostas({ pub, g, act }: { pub: Pub; g: Extract<PubGame, { kind: 'cavalos' }>; act: Act }) {
  if (!pub.players.length) return <p className="tv-texto">Sem nomes no grupo: cada um diz a sua aposta em voz alta.</p>
  return (
    <ul className="grid gap-x-10 gap-y-1 lg:grid-cols-2">
      {pub.players.map(p => {
        const b = g.bets[p.id]
        return (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-botao py-0.5">
            <span className="min-w-24 flex-1 truncate font-semibold">{p.avatar} {p.name}</span>
            <span className="flex gap-1">
              {naipes.map((n, i) => (
                <button key={n.nome} aria-label={`${p.name} aposta em ${n.cavalo}, ${n.nome}`} aria-pressed={b?.suit === i}
                  onClick={() => act({ type: 'bet', playerId: p.id, bet: b?.suit === i ? null : { suit: i as Suit, sips: b?.sips ?? 2 } })}
                  className="size-11 rounded-xl border text-2xl leading-none lg:size-9"
                  style={b?.suit === i ? { background: n.cor, color: '#2A0038', borderColor: n.cor } : { color: n.cor, borderColor: '#5A1478' }}>{n.g}</button>
              ))}
            </span>
            <button disabled={!b} className="btn min-w-24 px-2 lg:min-h-9 lg:py-0" aria-label={`Mudar a aposta de ${p.name}`}
              onClick={() => b && act({ type: 'bet', playerId: p.id, bet: { ...b, sips: (b.sips % 5) + 1 } })}>
              {b ? (pub.seco ? 'apostou' : `${b.sips} ${b.sips === 1 ? 'gole' : 'goles'}`) : 'não joga'}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
