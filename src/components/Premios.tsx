import type { Priv, Pub, PubPremios } from '../engine/views'
import { Festa3D } from './Festa'
import { juntar } from './Votos'

const cores = ['#ffe600', '#00d9ff', '#b6f500', '#ff9a1f', '#b98aff', '#ff5fae', '#6cb4ff', '#ffbf1f']
const nomes = (pub: Pub, ids: string[], avatar = false) =>
  juntar(pub.players.filter(p => ids.includes(p.id)).map(p => (avatar ? `${p.avatar} ${p.name}` : p.name)))

export function PremiosTv({ pub, g }: { pub: Pub; g: PubPremios }) {
  if (g.n === 0) return (
    <div className="space-y-[3vh]">
      <h2 className="titulo text-[clamp(2.8rem,9vw,9rem)] leading-none text-amarelo">Prémios da noite</h2>
      <p className="frase-m">{g.total === 1 ? 'Há um prémio para entregar.' : `Há ${g.total} prémios para entregar.`} Quem ganhar diz umas palavras.</p>
    </div>
  )
  if (g.n > g.total) return (
    <div className="space-y-[2.4vh]">
      <h2 className="frase-m">Os premiados de 2026</h2>
      <ul className={`grid gap-[1.2vw] ${g.total > 8 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {g.lista.map((p, i) => (
          <li key={p.nome} className="bloco px-[1.4vw] py-[1.3vh]" style={{ background: cores[i % cores.length] }}>
            <p className="tv-mini font-semibold">{p.nome}</p>
            <p className="font-letreiro text-[clamp(1.2rem,min(2.3vw,4.2vh),2.8rem)] leading-tight">{nomes(pub, p.quem)}</p>
          </li>
        ))}
      </ul>
    </div>
  )
  const p = g.lista[g.n - 1]
  // o último prémio é o da noite toda: pódio, coroa e o grupo inteiro a dançar
  if (p.podio?.length) return (
    <div className="flex flex-1 flex-col gap-[1.6vh]">
      <Festa3D pub={pub} lugares={p.podio} resto coroa className="fixed inset-0 -z-10" />
      <div className="space-y-[1vh]">
        <p className="tv-texto font-semibold">{p.nome}</p>
        <h2 className="duelo-entra titulo text-[clamp(2.2rem,min(6.4vw,12vh),7.6rem)] leading-none text-amarelo [overflow-wrap:anywhere]">{nomes(pub, p.quem)}!</h2>
      </div>
      <p className="regra tv-texto">{p.porque}.</p>
    </div>
  )
  return (
    <div className="space-y-[3vh]">
      <p className="tv-texto font-semibold">Prémio {g.n} de {g.total}</p>
      <div key={g.n} className="vira space-y-[3vh]">
        <h2 className="frase-m max-w-none!">{p.nome}</h2>
        <p className={`bloco w-fit max-w-full px-[0.4em] py-[0.18em] font-letreiro leading-tight ${p.quem.length > 1 ? 'text-[clamp(1.6rem,min(3.7vw,7vh),4.4rem)]' : 'text-[clamp(2rem,min(6vw,11vh),7rem)]'}`} style={{ background: cores[(g.n - 1) % cores.length] }}>{nomes(pub, p.quem, true)}</p>
        <p className="tv-texto">{p.porque}</p>
      </div>
      <p className="regra tv-texto">{pub.seco ? 'Uma salva de palmas.' : 'Um brinde, e toda a gente bebe.'}</p>
    </div>
  )
}

export function PremiosTelemovel({ pub, g, priv }: { pub: Pub; g: PubPremios; priv: Priv }) {
  const atual = g.n <= g.total ? g.lista[g.n - 1] : undefined
  const meus = g.lista.filter(p => p.quem.includes(priv.id))
  if (atual?.quem.includes(priv.id)) return (
    <div role="status" key={g.n} className="vira space-y-3 rounded-3xl bg-amarelo p-6 text-ameixa">
      <h2 className="font-letreiro text-4xl leading-tight">Ganhaste!</h2>
      <p className="text-xl font-semibold">{atual.nome}</p><p>{atual.porque}. Levanta-te e diz umas palavras.</p>
    </div>
  )
  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-semibold">{g.n > g.total ? (meus.length ? `Levas para casa: ${juntar(meus.map(p => p.nome))}` : 'Desta vez não levas nada. Talvez em 2027.') : 'Os prémios estão na TV'}</h2>
    </div>
  )
}
