import { useEffect, useRef, useState } from 'react'
import { TODOS } from '../engine/reducer'
import type { GameId } from '../engine/types'
import type { Pub } from '../engine/views'
import { elenco } from '../lib/elenco'
import { cartaz, jogos } from '../lib/jogos'
import { tocar } from '../lib/sound'
import type { Act } from './Comuns'
import { usar3D } from './Vista3D'

/** Atalhos do teclado, pela ordem da lista. Não aparecem no ecrã. */
export const TECLAS = '1234567890qweyiajt'
/** Sem ninguém a mexer, o menu vai mostrando os jogos um a um. */
const PARADO = 25_000, VEZ = 9000
/** Quem carrega no preciso momento em que o jogo muda sozinho queria o que lá estava. */
const TOLERA = 700
/** Quando se volta de um jogo, o menu abre no mesmo sítio. */
let ultimo: GameId = 'cavalos'

/** A cena do jogo escolhido, a jogar sozinha. Enquanto não está pronta, ou sem 3D, fica a fotografia. */
function AoVivo({ id, pub }: { id: GameId; pub: Pub }) {
  const { sim, desistir } = usar3D()
  const caixa = useRef<HTMLDivElement>(null), gente = useRef(pub.players)
  gente.current = pub.players
  const [visivel, setVisivel] = useState(false)
  useEffect(() => {
    if (!sim) return
    let vivo = true, fechar = () => {}
    // quem está a passar depressa pelos jogos não precisa de abrir todas as cenas
    const espera = setTimeout(async () => {
      const canvas = document.createElement('canvas')
      canvas.className = 'block size-full'; canvas.setAttribute('aria-hidden', 'true'); caixa.current?.append(canvas)
      fechar = () => canvas.remove()
      try {
        const { abrirDemo } = await import('../mini3d/demo')
        if (!vivo) return
        const d = await abrirDemo(id, { canvas, perto: false, lento: p => { if (vivo) desistir(p) }, pronto: () => { if (vivo) setVisivel(true) } }, elenco(gente.current))
        if (!vivo) return d.fechar()
        fechar = () => { d.fechar(); canvas.remove() }
      } catch { if (vivo) desistir(true) }
    }, 550)
    return () => { vivo = false; clearTimeout(espera); fechar() }
  }, [id, sim])
  return <div ref={caixa} className={`absolute inset-0 transition-opacity duration-700 ${visivel ? 'opacity-100' : 'opacity-0'}`} />
}

/** Braço no ar: três cartazes lado a lado. */
function Votacao({ ids, act }: { ids: GameId[]; act: Act }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-[3vh] pb-[2vh]">
      <h1 className="frase-m">Braço no ar: qual destes?</h1>
      <ol className="grid flex-1 grid-cols-3 gap-[2vw]">
        {ids.map((id, i) => (
          <li key={id} className="cartaz-entra flex" style={{ animationDelay: `${i * 0.12}s` }}>
            <button className="cartaz w-full" onClick={() => act({ type: 'start', id })}>
              <img src={cartaz(id, true)} alt="" />
              <span className="cartaz-nome" style={{ fontSize: 'min(3.6vw,7vh)' }}>{jogos[id].nome}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function MenuTv({ pub, act, ativo }: { pub: Pub; act: Act; /** falso com outra janela por cima */ ativo: boolean }) {
  const [id, setId] = useState<GameId>(ultimo)
  const mexeu = useRef(Date.now()), mudou = useRef<{ quando: number; antes: GameId } | null>(null)
  const trilho = useRef<HTMLOListElement>(null)
  ultimo = id
  const j = jogos[id], i = TODOS.indexOf(id)
  const ir = (x: GameId) => { mexeu.current = Date.now(); mudou.current = null; if (x !== id) { tocar('tique'); setId(x) } }
  const jogar = () => {
    const m = mudou.current
    act({ type: 'start', id: m && Date.now() - m.quando < TOLERA ? m.antes : id })
  }
  const agora = useRef({ ir, jogar, id })
  agora.current = { ir, jogar, id }
  const votar = !!pub.vote
  useEffect(() => {
    if (!ativo || votar) return
    const passo = (n: number) => TODOS[(TODOS.indexOf(agora.current.id) + n + TODOS.length) % TODOS.length]
    const tecla = (e: KeyboardEvent) => {
      mexeu.current = Date.now()
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); agora.current.ir(passo(1)) }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); agora.current.ir(passo(-1)) }
      else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); agora.current.jogar() }
    }
    const rato = () => { mexeu.current = Date.now() }
    let ultima = Date.now()
    const r = setInterval(() => {
      const t = Date.now()
      if (document.hidden || t - mexeu.current < PARADO || t - ultima < VEZ) return
      ultima = t; mudou.current = { quando: t, antes: agora.current.id }; setId(passo(1))
    }, 500)
    addEventListener('keydown', tecla); addEventListener('pointermove', rato); addEventListener('pointerdown', rato)
    return () => { clearInterval(r); removeEventListener('keydown', tecla); removeEventListener('pointermove', rato); removeEventListener('pointerdown', rato) }
  }, [ativo, votar])
  // o escolhido fica sempre à vista, com os vizinhos dos dois lados
  useEffect(() => {
    const t = trilho.current, c = t?.children[i] as HTMLElement | undefined
    if (t && c) t.scrollTo({ left: c.offsetLeft - t.clientWidth * 0.22, behavior: 'smooth' })
  }, [i, votar])
  const titulo = j.nome.length > 17 ? 'min(5.2vw,9.2vh)' : 'min(6.8vw,11.6vh)'
  if (pub.vote) return <Votacao ids={pub.vote} act={act} />
  return (
    <>
      <div className="fixed inset-0 -z-[5] overflow-hidden bg-ameixa" aria-hidden="true">
        <div key={id} className="montra"><img src={cartaz(id, true)} alt="" className="absolute inset-0 size-full object-cover" /><AoVivo id={id} pub={pub} /></div>
        <div className="montra-veu" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-end">
        <div key={id} className="montra-texto flex max-w-[47vw] flex-1 flex-col items-start justify-center gap-[1.8vh]">
          <h1 className="montra-titulo" style={{ fontSize: titulo }}>{j.nome}</h1>
          <p className="text-[clamp(1.1rem,min(2.1vw,3.9vh),2.7rem)] leading-tight font-medium text-pretty">{j.desc}.</p>
          <p className="flex flex-wrap items-center gap-x-[1.6vw] gap-y-3 text-[clamp(1rem,min(1.6vw,3vh),2.1rem)]">
            <button className="consola-principal" onClick={e => { if (e.detail) e.currentTarget.blur(); jogar() }}>Jogar<kbd>Espaço</kbd></button>
            <span className="font-semibold">{j.tempo[0].toUpperCase() + j.tempo.slice(1)}</span>
          </p>
        </div>
        <ol ref={trilho} className="trilho" aria-label="Jogos">
          {TODOS.map((x, n) => (
            <li key={x} className="cartaz-entra" style={{ animationDelay: `${Math.min(n, 9) * 0.05}s` }}>
              <button className="cartaz" aria-current={x === id || undefined} onClick={e => { if (e.detail) e.currentTarget.blur(); if (x === id) jogar(); else ir(x) }}>
                <img src={cartaz(x)} alt="" />
                <span className="cartaz-nome">{jogos[x].nome}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}
