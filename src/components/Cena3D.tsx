import { useEffect, useRef, useState } from 'react'
import type { OpcoesPalco, Palco } from '../mini3d/palco'

/** Põe uma cena em 3D no ecrã. Só aparece quando está pronta; se falhar, avisa e fica a versão simples. */
export function Cena3D<E>({ criar, estado, perto, className, desistir, pronto }: { criar: (o: OpcoesPalco) => Promise<Palco<E>>; estado: E; perto: boolean; className: string; desistir: (perdido?: boolean) => void; pronto?: (v: boolean) => void }) {
  const caixa = useRef<HTMLDivElement>(null)
  const cena = useRef<Palco<E> | null>(null)
  const agora = useRef({ criar, estado, desistir, pronto })
  agora.current = { criar, estado, desistir, pronto }
  const [visivel, setVisivel] = useState(false)
  useEffect(() => {
    let vivo = true
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full'
    canvas.setAttribute('aria-hidden', 'true')
    caixa.current!.append(canvas)
    const falhou = (perdido?: boolean) => { if (vivo) agora.current.desistir(perdido === true) }
    agora.current.criar({ canvas, perto, lento: falhou, pronto: () => { if (vivo) { setVisivel(true); agora.current.pronto?.(true) } } }).then(c => {
      if (!vivo) return c.fechar()
      cena.current = c; c.estado(agora.current.estado)
    }).catch(() => falhou(true))
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; canvas.remove(); setVisivel(false); agora.current.pronto?.(false) }
  }, [])
  useEffect(() => { cena.current?.estado(estado) }, [estado])
  return <div ref={caixa} className={`${className} transition-opacity duration-500 ${visivel ? 'opacity-100' : 'opacity-0'}`} />
}
