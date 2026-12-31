import { useEffect, useMemo, useRef, useState } from 'react'
import { aspetoDe, aspetoSorteado, type Aspeto, CABELOS, OPCOES, type Parte, TONS } from '../engine/aspeto'
import type { Player } from '../engine/types'
import type { Provador, Retratos } from '../mini3d/provador'
import { Cena3D } from './Cena3D'
import type { Act } from './Comuns'
import { usar3D } from './Vista3D'

const GRUPOS: [Parte, string, string[]?][] = [
  ['corte', 'Cabelo'], ['cor', 'Cor', CABELOS], ['pele', 'Pele', TONS], ['olhos', 'Olhos'], ['boca', 'Boca'], ['barba', 'Barba'], ['oculos', 'Óculos'], ['topo', 'Chapéus'],
]
const carregar = () => import('../mini3d/provador')

/** O boneco com que cada pessoa aparece nos jogos em 3D. Cada toque fica logo guardado. */
export function VestirBoneco({ eu, act }: { eu: Player; act: Act }) {
  // responde no momento, sem esperar pela TV; quando a TV responde, manda o que ela disser
  const [aspeto, setAspeto] = useState(() => aspetoDe(eu))
  const [parte, setParte] = useState<Parte>('corte')
  const [antes, setAntes] = useState<Aspeto[]>([])
  const mandado = useRef(0)
  const espelho = useRef<Provador | null>(null)
  const dedo = useRef<number | null>(null)
  const daTv = JSON.stringify(aspetoDe(eu))
  useEffect(() => { if (Date.now() - mandado.current > 1500) setAspeto(JSON.parse(daTv)) }, [daTv])
  const mandar = (a: Aspeto) => { mandado.current = Date.now(); setAspeto(a); act({ type: 'player.aspeto', playerId: eu.id, aspeto: a }) }
  const por = (a: Aspeto) => { if (JSON.stringify(a) === JSON.stringify(aspeto)) return; setAntes(x => [...x.slice(-19), aspeto]); mandar(a) }
  const desfazer = () => { mandar(antes[antes.length - 1]); setAntes(antes.slice(0, -1)) }
  const { sim, desistir } = usar3D()
  const estado = useMemo(() => ({ id: eu.id, nome: eu.name, avatar: eu.avatar, aspeto }), [eu.id, eu.name, eu.avatar, aspeto])

  const grupo = GRUPOS.find(g => g[0] === parte)!, cores = grupo[2]
  const telas = useRef<(HTMLCanvasElement | null)[]>([])
  const fotografo = useRef<Retratos | null>(null)
  const [retratos, setRetratos] = useState(false)
  useEffect(() => {
    if (!sim) return
    let vivo = true
    // sem retratos, ficam só os nomes
    carregar().then(m => { if (vivo) { fotografo.current = new m.Retratos(); setRetratos(true) } }).catch(() => {})
    return () => { vivo = false; fotografo.current?.fechar(); fotografo.current = null; setRetratos(false) }
  }, [sim])
  const { pele, cor, olhos, boca } = aspeto
  useEffect(() => {
    if (!retratos || cores) return
    // cada retrato mostra só a sua opção, com a pele e o cabelo de quem escolhe
    fotografo.current?.tirar(OPCOES[parte].flatMap((_, i) => telas.current[i] ? [{ parte, tela: telas.current[i]!, aspeto: { pele, cor, corte: 0, barba: 0, oculos: 0, topo: 0, olhos, boca, [parte]: i } }] : []))
  }, [retratos, parte, pele, cor, cores, parte === 'boca' ? 0 : boca, parte === 'olhos' ? 0 : olhos])

  return (
    <div className="space-y-4">
      <div className="vestir-topo sticky top-0 z-10 -mx-4 space-y-3 px-4 pt-1 pb-3">
        <div className="relative h-[34dvh] min-h-44 touch-pan-y overflow-hidden rounded-3xl bg-botao shadow-[0_10px_24px_#1a0024]"
          onPointerDown={e => { dedo.current = e.clientX }} onPointerUp={() => { dedo.current = null }} onPointerCancel={() => { dedo.current = null }} onPointerLeave={() => { dedo.current = null }}
          onPointerMove={e => { if (dedo.current !== null) { espelho.current?.rodar((e.clientX - dedo.current) * 0.012); dedo.current = e.clientX } }}>
          {sim ? <Cena3D perto estado={estado} desistir={desistir} className="absolute inset-0" criar={async o => (espelho.current = new (await carregar()).Provador(o, estado))} />
            : <p className="grid h-full place-items-center p-6 text-center text-lg">Este telemóvel não mostra o boneco em 3D. Escolhe na mesma: ele aparece assim na TV.</p>}
          {antes.length > 0 && <button className="btn absolute bottom-2 left-2" onClick={desfazer}>Desfazer</button>}
          <button className="btn btn-amarelo absolute right-2 bottom-2" onClick={() => { espelho.current?.aproximar(false); por(aspetoSorteado(Math.random)) }}>À sorte</button>
        </div>
        <div className="vestir-abas" role="group" aria-label="O que queres mudar">{GRUPOS.map(([k, nome]) =>
          <button key={k} type="button" aria-pressed={parte === k} onClick={() => { setParte(k); espelho.current?.aproximar(true) }}>{nome}</button>)}</div>
      </div>
      <div key={parte} className="vestir-opcoes" role="group" aria-label={grupo[1]}>{OPCOES[parte].map((nome, i) => (
        <button key={nome} type="button" aria-pressed={aspeto[parte] === i} onClick={() => { espelho.current?.aproximar(true); por({ ...aspeto, [parte]: i }) }}>
          {cores ? <span className="vestir-cor" style={{ background: cores[i] }} /> : sim && <canvas ref={x => { telas.current[i] = x }} aria-hidden="true" />}
          <span>{nome}</span>
        </button>))}</div>
      {parte === 'cor' && aspeto.corte === 7 && !aspeto.barba && <p className="text-base text-suave">Estás careca e sem barba: a cor só se nota nas sobrancelhas.</p>}
    </div>
  )
}
