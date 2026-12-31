import { porSimples } from '../lib/simples'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { TODOS } from '../engine/reducer'
import { factoCartas, istoCartas, textoEuNunca, textoProvavel } from '../engine/decks'
import { jogoDe, useCor } from '../components/Abertura'
import { cartaz, jogos, naipes } from '../lib/jogos'
import { ler, guardar, useEcraLigado, vibrar } from '../lib/util'
import { GRUPO, soAssiste } from '../engine/grupo'
import { pubGrupo, type Priv, type Pub } from '../engine/views'
import type { Action, CardGame } from '../engine/types'
import type { Papel } from '../net/protocol'
import { useClient } from '../net/useClient'
import { ApagarTudo, Apostas, Botoes, ConfigPalavras, Grupo, Niveis, Opcoes, Temporizador, type Act } from '../components/Comuns'
import { DeMaoEmMao, Segredo } from '../components/Segredo'
import { DueloTelemovel } from '../components/Duelo'
import { Desafiar, DesafioTelemovel } from '../components/Desafio'
import { Caixa } from '../components/Caixa'
import { MandarMissao, MissaoTelemovel, MissoesRecebidas } from '../components/Missao'
import { TabelaTelemovel } from '../components/Tabela'
import { RodaTelemovel } from '../components/Roda'
import { FormPasse, MeuEmoji } from '../components/Emoji'
import { ConfigTorneio } from '../components/Torneio'
import { Reagir } from '../components/Reacoes'
import { BotaoInteiro, ComoApp } from '../components/ComoApp'
import { useInteiroSozinho } from '../lib/app'
import { Recado } from '../components/Protecao'
import { RelogioPequeno } from '../components/Relogio'

function Entrar({ room, pub, entrar, erro }: { room: string; pub: Pub; entrar: (n: string) => void; erro: string | null }) {
  const [nome, setNome] = useState(() => ler<string>('nye27-nome') ?? '')
  const ir = (n: string) => { guardar('nye27-nome', n); entrar(n) }
  return (
    <div className="space-y-5">
      <h2 className="text-3xl font-semibold">Como te chamas?</h2>
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); ir(nome) }}>
        <label className="block"><span className="sr-only">O teu nome</span>
          <input className="campo entrar-nome" maxLength={16} autoComplete="off" enterKeyHint="go" placeholder="O teu nome" value={nome} onChange={e => setNome(e.target.value)} /></label>
        <button className="btn btn-amarelo entrar-ir w-full" disabled={!nome.trim()}>Entrar</button>
      </form>
      {erro && <p role="alert" className="text-rubi">{erro}</p>}
      <ComoApp room={room} />
    </div>
  )
}

type Toques = (v: number) => void
function Eu({ room, pub, priv, act, entrar, erro, toques }: { toques: Toques; room: string; pub: Pub; priv: Priv | null; act: Act; entrar: (n: string) => void; erro: string | null }) {
  return priv ? <Segredo pub={pub} priv={priv} act={act} toques={toques} /> : <Entrar room={room} pub={pub} entrar={entrar} erro={erro} />
}

function resumo(g: CardGame) {
  const i = g.index
  switch (g.deck) {
    case 'euNunca': return textoEuNunca(g)
    case 'istoOuAquilo': return istoCartas[i].join(' ou ')
    case 'maisProvavel': return textoProvavel(g)
    case 'facto': return factoCartas[i].t
  }
}

const DE_TODOS: readonly string[] = GRUPO
function Comandar({ pub, act, priv, peek, espreitar, toques }: { toques: Toques; pub: Pub; act: Act; priv: Priv | null; peek: Priv | null; espreitar: (id: string | null) => void }) {
  const [quem, setQuem] = useState<string | null>(null)
  const g = pub.game
  const escolher = (id: string | null) => { setQuem(id); espreitar(id) }
  if (pub.screen === 'menu') return (
    <ul className="grid grid-cols-2 gap-3">
      {(pub.vote ?? TODOS).map(id => (
        <li key={id}><button className="cartaz h-40 w-full rounded-3xl!" onClick={() => act({ type: 'start', id })}><img src={cartaz(id)} alt="" loading="lazy" /><span className="cartaz-nome text-[1.45rem]!">{jogos[id].nome}</span></button></li>
      ))}
    </ul>
  )
  if (!g) return <Grupo pub={pub} act={act} />
  if (g.kind === 'torneio' && g.phase === 'preparar') return <ConfigTorneio g={g} act={act} />
  if (g.kind === 'torneio' && !priv) return <p className="text-lg">O torneio está na TV.</p>
  // quem comanda também joga: vota e responde aqui mesmo, sem trocar de separador
  if (priv && (g.kind === 'torneio' || g.kind === 'frases' || g.kind === 'conhecer' || g.kind === 'previsoes' || g.kind === 'quiz' || (g.kind === 'card' && g.deck !== 'euNunca') || g.kind === 'premios' || (g.kind === 'impostor' && (g.phase === 'apontar' || g.phase === 'revelado')) || DE_TODOS.includes(g.kind) || (g.kind === 'cavalos' && g.phase !== 'apostas'))) return <Segredo pub={pub} priv={priv} act={act} toques={toques} />
  if (pubGrupo(g)) return <div className="space-y-4"><p className="text-lg">O jogo está na TV. Para também jogares, escreve o teu nome no separador Eu.</p><Temporizador pub={pub} /></div>
  if (g.kind === 'frases') return <div className="space-y-4"><p className="text-lg">O grupo está a escrever frases. Para também escreveres, escreve o teu nome no separador Eu.</p><Temporizador pub={pub} /></div>
  if (g.kind === 'previsoes') return <div className="space-y-4"><p className="text-lg">As previsões estão na TV. Para também entrares, escreve o teu nome no separador Eu.</p><Temporizador pub={pub} /></div>
  if (g.kind === 'conhecer') return <div className="space-y-4"><p className="text-lg">O jogo está na TV. Para também entrares, escreve o teu nome no separador Eu.</p><Temporizador pub={pub} /></div>
  if (g.kind === 'quiz') return <div className="space-y-4"><p className="text-lg">O quiz está na TV. Para também responderes, escreve o teu nome no separador Eu.</p><Temporizador pub={pub} /></div>
  if (g.kind === 'card') return (
    <div className="space-y-5">
      <p className="text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{resumo(g)}</p>
      <Temporizador pub={pub} />
      {g.id === 'euNunca' && <Niveis pub={pub} act={act} />}
      {priv && g.deck === 'euNunca' && <Caixa decks={g.id === 'surpresa' ? ['euNunca', 'maisProvavel'] : ['euNunca']} priv={priv} act={act} />}
    </div>
  )
  if (g.kind === 'cavalos') return g.phase === 'apostas' ? <div className="space-y-3"><p className="flex flex-wrap gap-x-4 font-semibold">{naipes.map(n => <span key={n.nome} style={{ color: n.cor }}>{n.g} {n.cavalo}</span>)}</p><Apostas pub={pub} g={g} act={act} /></div> : <p className="text-lg">{g.phase === 'fim' ? 'A corrida acabou. Vê na TV quem bebe.' : 'A corrida está na TV.'}</p>
  const passar = (g.kind === 'palavras' && ['escrever', 'pronto', 'turno'].includes(g.phase)) || (g.kind === 'impostor' && g.phase === 'ver')
  return (
    <div className="space-y-5">
      {!quem && <Temporizador pub={pub} />}
      {!quem && g.kind === 'palavras' && g.phase === 'escrever' && <ConfigPalavras pub={pub} g={g} act={act} />}
      {passar ? <DeMaoEmMao pub={pub} act={act} ver={peek} escolhido={quem} aoEscolher={escolher} /> : <p className="text-lg">Segue o jogo na TV.</p>}
    </div>
  )
}

/** A parte que desliza. Volta ao topo quando muda o que lá está, sem perder o que se escreveu. */
function Meio({ marca, children }: { marca: string; children: ReactNode }) {
  const caixa = useRef<HTMLElement>(null)
  useLayoutEffect(() => { caixa.current?.scrollTo(0, 0) }, [marca])
  return <main ref={caixa} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">{children}</main>
}

export function Telemovel({ room, papel }: { room: string; papel: Papel }) {
  const { antigo, estado, vista, erro, act: enviar, entrar, espreitar, reagir, toques, comandar, errPasse } = useClient(room, papel)
  const [aba, setAba] = useState<'comando' | 'eu' | 'grupo'>('comando')
  useEcraLigado()
  useInteiroSozinho()
  useCor(jogoDe(vista?.pub.game ?? null))
  const leve = vista?.pub.simples
  useEffect(() => { if (leve !== undefined) porSimples(leve) }, [leve])
  const act = (a: Action) => { vibrar(15); enviar(a) }

  const aviso = estado === 'ligado' ? null : {
    'a ligar': `A ligar à sala ${room}...`,
    'sala não encontrada': `Não encontrei a sala ${room}. Confirma o código na TV. Vou continuar a tentar.`,
    'sem ligação': 'A ligação caiu. A voltar a ligar...',
  }[estado]
  if (antigo === 'tv') return <Recado titulo="A TV tem uma versão antiga do jogo" texto="No PC da TV, carrega em Ctrl + F5 (ou Cmd + Shift + R num Mac). O grupo e os pontos mantêm-se, e o telemóvel continua sozinho a seguir." />
  if (antigo) return <Recado titulo="Há uma versão nova do jogo" texto="Atualiza a página para voltares a entrar." />
  if (!vista) return <main className="grid min-h-dvh place-items-center p-6 text-center"><div className="space-y-4"><p role="status" className="text-xl">{aviso ?? 'A ligar...'}</p>
    <p className="text-suave">Se demorar, liga o telemóvel ao mesmo Wi-Fi da TV ou experimenta os dados móveis.</p><a className="btn" href="#/">Escrever outro código</a></div></main>
  const { pub, priv, peek, autorizado, manda, temPasse } = vista
  const eu = pub.players.find(p => p.id === priv?.id)
  // quem joga e deu a passe tem os mesmos separadores de quem leu o código do comando
  const comando = papel === 'comando' || manda
  if (!autorizado) return <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-4 p-6"><h1 className="font-letreiro text-3xl text-amarelo">Comandar a TV</h1>{temPasse ? <><p className="text-lg">Escreve a palavra-passe escolhida no PC.</p><FormPasse comandar={comandar} erro={errPasse} /></>
    : <p role="status" className="text-lg">Ainda não há palavra-passe. No PC, abre “Ligar telemóveis” e escolhe uma. Depois escreve-a aqui.</p>}<a className="btn" href={`?room=${room}#/jogador`}>Quero só jogar</a></main>
  const chamada = eu && ((pub.game?.kind === 'palavras' && ((pub.game.phase === 'escrever' && !pub.game.submitted.includes(eu.id)) || (['pronto', 'turno'].includes(pub.game.phase) && pub.game.performer?.id === eu.id)))
    || (pub.game?.kind === 'cavalos' && pub.game.phase === 'apostas' && !pub.game.bets[eu.id])
    || (pub.game?.kind === 'impostor' && pub.game.phase === 'apontar' && pub.game.order.includes(eu.id) && !pub.game.voted.includes(eu.id))
    || (pub.game?.kind === 'impostor' && pub.game.phase === 'ver' && !pub.game.seen.includes(eu.id)))

  // sem reações enquanto há palavras para escrever, segredos à vista ou uma pergunta a contar
  const g = pub.game, arte = jogoDe(g)
  const ocupado = !!pub.cena || (!!g && DE_TODOS.includes(g.kind) && 'phase' in g && g.phase !== 'pronto' && g.phase !== 'fim') || (g?.kind === 'previsoes' && g.phase === 'escrever') || (!!eu && !!pub.duelo?.quem.includes(eu.id) && pub.duelo.fase !== 'fim') || (g?.kind === 'palavras' && (g.phase === 'escrever' || g.performer?.id === eu?.id)) || (g?.kind === 'impostor' && g.phase === 'ver') || (g?.kind === 'quiz' && g.phase === 'pergunta') || g?.kind === 'frases' || (g?.kind === 'conhecer' && (g.phase === 'escrever' || g.phase === 'pergunta'))

  return (
    <div className="app app-comando">{arte && <img key={arte} className="app-arte" src={cartaz(arte)} alt="" />}<div className="mx-auto flex h-full max-w-xl flex-col relative">
      <header className="app-topo">
        {eu ? <MeuEmoji key={String(comando)} chama={`${g && 'phase' in g ? g.phase : ''}-${pub.cena?.id ?? pub.duelo?.id ?? pub.desafio?.id ?? ''}`} pub={pub} eu={eu} act={act} pedir={temPasse && !comando ? { comandar, erro: errPasse } : null} /> : <span className="truncate font-bold">Sala {room}</span>}
        <div className="flex shrink-0 items-center gap-2">
          {pub.relogio && <span className="app-relogio"><RelogioPequeno /></span>}
          {eu && (!ocupado || (!pub.cena && !pub.duelo && !pub.desafio && soAssiste(g, eu.id))) && <Reagir reagir={reagir} />}
          <BotaoInteiro room={room} />
        </div>
      </header>
      {aviso && <p role="status" className="bg-rubi px-4 py-2 font-semibold text-ameixa">{aviso}</p>}
      {comando && (
        <nav className="app-abas">
          {([['comando', 'Comando'], ['eu', 'Eu'], ['grupo', 'Grupo']] as const).map(([id, nome]) => (
            <button key={id} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}
>{nome}{id === 'eu' && chamada && <span className="size-3 rounded-full bg-ciano" role="img" aria-label="precisa de ti" />}</button>
          ))}
        </nav>
      )}
      <Meio marca={`${aba}-${g && 'phase' in g ? g.phase : ''}-${pub.cena?.id ?? pub.duelo?.id ?? pub.desafio?.id ?? ''}`}>
        {eu && pub.fora.includes(eu.id) && <div role="status" className="mb-5 space-y-3 rounded-3xl bg-ciano p-4 text-ameixa"><p className="text-lg font-semibold">Estás de fora. Ninguém te chama para duelos nem espera pelo teu voto.</p><button className="btn btn-amarelo min-h-14 w-full text-lg" onClick={() => act({ type: 'player.fora', playerId: eu.id, fora: false })}>Já voltei</button></div>}
        {priv && eu && !pub.cena && !pub.duelo && !pub.desafio && !ocupado && (!comando || aba !== 'grupo') && <MissoesRecebidas pub={pub} priv={priv} act={act} />}
        {pub.cena && priv ? (pub.cena.kind === 'tabela' ? <TabelaTelemovel t={pub.cena} priv={priv} /> : pub.cena.kind === 'roda' ? <RodaTelemovel key={`${pub.cena.id}-${pub.cena.fase}`} pub={pub} r={pub.cena} id={priv.id} act={act} /> : <MissaoTelemovel key={`${pub.cena.id}-${pub.cena.fase}`} pub={pub} c={pub.cena} priv={priv} act={act} />)
          : pub.cena && aba === 'comando' && comando ? <p className="text-lg">{pub.cena.kind === 'tabela' ? 'A classificação geral está na TV.' : pub.cena.kind === 'roda' ? 'A roda dos castigos está na TV.' : 'Há uma missão secreta na TV.'}</p>
          : pub.desafio && priv ? <DesafioTelemovel key={`${pub.desafio.id}-${pub.desafio.fase}`} pub={pub} d={pub.desafio} priv={priv} act={act} />
          : pub.desafio && aba === 'comando' && comando ? <p className="text-lg">Há um desafio na TV.</p>
          : pub.duelo && priv ? <DueloTelemovel key={`${pub.duelo.id}-${pub.duelo.fase === 'contagem' ? 'jogo' : pub.duelo.fase}`} pub={pub} d={pub.duelo} priv={priv} act={act} toques={toques} />
          : pub.duelo && aba === 'comando' && comando ? <p className="text-lg">Há um duelo na TV.</p>
          : !comando || aba === 'eu' ? <Eu room={room} pub={pub} priv={priv} act={act} entrar={entrar} erro={erro} toques={toques} />
          : aba === 'grupo' ? <div className="space-y-7"><Grupo pub={pub} act={act} /><Opcoes pub={pub} act={act} /><ApagarTudo act={act} /></div>
          : <div className="space-y-5">{chamada && <button className="btn min-h-16 w-full border-4 border-ciano text-lg" onClick={() => setAba('eu')}>Falta a tua parte neste jogo</button>}<Comandar pub={pub} act={act} priv={priv} peek={peek} espreitar={espreitar} toques={toques} /></div>}
      </Meio>
      {priv && eu && (() => {
        const pode = !ocupado && !(g?.kind === 'cavalos' && g.phase !== 'fim') && !pub.duelo && !pub.desafio && (!comando || aba !== 'grupo')
        // uma missão não interrompe nada: quem está a apostar, ou já saiu do jogo, também a pode mandar; durante a corrida, o ecrã é só do cavalo
        const missao = pode || ((!ocupado || soAssiste(g, eu.id)) && !(g?.kind === 'cavalos' && g.phase === 'corrida') && !pub.cena && !pub.duelo && !pub.desafio && (!comando || aba === 'eu'))
        return <div className={`barra app-acoes grid shrink-0 auto-cols-fr grid-flow-col items-center gap-2 px-4 ${missao ? 'pt-2 pb-3' : ''}`}><Desafiar pub={pub} priv={priv} act={act} pode={pode} /><MandarMissao pub={pub} priv={priv} act={act} pode={missao} /></div>
      })()}
      {comando && aba === 'comando' && (
        <footer className="app-base px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {pub.aviso && <p role="alert" className="pb-2 font-semibold text-rubi">{pub.aviso}</p>}
          <Botoes pub={pub} act={act} />
        </footer>
      )}
    </div></div>
  )
}
