import { useEffect, useMemo, useState } from 'react'
import mensagens from '../data/parado.json'
import type { Pub } from '../engine/views'
import { vibrar } from '../lib/util'

type Tipo = 'boato' | 'previsao' | 'aviso'
const estilo: Record<Tipo, { nome: string; cor: string }> = {
  boato: { nome: 'Boato', cor: '#ff9a1f' },
  previsao: { nome: 'Previsão para 2027', cor: '#b6f500' }, aviso: { nome: 'Aviso do telemóvel', cor: '#ffe600' },
}

/** Entretém quem está à espera. Cada telemóvel mostra coisas diferentes. */
export function Parado({ pub, id }: { pub: Pub; id: string }) {
  const outros = pub.players.filter(p => p.id !== id)
  const lista = useMemo(() => (mensagens as { k: Tipo; t: string; a?: boolean }[])
    .filter(m => !(pub.seco && m.a) && (outros.length > 0 || !m.t.includes('{x}')))
    .map(m => ({ m, o: Math.random(), quem: Math.random() })).sort((a, b) => a.o - b.o), [pub.seco, outros.length > 0])
  const [n, setN] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setN(x => x + 1), 45000)
    return () => clearTimeout(t)
  }, [n])
  const { m, quem } = lista[n % lista.length]
  const nome = outros.length ? outros[Math.floor(quem * outros.length)].name : ''
  return (
    <button onClick={() => { vibrar(15); setN(n + 1) }} className="block w-full rounded-3xl bg-botao p-5 text-left">
      <span key={n} className="vira flex flex-col gap-2">
        <span className="text-sm font-semibold" style={{ color: estilo[m.k].cor }}>{estilo[m.k].nome}</span>
        <span className="text-xl font-semibold leading-snug">{m.t.replaceAll('{x}', nome)}</span>
        <span className="text-sm text-suave">Só para passar o tempo. Toca para outra.</span>
      </span>
    </button>
  )
}
