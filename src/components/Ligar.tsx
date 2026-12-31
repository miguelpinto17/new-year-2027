import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import type { Pub } from '../engine/views'
import { MAX_PASSE, MIN_PASSE } from '../net/passe'
import type { Papel } from '../net/protocol'
import { enderecoSala, soNestePc } from './Comuns'

const Codigo = ({ room, papel }: { room: string; papel: Papel }) => <div className="ligar-qr"><QRCodeSVG value={enderecoSala(room, papel)} size={512} title={`QR code para entrar como ${papel}`} /></div>

/** O ecrã do comando: primeiro pede a palavra-passe, só depois mostra o código, para ninguém ler o código errado. */
function EcraComando({ room, tem, ligado, mudar }: { room: string; tem: boolean; ligado: boolean; mudar: (p: string) => boolean }) {
  const [passe, setPasse] = useState('')
  const [msg, setMsg] = useState('')
  const [aMudar, setAMudar] = useState(false)
  const guardar = (p: string) => {
    const ok = mudar(p)
    setMsg(!ok ? `Precisa de ter pelo menos ${MIN_PASSE} letras ou números.` : p ? 'Palavra-passe guardada.' : 'Palavra-passe apagada.')
    if (ok) { setPasse(''); setAMudar(false) }
  }
  const aviso = <p role="status" className="ligar-aviso">{msg}</p>
  if (tem && !aMudar) return (
    <div className="ligar-ecra">
      <Codigo room={room} papel="comando" />
      <p>{ligado ? 'Já há quem comande. Quem escrever a palavra-passe fica com o comando.' : <>Lê este código e escreve a palavra-passe. <strong>Já estás a jogar?</strong> Toca no teu nome, no telemóvel, e escreve-a lá.</>}</p>
      {aviso}
      <div className="ligar-botoes"><button className="btn" onClick={() => { setMsg(''); setAMudar(true) }}>Mudar a palavra-passe</button></div>
    </div>
  )
  // escreve-se à frente de todos, por isso aparece em pontinhos
  return (
    <form className="ligar-ecra" onSubmit={e => { e.preventDefault(); guardar(passe) }}>
      <label htmlFor="passe"><strong>{tem ? 'Escolhe outra palavra-passe' : 'Primeiro, escolhe uma palavra-passe'}</strong></label>
      <p>{tem ? 'Mudá-la ou apagá-la tira o comando a quem o tem.' : 'Só quem a souber pode comandar. Evita o teu nome: é a primeira coisa que vão tentar.'}</p>
      <input id="passe" type="password" className="campo" autoFocus={aMudar} autoComplete="new-password" maxLength={MAX_PASSE} placeholder="Palavra-passe" value={passe} onChange={e => { setPasse(e.target.value); setMsg('') }} />
      {aviso}
      <div className="ligar-botoes">
        <button className="btn btn-amarelo" disabled={!passe.trim()}>Guardar</button>
        {tem && <><button type="button" className="btn" onClick={() => guardar('')}>Apagar</button><button type="button" className="btn" onClick={() => { setMsg(''); setPasse(''); setAMudar(false) }}>Voltar</button></>}
      </div>
    </form>
  )
}

/** Um bilhete para quem joga e um comando para quem manda. Só aparece quando alguém o pede ou quando um jogo precisa. */
export function Ligar({ room, rede, comando, pub, fechar, temPasse, mudarPasse }: { temPasse: boolean; mudarPasse: (p: string) => boolean; room: string; rede: string; comando: boolean; pub: Pub; fechar: () => void }) {
  const dentro = pub.players.filter(p => pub.online.includes(p.id)), n = dentro.length
  return (
    <div className="ligar" role="dialog" aria-modal="true" aria-label="Ligar telemóveis">
      <div className="ligar-meio">
        <header>
          <h2 className="montra-titulo">Entra na festa</h2>
          {rede !== 'ligada' && <p role="status" className="ligar-rede">{rede === 'a ligar' ? 'A gerar o código...' : 'Sem ligação aos telemóveis. A tentar de novo; o PC funciona na mesma.'}</p>}
        </header>

        <section className="ligar-bilhete" aria-label="Para jogar">
          <Codigo room={room} papel="jogador" />
          <div className="ligar-talao">
            <h3>Para jogar</h3>
            <ol><li>Lê o código</li><li>Escreve o teu nome</li><li>Já estás no jogo</li></ol>
            <div className="ligar-sala">
              <p>{soNestePc ? 'Este endereço só abre neste PC. Para usar telemóveis, abre o site publicado.' : <>Sem câmara? Abre <strong>{(location.host + location.pathname).replace(/\/$/, '')}</strong> e escreve:</>}</p>
              <p className="ligar-letras" aria-label={`Código ${room.split('').join(' ')}`}>{room.split('').map((l, i) => <span key={i} aria-hidden="true">{l}</span>)}</p>
            </div>
          </div>
        </section>

        <section className="ligar-comando" aria-label="Para comandar">
          <div className="ligar-topo"><span className={`ligar-luz ${comando ? 'acesa' : ''}`} aria-hidden="true" /><p aria-live="polite">{comando ? 'Comando ligado' : 'Sem comando'}</p></div>
          <h3>Para comandar</h3>
          <EcraComando room={room} tem={temPasse} ligado={comando} mudar={mudarPasse} />
          <div className="ligar-teclas" aria-hidden="true"><i /><i /><i /><i /></div>
        </section>

        <footer>
          <button className="consola-principal" autoFocus onClick={fechar}>Voltar <kbd>C</kbd></button>
          <div className="ligar-gente" aria-live="polite">
            {n > 0 ? <p><strong>{n}</strong> {n === 1 ? 'ligado' : 'ligados'}</p> : <p>Ainda não há telemóveis ligados</p>}
            {n > 0 && <ul>{dentro.map(p => <li key={p.id} title={p.name}><span aria-hidden="true">{p.avatar}</span><b>{p.name}</b></li>)}</ul>}
          </div>
        </footer>
      </div>
    </div>
  )
}
