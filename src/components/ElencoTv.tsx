import { useState } from 'react'
import type { Pub } from '../engine/views'
import { Opcoes, Qr, type Act } from './Comuns'

const LUZES = ['#ffe600', '#00d9ff', '#ff8a00', '#b6f500', '#ff7db4', '#b98aff']

/** O grupo como num ecrã de seleção: cada pessoa é uma casa, que se acende quando o telemóvel dela se liga. */
export function ElencoTv({ pub, act, tirar, room }: { pub: Pub; act: Act; tirar: boolean; room: string }) {
  const [nome, setNome] = useState('')
  const [opcoes, setOpcoes] = useState(false)
  const n = pub.players.length, on = pub.players.filter(p => pub.online.includes(p.id)).length
  return (
    <div className="elenco">
      <div className="elenco-abas" role="group" aria-label="Preparar a noite">
        <button aria-pressed={!opcoes} onClick={() => setOpcoes(false)}>Grupo</button>
        <button aria-pressed={opcoes} onClick={() => setOpcoes(true)}>Opções</button>
      </div>
      {opcoes ? <div className="elenco-painel">
        <Opcoes pub={pub} act={act} />
        <form className="elenco-junta" onSubmit={e => { e.preventDefault(); act({ type: 'player.add', name: nome }); setNome('') }}>
          <input id="novo-nome" aria-label="Nome de quem não tem telemóvel" maxLength={16} autoComplete="off" placeholder="Alguém sem telemóvel?" value={nome} onChange={e => setNome(e.target.value)} />
          <button disabled={!nome.trim()}>Juntar</button>
        </form>
      </div> : <>
        <div className="elenco-entra">
          <Qr room={room} papel="jogador" className="elenco-qr" />
          <ol><li><b>1</b>Lê o código</li><li><b>2</b>Escreve o teu nome</li><li><b>3</b>Já estás no jogo</li></ol>
        </div>
        <ul className="elenco-casas" style={{ '--colunas': n > 15 ? 6 : n > 12 ? 5 : 4 } as React.CSSProperties}>
          {pub.players.map((p, i) => {
            const ligado = pub.online.includes(p.id), fora = pub.fora.includes(p.id)
            return (
              <li key={p.id} className="elenco-casa" data-ligado={ligado || undefined} style={{ '--luz': LUZES[i % LUZES.length] } as React.CSSProperties}>
                <span className="elenco-cara" aria-hidden="true">{p.avatar}</span>
                <span className="elenco-nome">{p.name}</span>
                <span className="sr-only">{fora ? 'já vem' : ligado ? 'no telemóvel' : 'sem telemóvel'}</span>
                {fora && <button className="elenco-fora" onClick={() => act({ type: 'player.fora', playerId: p.id, fora: false })}>Já voltou</button>}
                {tirar && <button className="elenco-tirar" onClick={() => act({ type: 'player.remove', id: p.id })} aria-label={`Tirar ${p.name} do grupo`}>×</button>}
              </li>
            )
          })}
        </ul>
        <p className="elenco-conta">{n === 0 ? 'Quem entrar aparece aqui. Dá para entrar a qualquer hora, mesmo a meio de um jogo.' : `${n} ${n === 1 ? 'pessoa' : 'pessoas'}${on < n ? `, ${on} com o telemóvel ligado` : ''}. Quem chegar mais tarde entra da mesma forma.`}</p>
      </>}
    </div>
  )
}
