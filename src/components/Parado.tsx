import { useEffect, useMemo, useState } from 'react'
import mensagens from '../data/parado.json'
import type { Pub } from '../engine/views'
import { vibrar } from '../lib/util'

type Tipo = 'missao' | 'boato' | 'previsao' | 'aviso'
const estilo: Record<Tipo, { nome: string; cor: string }> = {
  missao: { nome: 'Missão secreta', cor: '#00d9ff' }, boato: { nome: 'Boato', cor: '#ff9a1f' },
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
    const t = setTimeout(() => setN(x => x + 1), 12000)
    return () => clearTimeout(t)
  }, [n])
  const { m, quem } = lista[n % lista.length]
  const nome = outros.length ? outros[Math.floor(quem * outros.length)].name : ''
  return (
    <button onClick={() => { vibrar(15); setN(n + 1) }} className="block w-full rounded-3xl p-5 text-left text-ameixa" style={{ background: estilo[m.k].cor }}>
      <span key={n} className="vira flex min-h-48 flex-col justify-between gap-4">
        <span className="font-semibold">{estilo[m.k].nome}</span>
        <span className="font-letreiro text-3xl leading-tight">{m.t.replaceAll('{x}', nome)}</span>
        <span className="text-sm font-semibold">Toca para veres outra</span>
      </span>
    </button>
  )
}
