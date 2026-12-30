import { useEffect, useState, type ReactNode } from 'react'
import type { Pub } from '../engine/views'
import { outraMusica, somPronto } from '../lib/sound'
import type { Act } from './Comuns'

type Nivel = 0 | 1 | 2
const MUSICA = ['desligada', 'baixa', 'normal'] as const
const EFEITOS = ['baixos', 'normais', 'altos'] as const

/** Barras de luz, com as cores da pista. As apagadas ficam à vista, para se perceber quanto falta. */
function Barras({ acesas, de, danca }: { acesas: number; de: number; danca?: boolean }) {
  return (
    <span className={`barras ${danca ? 'barras-dancam' : ''}`} aria-hidden="true">
      {Array.from({ length: de }, (_, i) => <i key={i} className={i < acesas ? 'acesa' : ''} style={{ height: `${45 + (55 * (i + 1)) / de}%` }} />)}
    </span>
  )
}

/** No topo da TV: tudo o que é som numa peça só. */
export function MesaTv({ pub, act }: { pub: Pub; act: Act }) {
  const [titulo, setTitulo] = useState('')
  useEffect(() => {
    const f = (e: Event) => setTitulo((e as CustomEvent<string>).detail)
    addEventListener('nye-musica', f)
    return () => removeEventListener('nye-musica', f)
  }, [])
  // com o rato, o foco não fica preso no botão, senão a barra de espaço carregava nele
  const tecla = (nome: string, faz: () => void, filhos: ReactNode, dica?: string, classe = '') => (
    <button className={`mesa-tecla ${classe}`} aria-label={nome} title={dica ?? nome} onClick={e => { if (e.detail) e.currentTarget.blur(); faz() }}>{filhos}</button>
  )
  const som = () => act({ type: 'set', key: 'som', value: !pub.som })
  if (!pub.som) return <div className="mesa-som">{tecla('Ligar o som', som, <>Som desligado</>)}</div>
  // o clique em qualquer sítio da página já acorda o som
  if (!somPronto()) return <div className="mesa-som"><button className="mesa-tecla mesa-chama">Clica para ativar o som</button></div>
  return (
    <div className="mesa-som" role="group" aria-label="Som">
      {tecla(`Música ${MUSICA[pub.musica]}`, () => act({ type: 'musica', v: ((pub.musica + 1) % 3) as Nivel }), <>Música <Barras acesas={pub.musica * 2} de={4} danca={!!titulo} /></>, titulo ? `A tocar: ${titulo}` : undefined)}
      {pub.musica > 0 && tecla('Outra música', outraMusica, <svg viewBox="0 0 24 24" className="h-[1.05em]" fill="currentColor" aria-hidden="true"><path d="M4 5.2v13.6a1 1 0 0 0 1.5.86L16 13.1V19h3.4V5H16v5.9L5.5 4.34A1 1 0 0 0 4 5.2Z" /></svg>)}
      {tecla(`Efeitos ${EFEITOS[pub.efeitos]}`, () => act({ type: 'efeitos', v: ((pub.efeitos + 1) % 3) as Nivel }), <>Efeitos <Barras acesas={pub.efeitos + 1} de={3} /></>)}
      {tecla('Desligar o som', som, <svg viewBox="0 0 24 24" className="h-[1.15em]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path fill="currentColor" d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5Z" /><path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.6 7.6 0 0 1 0 10.8" /></svg>)}
    </div>
  )
}

function Escolha({ nome, niveis, valor, mudar, desligado }: { nome: string; niveis: readonly string[]; valor: Nivel; mudar: (v: Nivel) => void; desligado: boolean }) {
  return (
    <div role="radiogroup" aria-label={nome} className={`grid items-center gap-x-3 gap-y-1 transition-opacity sm:grid-cols-[4.2rem_minmax(0,1fr)] ${desligado ? 'opacity-45' : ''}`}>
      <span className="px-1 font-semibold sm:px-0">{nome}</span>
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-ameixa p-1">
        {niveis.map((n, i) => (
          <button key={n} type="button" role="radio" aria-checked={valor === i} disabled={desligado} onClick={() => mudar(i as Nivel)}
            className={`min-h-11 rounded-xl px-1 text-[0.95rem] font-semibold capitalize transition-[background-color,transform] active:scale-95 ${valor === i ? 'bg-amarelo text-ameixa' : 'text-suave'}`}>{n}</button>
        ))}
      </div>
    </div>
  )
}

/** Nas opções, onde há espaço: escolhe-se o volume de uma vez. */
export function Volumes({ pub, act }: { pub: Pub; act: Act }) {
  return (
    <div className="grid w-full max-w-md gap-x-6 gap-y-3 rounded-3xl bg-botao p-3 lg:max-w-none lg:grid-cols-2">
      <Escolha nome="Música" niveis={MUSICA} valor={pub.musica} desligado={!pub.som} mudar={v => act({ type: 'musica', v })} />
      <Escolha nome="Efeitos" niveis={EFEITOS} valor={pub.efeitos} desligado={!pub.som} mudar={v => act({ type: 'efeitos', v })} />
    </div>
  )
}
