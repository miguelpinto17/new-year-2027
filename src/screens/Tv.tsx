import { useEffect, useRef, useState } from 'react'
import { TODOS } from '../engine/reducer'
import { factoCartas } from '../engine/decks'
import type { GameId } from '../engine/types'
import type { Pub } from '../engine/views'
import { controlos, jogos } from '../lib/jogos'
import { ambienteDe, climaDe } from '../lib/clima'
import { guardarMusicas } from '../lib/guardadas'
import { precarregar3D } from '../lib/precarga'
import { acordarSom, calarMusica, cortarMeta, outraMusica, porAmbiente, porCorrida, porMusica, proximasMusicas, setEfeitos, setSom, somPronto, tocar } from '../lib/sound'
import { faltaParaMeiaNoite, festa, useEcraLigado, useTick } from '../lib/util'
import { paused, PISTA, timeLeft } from '../engine/reducer'
import { MAX_PASSE, MIN_PASSE } from '../net/passe'
import { useHost } from '../net/useHost'
import { Botoes, Efeitos, Grupo, Musica, Opcoes, Qr, type Act } from '../components/Comuns'
import { DeMaoEmMao } from '../components/Segredo'
import { CHEGADA } from '../components/Corrida'
import { MissaoTv } from '../components/Missao'
import { TabelaTv } from '../components/Tabela'
import { RodaTv } from '../components/Roda'
import { DesafioTv } from '../components/Desafio'
import { DueloTv } from '../components/Duelo'
import { JogoTv } from '../components/JogoTv'
import { MeiaNoite, RelogioGrande, RelogioPequeno } from '../components/Relogio'
import { Entradas } from '../components/Festa'
import { ReacoesTv } from '../components/Reacoes'
import { Chao, Focos } from '../components/Pista'

function useSons(pub: Pub) {
  const antes = useRef(pub)
  const tique = useRef(0)
  useEffect(() => { setSom(pub.som) }, [pub.som])
  useEffect(() => { setEfeitos(pub.efeitos) }, [pub.efeitos])
  useEffect(() => {
    const a = antes.current
    antes.current = pub
    const g = pub.game
    const h = a.game
    if (pub.cena?.id !== a.cena?.id) return tocar(!pub.cena ? 'clique' : pub.cena.kind === 'tabela' ? 'vitoria' : 'alarme')
    if (pub.cena && pub.cena !== a.cena) {
      if (pub.cena.fase === a.cena?.fase) { if (pub.cena.kind === 'missao' && a.cena.kind === 'missao' && pub.cena.responderam.length > a.cena.responderam.length) tocar('clique'); return }
      if (pub.cena.fase === 'fim') { tocar('vitoria'); if (pub.cena.kind !== 'missao' || pub.cena.fim === 'ganhou' || pub.cena.fim === 'apanhado') festa(); return }
      return tocar('carta')
    }
    if (pub.desafio?.id !== a.desafio?.id) return tocar(pub.desafio ? 'alarme' : 'clique')
    if (pub.desafio && pub.desafio !== a.desafio) {
      if (pub.desafio.fase === a.desafio?.fase) { if (pub.desafio.votaram.length > a.desafio.votaram.length) tocar('clique'); return }
      if (pub.desafio.fase === 'contagem') return tocar('alarme')
      if (pub.desafio.hip && pub.desafio.fase === 'fim' && !pub.desafio.paga.length) return tocar('errado')
      if (pub.desafio.fase === 'fim') { tocar('vitoria'); festa(); return }
      return tocar('carta')
    }
    if (pub.duelo?.id !== a.duelo?.id) return tocar(pub.duelo ? 'alarme' : 'clique')
    if (pub.duelo && pub.duelo !== a.duelo) {
      if (pub.duelo.fase === a.duelo?.fase) {
        const l = pub.duelo.pen?.lances
        // o som do golo ou da defesa espera que a bola lá chegue
        if (l && l.length > (a.duelo.pen?.lances.length ?? 0)) { setTimeout(() => tocar(l[l.length - 1].golo ? 'certo' : 'errado'), 1700); return }
        return tocar('clique')
      }
      if (pub.duelo.fase === 'fim') { tocar(pub.duelo.vencedor ? 'vitoria' : 'errado'); if (pub.duelo.vencedor) festa(); return }
      return tocar('carta')
    }
    if (pub.screen !== a.screen || pub.vote !== a.vote) return tocar('clique')
    if (g?.kind === 'frases' || h?.kind === 'frases') {
      if (g?.kind === 'frases' && h?.kind === 'frases') { if (g.total > h.total) tocar('clique') } else tocar('carta')
      return
    }
    if (g?.kind === 'previsoes') {
      if (h?.kind !== 'previsoes') return tocar('alarme')
      if (g.phase !== h.phase || g.n !== h.n) tocar(g.phase === 'quem' ? 'certo' : 'carta')
      else if (g.voted.length > h.voted.length || pub.previsoes > a.previsoes) tocar('clique')
      return
    }
    if (!g || !h || g === h) return
    if (g.kind === 'card' && h.kind === 'card') {
      if (g.index !== h.index || g.deck !== h.deck) return tocar('carta')
      if (g.voted.length > h.voted.length) tocar('clique')
      // no Mais Provável, o som vem com os votos a cair
      if (g.revealed && !h.revealed && !(g.deck === 'maisProvavel' && g.voted.length)) tocar(g.deck === 'facto' && !factoCartas[g.index].v ? 'errado' : 'certo')
    } else if (g.kind === 'quiz' && h.kind === 'quiz') {
      if (g.phase === h.phase) { if (g.answered.length > h.answered.length) tocar('clique') }
      else if (g.phase === 'fim') { tocar('vitoria'); festa() }
      else tocar(g.phase === 'resposta' ? 'certo' : 'carta')
    } else if (g.kind === 'conhecer' && h.kind === 'conhecer') {
      if (g.phase === h.phase) { if (g.answered.length > h.answered.length || g.prontos.length > h.prontos.length) tocar('clique') }
      else if (g.phase === 'ronda' || g.phase === 'fim') { tocar('vitoria'); festa() }
      else tocar(g.phase === 'resposta' ? 'certo' : 'carta')
    } else if (g.kind === 'cavalos' && h.kind === 'cavalos') {
      if (g.winner !== null && h.winner === null) setTimeout(() => { cortarMeta(); tocar('vitoria'); festa() }, CHEGADA)
      else if (g.phase === 'corrida' && g.back !== null && g.pos !== h.pos) tocar('passa')
    } else if (g.kind === 'palavras' && h.kind === 'palavras') {
      if (g.phase !== h.phase) {
        if (g.phase === 'fimTurno') tocar('errado')
        else if (g.phase === 'fimRonda' || g.phase === 'fim') { tocar('vitoria'); festa() }
        else tocar('carta')
      } else if (g.got > h.got) tocar('certo')
      else if (g.phase === 'turno') tocar('passa')
    } else if (g.kind === 'impostor' && h.kind === 'impostor') {
      if (g.voted.length > h.voted.length) tocar('clique')
      if (g.phase === 'revelado' && h.phase !== 'revelado') tocar('vitoria')
      else if (g.phase !== h.phase || g.at !== h.at) tocar('carta')
    } else if (g.kind === 'premios' && h.kind === 'premios' && g.n > h.n) { tocar('vitoria'); festa() }
  }, [pub])
  useEffect(() => {
    // enquanto se vê a resposta, o tempo corre sem contagem
    if (!pub.timer || pub.timer.endsAt === null || (pub.game?.kind === 'conhecer' && pub.game.phase !== 'pergunta') || pub.cena?.kind === 'tabela' || pub.duelo?.fechado || pub.duelo?.pen?.fase === 'remate') return
    const t = pub.timer
    const id = setInterval(() => {
      const s = Math.ceil(timeLeft(t, Date.now()) / 1000)
      if (s !== tique.current && s > 0 && s <= 5) tocar('tique')
      tique.current = s
    }, 100)
    return () => clearInterval(id)
  }, [pub.timer])
}

/** Para quem chega a meio da festa saber sempre por onde entrar. */
const Codigo = ({ room }: { room: string }) => <span className="rounded-xl bg-ameixa px-4 py-2 font-semibold">Entra em {location.host}{location.pathname.replace(/\/$/, '')} com o código <strong className="ml-1 text-[1.25em] tracking-widest text-amarelo">{room}</strong></span>

function descarregar(nome: string, texto: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
  a.download = nome
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
function Copia({ room, copia }: { room: string; copia: () => string }) {
  const [feita, setFeita] = useState('')
  const guardar = () => { const h = new Date(), hora = `${String(h.getHours()).padStart(2, '0')}h${String(h.getMinutes()).padStart(2, '0')}`; descarregar(`nye-party-hub-${room}-${hora}.json`, copia()); setFeita(`Cópia das ${hora} guardada nas transferências. Noutro computador, usa “Abrir uma cópia” na página inicial.`) }
  return <div className="tv-mini flex flex-wrap items-center gap-x-4 gap-y-2"><button className="btn min-h-10 px-3 py-1" onClick={guardar}>Guardar cópia do grupo e dos pontos</button><span role="status" className="flex-1 text-suave empty:hidden">{feita}</span></div>
}

/** Salta a música que está a tocar e diz qual é. */
function OutraMusica() {
  const [titulo, setTitulo] = useState('')
  useEffect(() => {
    const f = (e: Event) => setTitulo((e as CustomEvent<string>).detail)
    addEventListener('nye-musica', f)
    return () => removeEventListener('nye-musica', f)
  }, [])
  return <button className="btn min-h-10 px-3 py-1" title={titulo && `A tocar: ${titulo}`} onClick={e => { if (e.detail) e.currentTarget.blur(); outraMusica() }}>Outra música</button>
}

/** Música nos menus e nas esperas; na corrida, o som do hipódromo. */
function useMusica(pub: Pub) {
  const p = useRef(pub)
  p.current = pub
  const agora = useRef(() => {})
  // a luz vermelha tem de se notar logo
  useEffect(() => agora.current(), [pub.game])
  useEffect(() => {
    let antes = '', correu = false, acabou = 0
    const ver = () => {
      if (document.hidden) { antes = ''; porCorrida(null); porAmbiente(null); return calarMusica() }
      const { game: g, cena, duelo, desafio } = p.current, parado = paused(p.current)
      const corrida = g?.kind === 'cavalos' && !cena && !duelo && !desafio && !parado ? g : null
      if (corrida?.phase === 'corrida') { porCorrida(Math.min(1, Math.max(...corrida.pos) / (PISTA - 1)), !correu && corrida.feitos < 3); correu = true; acabou = 0 }
      // depois da última carta ainda correm até à meta
      else if (corrida?.phase === 'fim' && correu) { if (!acabou) { acabou = Date.now(); porCorrida(1) } }
      else { porCorrida(null); if (g?.kind !== 'cavalos' || g.phase === 'apostas') correu = false }
      porAmbiente(ambienteDe(p.current))
      const c = climaDe(p.current, faltaParaMeiaNoite())
      if (acabou && Date.now() - acabou < CHEGADA + 3500) c.toca = false
      const k = `${c.toca}${c.volume.toFixed(2)}${somPronto()}`
      if (k !== antes) { antes = k; porMusica(c) }
    }
    const id = setInterval(ver, 250)
    agora.current = ver
    document.addEventListener('visibilitychange', ver)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', ver); porCorrida(null); porAmbiente(null); calarMusica() }
  }, [])
}

function Lobby({ pub, act, comando, room, copia }: { pub: Pub; act: Act; comando: boolean; room: string; copia: () => string }) {
  return (
    <div className="grid items-center gap-x-[4vw] gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <RelogioGrande className="mx-auto w-[min(62vh,86vw)] text-[clamp(1rem,min(1.7vw,3vh),2rem)]" />
      <div className="space-y-[3vh]">
        <h1 className="titulo text-[clamp(2.6rem,5.2vw,7rem)] leading-none">NYE Party Hub</h1>
        <p className="tv-mini"><Codigo room={room} /></p>
        <div className="painel space-y-[1.8vh] p-[clamp(1.1rem,min(2vw,3vh),2.2rem)]">
          <Grupo pub={pub} act={act} tirar={!comando} />
          <Opcoes pub={pub} act={act} />
          {pub.players.length > 0 && <Copia room={room} copia={copia} />}
        </div>
      </div>
    </div>
  )
}

/** Uma tecla para cada jogo do menu; nenhuma é usada pelos botões. */
const TECLAS = '1234567890qwet'
function Menu({ pub, act }: { pub: Pub; act: Act }) {
  return (
    <div className="-mx-[clamp(1rem,3.2vw,4.5rem)] flex flex-1 flex-col">
      <h1 className={pub.vote ? 'frase-m px-[clamp(1rem,3.2vw,4.5rem)] py-[2vh]' : 'sr-only'}>{pub.vote ? 'Braço no ar: qual destes?' : 'Escolher um jogo'}</h1>
      <ol className="flex flex-1 flex-col">
        {(pub.vote ?? TODOS).map((id: GameId, i) => {
          const j = jogos[id]
          return (
            <li key={id} className="flex flex-1">
              <button onClick={() => act({ type: 'start', id })} style={{ background: j.cor }}
                className="faixa flex min-h-10 w-full items-center gap-[1.6vw] px-[clamp(1rem,3.2vw,4.5rem)] text-left text-ameixa">
                <span className={`flex shrink-0 grow items-center gap-[1.6vw] whitespace-nowrap font-letreiro leading-none ${pub.vote ? 'text-[clamp(1.8rem,min(6vw,12vh),7rem)]' : 'text-[clamp(1.2rem,min(3vw,4.6vh),3.6rem)]'}`}>
                  <span className="w-[1em]">{TECLAS[i].toUpperCase()}</span>{j.nome}
                </span>
                <span className="hidden text-right text-[clamp(0.85rem,min(1.5vw,2.5vh),1.8rem)] font-semibold leading-tight sm:block">{j.desc}{j.telemoveis && ' (com telemóveis)'}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Escreve-se à frente de todos, por isso aparece em pontinhos. */
function Passe({ tem, mudar }: { tem: boolean; mudar: (p: string) => boolean }) {
  const [passe, setPasse] = useState('')
  const [msg, setMsg] = useState('')
  const guardar = (p: string) => { const ok = mudar(p); setMsg(!ok ? `Precisa de ter pelo menos ${MIN_PASSE} letras ou números.` : p ? 'Palavra-passe guardada.' : 'Palavra-passe apagada.'); if (ok) setPasse('') }
  return (
    <form className="painel tv-mini flex flex-wrap items-center gap-x-5 gap-y-2 px-6 py-4" onSubmit={e => { e.preventDefault(); guardar(passe) }}>
      <label htmlFor="passe" className="min-w-64 flex-1"><strong>Jogar e comandar no mesmo telemóvel.</strong> {tem ? 'Já há uma palavra-passe: no telemóvel, toca no teu emoji e escreve-a. Mudá-la ou apagá-la tira o comando a quem o tem.' : 'Escolhe uma palavra-passe. Evita o teu nome: é a primeira coisa que vão tentar.'}</label>
      <input id="passe" type="password" className="campo w-56!" autoComplete="new-password" maxLength={MAX_PASSE} placeholder={tem ? 'Nova palavra-passe' : 'Palavra-passe'} value={passe} onChange={e => { setPasse(e.target.value); setMsg('') }} />
      <button className="btn" disabled={!passe.trim()}>Guardar</button>
      {tem && <button type="button" className="btn" onClick={() => guardar('')}>Apagar</button>}
      <span role="status" className="font-semibold text-amarelo empty:hidden">{msg}</span>
    </form>
  )
}

/** Os códigos só aparecem quando alguém os pede ou quando um jogo precisa deles. */
function Codigos({ room, rede, comando, pub, fechar, temPasse, mudarPasse }: { temPasse: boolean; mudarPasse: (p: string) => boolean; room: string; rede: string; comando: boolean; pub: Pub; fechar: () => void }) {
  return (
    <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-rosa p-6" role="dialog" aria-modal="true" aria-label="Ligar telemóveis">
      <Focos />
      <div className="flex w-full max-w-[1500px] flex-col gap-[3vh]">
        <h2 className="frase-m">Liga o teu telemóvel</h2>
        <div className="grid gap-[3vw] md:grid-cols-2">
          <section className="flex flex-wrap items-center gap-6">
            <Qr room={room} papel="jogador" className="w-[min(40vh,70vw)]" />
            <div className="min-w-48 flex-1 space-y-3">
              <h3 className="titulo text-[clamp(1.6rem,2.6vw,3rem)] leading-none">Para jogar</h3>
              <p className="tv-texto">Todos leem este código e escolhem o seu nome.</p>
              <p className="regra tv-texto" aria-live="polite">{pub.online.length} {pub.online.length === 1 ? 'ligado' : 'ligados'}</p>
            </div>
          </section>
          <section className="flex flex-wrap items-center gap-6">
            <Qr room={room} papel="comando" className="w-[min(40vh,70vw)]" />
            <div className="min-w-48 flex-1 space-y-3">
              <h3 className="titulo text-[clamp(1.6rem,2.6vw,3rem)] leading-none">Para comandar</h3>
              <p className="tv-texto">{temPasse ? 'Lê este código e escreve a palavra-passe no telemóvel.' : 'Primeiro, escolhe uma palavra-passe aqui em baixo. Sem ela, nenhum telemóvel pode comandar.'}</p>
              <p className="regra tv-texto" aria-live="polite">{comando ? 'Comando ligado' : 'Sem comando'}</p>
            </div>
          </section>
        </div>
        <Passe tem={temPasse} mudar={mudarPasse} />
        {rede !== 'ligada' && <p role="status" className="painel tv-texto px-6 py-3">{rede === 'a ligar' ? 'A gerar o código...' : 'Sem ligação aos telemóveis. A tentar de novo; o PC funciona na mesma.'}</p>}
        <button className="btn btn-amarelo tv-texto self-start" autoFocus onClick={fechar}>Fechar</button>
      </div>
    </div>
  )
}

export function Tv() {
  const { copia, pub, act, ver, room, rede, comando, temPasse, mudarPasse } = useHost()
  const [emMao, setEmMao] = useState(false)
  const [quem, setQuem] = useState<string | null>(null)
  const [codigos, setCodigos] = useState(false)
  useEcraLigado()
  // fechar este separador para o jogo de toda a gente: o browser pergunta primeiro
  const haGente = pub.players.length > 0
  useEffect(() => {
    if (!haGente) return
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    addEventListener('beforeunload', f)
    return () => removeEventListener('beforeunload', f)
  }, [haGente])
  useSons(pub)
  useMusica(pub)
  useEffect(() => { const a = guardarMusicas(proximasMusicas), b = precarregar3D(); return () => { a(); b() } }, [])
  useTick(1000)
  const g = pub.game
  const interrompido = !!pub.duelo || !!pub.desafio || !!pub.cena
  const comSegredo = g && !interrompido && ((g.kind === 'palavras' && ['escrever', 'pronto', 'turno'].includes(g.phase)) || (g.kind === 'impostor' && g.phase === 'ver'))
  const aberto = emMao && !!comSegredo

  useEffect(() => {
    const f = () => acordarSom()
    addEventListener('pointerdown', f)
    addEventListener('keydown', f)
    return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f) }
  }, [])
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLInputElement || (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter'))) return
      if (aberto) { if (e.key === 'Escape') { setEmMao(false); setQuem(null) } return }
      if (codigos) { if (e.key === 'Escape' || e.key.toLowerCase() === 'c') setCodigos(false); return }
      const k = e.key === 'Enter' ? ' ' : e.key === 'Escape' && pub.screen === 'game' ? 'm' : e.key.toLowerCase()
      const c = controlos(pub).find(x => x.key === k)
      if (c) { e.preventDefault(); return act(c.action) }
      if (interrompido) return
      if (pub.screen === 'menu' && k.length === 1 && TECLAS.includes(k)) {
        const id = (pub.vote ?? TODOS)[TECLAS.indexOf(k)]
        if (id) act({ type: 'start', id })
      }
      if (k === 'x' && comSegredo) setEmMao(true)
      if (k === 'c') setCodigos(true)
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [pub, act, aberto, comSegredo, codigos])

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip px-[clamp(1rem,3.2vw,4.5rem)]">
      <Focos />
      {pub.screen !== 'lobby' && (
        <header className="tv-mini flex flex-wrap items-center gap-x-8 gap-y-2 py-[2vh]">
          {pub.relogio && <span className="rounded-xl bg-ameixa px-4 py-2"><RelogioPequeno /></span>}
          {pub.agente && !interrompido && <span className="rounded-xl bg-ciano px-4 py-2 font-semibold text-ameixa">Há um agente secreto entre vocês</span>}
          {pub.screen === 'menu' && !interrompido && <Codigo room={room} />}
          <span className="ml-auto font-semibold">{comando && 'Comando ligado'}</span>
          <Musica pub={pub} act={act} />
          <Efeitos pub={pub} act={act} />
          {pub.som && pub.musica > 0 && <OutraMusica />}
          <button className="btn min-h-10 px-3 py-1" aria-pressed={pub.som} onClick={e => { if (e.detail) e.currentTarget.blur(); act({ type: 'set', key: 'som', value: !pub.som }) }}>
            {pub.som ? (somPronto() ? 'Som ligado' : 'Clica para ativar o som') : 'Som desligado'}
          </button>
        </header>
      )}
      <main className={`flex flex-1 flex-col justify-center ${pub.screen === 'menu' && !interrompido ? '' : 'py-[2vh]'}`}>
        {pub.screen === 'lobby' && <Lobby pub={pub} act={act} comando={comando} room={room} copia={copia} />}
        {pub.cena && (pub.cena.kind === 'tabela' ? <TabelaTv pub={pub} t={pub.cena} /> : pub.cena.kind === 'roda' ? <RodaTv pub={pub} r={pub.cena} /> : <MissaoTv pub={pub} c={pub.cena} />)}
        {pub.desafio && <DesafioTv pub={pub} d={pub.desafio} />}
        {pub.duelo && <DueloTv pub={pub} d={pub.duelo} act={act} />}
        {!interrompido && pub.screen === 'menu' && <Menu pub={pub} act={act} />}
        {!interrompido && pub.screen === 'game' && <JogoTv pub={pub} act={act} room={room} />}
      </main>
      <footer className="sticky bottom-0 z-10 -mx-[clamp(1rem,3.2vw,4.5rem)] flex flex-wrap items-center gap-3 px-[clamp(1rem,3.2vw,4.5rem)] py-[3.4vh]">
        <Chao />
        <Botoes pub={pub} act={act} tv />
        {!interrompido && (!g || g.kind === 'card' || g.kind === 'frases' || ('phase' in g && (g.phase === 'apostas' || ((g.kind === 'corda' || g.kind === 'ponte' || g.kind === 'luz') && g.phase === 'pronto')))) && <button className="btn tv-mini" onClick={() => setCodigos(true)}>Ligar telemóveis <kbd className="rounded-md border border-claro/30 px-1.5 py-0.5 font-sans text-sm font-normal text-suave">C</kbd></button>}
        {comSegredo && <button className="btn tv-mini" onClick={() => setEmMao(true)}>Sem telemóvel <kbd className="rounded-md border border-claro/30 px-1.5 py-0.5 font-sans text-sm font-normal text-suave">X</kbd></button>}
        {pub.aviso && <p role="alert" className="tv-mini rounded-xl bg-ameixa px-4 py-2 font-semibold text-amarelo">{pub.aviso}</p>}
      </footer>

      <ReacoesTv />
      <Entradas pub={pub} pode={(pub.screen === 'lobby' || pub.screen === 'menu') && !interrompido && !codigos} />
      {codigos && <Codigos room={room} rede={rede} comando={comando} pub={pub} temPasse={temPasse} mudarPasse={mudarPasse} fechar={() => setCodigos(false)} />}
      {aberto && (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-ameixa p-6" role="dialog" aria-modal="true" aria-label="Jogar sem telemóvel">
          <div className="w-full max-w-xl space-y-5">
            <DeMaoEmMao pub={pub} act={act} ver={quem ? ver(quem) : null} escolhido={quem} aoEscolher={setQuem} />
            <button className="btn w-full" onClick={() => { setEmMao(false); setQuem(null) }}>Voltar ao jogo</button>
          </div>
        </div>
      )}
      <MeiaNoite aoComecar={() => { if (pub.timer?.endsAt) act({ type: 'pause' }) }} previsoes={pub.previsoes} abrir={() => act({ type: 'previsoes' })} />
    </div>
  )
}

