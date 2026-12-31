import { Espera } from './Espera'
import { useEffect, useRef, useState } from 'react'
import { pubGrupo, type Priv, type Pub } from '../engine/views'
import { rondas } from '../lib/jogos'
import { vibrar } from '../lib/util'
import { Temporizador, type Act } from './Comuns'
import { Caixa, EscreverFrases } from './Caixa'
import { GrupoTelemovel } from './GrupoJogo'
import { MinhaAposta } from './Corrida'
import { ConhecerTelemovel } from './Conhecer'
import { QuizTelemovel } from './Quiz'
import { TorneioTelemovel } from './Torneio'
import { PremiosTelemovel } from './Premios'
import { PrevisoesTelemovel } from './Previsoes'
import { Votar, VotarImpostor } from './Votos'

const EXEMPLOS = ['Cristiano Ronaldo', 'Aspirador', 'Titanic', 'Sogra', 'Francesinha', 'Dentista', 'Karaoke', 'Pinguim', 'Lua de mel', 'Elevador']

function Escrever({ priv, n, act }: { priv: Priv; n: number; act: Act }) {
  const [ws, setWs] = useState<string[]>(() => priv.words ?? [])
  const [editar, setEditar] = useState(false)
  const lista = Array.from({ length: n }, (_, i) => ws[i] ?? '')
  const faltam = lista.filter(w => !w.trim()).length
  if (priv.words && priv.words.length >= n && !editar) return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Palavras guardadas</h2>
      <ul className="space-y-1 text-xl">{priv.words.slice(0, n).map((w, i) => <li key={i}>{w}</li>)}</ul>
      <p className="text-suave">Não as mostres a ninguém. Quando todos acabarem, sorteiam-se os grupos.</p>
      <button className="btn" onClick={() => setEditar(true)}>Mudar palavras</button>
    </div>
  )
  return (
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); act({ type: 'words.submit', playerId: priv.id, words: lista }); setEditar(false) }}>
      <h2 className="text-2xl font-semibold">Escreve {n === 1 ? '1 palavra' : `${n} palavras`}</h2>
      <p className="text-suave">Pessoas, coisas, filmes, o que quiseres. Têm de se conseguir explicar por mímica.</p>
      {lista.map((w, i) => (
        <label key={i} className="block"><span className="sr-only">Palavra {i + 1}</span>
          <input className="campo text-lg" maxLength={30} autoComplete="off" placeholder={EXEMPLOS[i]} value={w}
            onChange={e => setWs(lista.map((x, j) => (j === i ? e.target.value : x)))} />
        </label>
      ))}
      <button className="btn btn-amarelo min-h-14 w-full text-lg" disabled={faltam > 0}>{faltam ? (faltam === 1 ? 'Falta 1 palavra' : `Faltam ${faltam} palavras`) : 'Guardar palavras'}</button>
    </form>
  )
}

function VerPapel({ priv, act }: { priv: Priv; act: Act }) {
  const [aberto, setAberto] = useState(false)
  const imp = priv.impostor!
  if (!aberto) return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">A tua palavra secreta</h2>
      <p className="text-suave">Confirma que ninguém está a espreitar.</p>
      <button className="btn btn-amarelo min-h-20 w-full text-xl" onClick={() => { setAberto(true); act({ type: 'imp.seen', playerId: priv.id }) }}>Ver</button>
    </div>
  )
  return (
    <div className="space-y-4">
      <p className="text-suave">Tema: {imp.tema}</p>
      <p className="font-letreiro text-5xl leading-tight text-amarelo">{imp.souImpostor ? 'És impostor' : imp.palavra}</p>
      <p>{imp.souImpostor
        ? 'Não sabes a palavra. Ouve as pistas dos outros e inventa uma que encaixe.'
        : 'Na tua vez, diz uma pista de uma só palavra. Nem demasiado óbvia, nem demasiado vaga.'}</p>
      <button className="btn w-full" onClick={() => setAberto(false)}>Esconder</button>
    </div>
  )
}

/** Um toque por palavra: fica à espera da palavra seguinte e só volta a aceitar se a resposta da TV se tiver perdido. */
function Acertaram({ n, act }: { n: number; act: Act }) {
  const [tocou, setTocou] = useState(false)
  useEffect(() => { if (!tocou) return; const id = setTimeout(() => setTocou(false), 1500); return () => clearTimeout(id) }, [tocou])
  return <button className="btn btn-amarelo min-h-28 text-2xl" disabled={tocou} onClick={() => { setTocou(true); vibrar(40); act({ type: 'word.got', n }) }}>Acertaram</button>
}

/** Tudo o que só uma pessoa pode ver, no telemóvel dela ou num aparelho passado de mão em mão. */
export function Segredo({ pub, priv, act, toques = () => {} }: { pub: Pub; priv: Priv; act: Act; toques?: (v: number) => void }) {
  const g = pub.game
  const minhaVez = g?.kind === 'palavras' && g.performer?.id === priv.id && (g.phase === 'pronto' || g.phase === 'turno')
  const antes = useRef(minhaVez)
  useEffect(() => { if (minhaVez && !antes.current) vibrar([80, 60, 80]); antes.current = minhaVez }, [minhaVez])

  if (g?.kind === 'palavras') {
    if (g.phase === 'escrever') return <Escrever key={priv.id} priv={priv} n={g.porPessoa} act={act} />
    const meu = g.groups.findIndex(x => x.ids.includes(priv.id))
    const nomes = (ids: string[]) => ids.map(id => pub.players.find(p => p.id === id)?.name).filter(Boolean).join(', ')
    if (g.phase === 'grupos' && meu >= 0) return (
      <div className="space-y-4">
        <p className="font-letreiro text-4xl text-amarelo">Grupo {meu + 1}</p>
        <p className="text-lg">Jogas com {nomes(g.groups[meu].ids.filter(id => id !== priv.id))}.</p>
        <p className="text-lg">No teu grupo, és {g.groups[meu].ids.indexOf(priv.id) === 0 ? 'quem explica primeiro' : `o número ${g.groups[meu].ids.indexOf(priv.id) + 1} a explicar`}.</p>
      </div>
    )
    if (minhaVez && g.phase === 'pronto') return (
      <div className="space-y-4">
        <h2 className="text-3xl font-semibold">É a tua vez</h2>
        <p className="text-lg"><strong>{rondas[g.round].nome}.</strong> {rondas[g.round].regra}</p>
        <button className="btn btn-amarelo min-h-24 w-full text-2xl" onClick={() => act({ type: 'next' })}>Começar</button>
      </div>
    )
    if (minhaVez) return (
      <div className="flex min-h-[60dvh] flex-col gap-4">
        <Temporizador pub={pub} />
        <p className="grid flex-1 place-items-center rounded-3xl bg-ciano p-4 text-center text-4xl font-bold text-ameixa [overflow-wrap:anywhere]">{priv.current}</p>
        <Acertaram key={g.left} n={g.left} act={act} />
      </div>
    )
    const aJogar = (g.phase === 'pronto' || g.phase === 'turno') && g.performer
    return (
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold">{!aJogar ? 'Olha para a TV' : meu === g.at ? 'Adivinha tu!' : `Joga o Grupo ${g.at + 1}`}</h2>
        {aJogar && <p className="text-lg">Quem explica é {g.performer!.name}. {meu === g.at ? 'Diz tudo o que te vier à cabeça.' : 'Os outros grupos não podem ajudar.'}</p>}
        {meu >= 0 && <p className="text-suave">Estás no Grupo {meu + 1}.</p>}
      </div>
    )
  }
  if (g?.kind === 'impostor') {
    if (!priv.impostor) return <p className="text-lg">Entras na próxima palavra.</p>
    if (g.phase === 'apontar' || g.phase === 'revelado') return <VotarImpostor pub={pub} g={g} priv={priv} act={act} />
    return <VerPapel key={`${priv.id}-${g.order.join()}`} priv={priv} act={act} />
  }
  if (g?.kind === 'conhecer') return <ConhecerTelemovel key={priv.id} pub={pub} g={g} priv={priv} act={act} />
  if (g?.kind === 'quiz') return <QuizTelemovel pub={pub} g={g} priv={priv} act={act} />
  if (g?.kind === 'card' && g.deck !== 'euNunca') return <Votar pub={pub} g={g} priv={priv} act={act} />
  if (g?.kind === 'frases') return <EscreverFrases pub={pub} g={g} priv={priv} act={act} />
  if (g?.kind === 'previsoes') return <PrevisoesTelemovel key={g.phase} pub={pub} g={g} priv={priv} act={act} />
  if (g?.kind === 'torneio') return <TorneioTelemovel pub={pub} g={g} priv={priv} />
  if (g?.kind === 'premios') return <PremiosTelemovel pub={pub} g={g} priv={priv} />
  if (pubGrupo(g)) return <GrupoTelemovel pub={pub} g={g} priv={priv} act={act} toques={toques} />
  if (g?.kind === 'cavalos') return <MinhaAposta pub={pub} g={g} id={priv.id} act={act} />
  const eu = pub.players.find(p => p.id === priv.id)
  if (!g && eu) return <Espera eu={eu} />
  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-semibold">Este jogo faz-se em voz alta</h2>
      {g?.kind === 'card' && <Caixa decks={g.id === 'surpresa' ? ['euNunca', 'maisProvavel'] : ['euNunca']} priv={priv} act={act} />}
    </div>
  )
}

/** Alternativa para quem não tem telemóvel ligado: passa-se este aparelho. */
export function DeMaoEmMao({ pub, act, ver, aoEscolher, escolhido }: {
  pub: Pub; act: Act; ver: Priv | null; escolhido: string | null; aoEscolher: (id: string | null) => void
}) {
  const [confirmado, setConfirmado] = useState<string | null>(null)
  const g = pub.game
  if (g?.kind !== 'palavras' && g?.kind !== 'impostor') return null
  const semTelemovel = pub.players.filter(p => !pub.online.includes(p.id))
  const vez = g.kind === 'palavras' && g.phase !== 'escrever'
  const lista = vez ? semTelemovel.filter(p => p.id === g.performer?.id) : semTelemovel
  const feitos = g.kind === 'palavras' ? g.submitted : g.seen
  const p = pub.players.find(x => x.id === escolhido)
  const sair = () => { setConfirmado(null); aoEscolher(null) }

  if (p && confirmado !== p.id) return (
    <div className="space-y-4">
      <p className="text-2xl font-semibold">Este aparelho é para {p.avatar} {p.name}</p>
      <p className="text-suave">Os outros não podem olhar.</p>
      <button className="btn btn-amarelo min-h-16 w-full text-lg" onClick={() => setConfirmado(p.id)}>Sou eu, {p.name}</button>
      <button className="btn w-full" onClick={sair}>Voltar</button>
    </div>
  )
  if (p) return (
    <div className="space-y-6">
      {ver?.id === p.id ? <Segredo pub={pub} priv={ver} act={act} /> : <p>A carregar...</p>}
      <button className="btn w-full" onClick={sair}>Fechar e passar a outro</button>
    </div>
  )
  if (!lista.length) return <p>{vez ? `Joga ${g.performer?.name ?? 'outra pessoa'}, no seu telemóvel.` : 'Todos têm o telemóvel ligado.'}</p>
  return (
    <div className="space-y-3">
      <p>{vez ? 'Quem joga agora não tem telemóvel ligado. Passa-lhe este aparelho.' : 'Quem não tem telemóvel ligado usa este aparelho, um de cada vez.'}</p>
      <div className="grid grid-cols-2 gap-2">
        {lista.map(x => (
          <button key={x.id} className="btn justify-start" onClick={() => aoEscolher(x.id)}>
            <span>{x.avatar}</span><span className="truncate">{x.name}</span>{!vez && feitos.includes(x.id) && <span className="ml-auto text-sm text-amarelo">feito</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
