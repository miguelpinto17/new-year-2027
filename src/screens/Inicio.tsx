import { useState } from 'react'
import { apagarMesa, haMesaGuardada, podeApagarMesa, temPasseGuardada } from '../net/useHost'
import { acordarSom } from '../lib/sound'
import { MAX_PASSE } from '../net/passe'
import { ComoApp } from '../components/ComoApp'
import { eTelemovel, ler, salaDoUrl } from '../lib/util'
import { RelogioGrande } from '../components/Relogio'
import { Focos } from '../components/Pista'

export function Inicio() {
  const [codigo, setCodigo] = useState(() => salaDoUrl || ler<string>('nye27-sala') || '')
  const guardada = haMesaGuardada()
  const [confirmar, setConfirmar] = useState(false)
  const [passe, setPasse] = useState('')
  const [errada, setErrada] = useState(false)
  const telemovel = eTelemovel()
  const apagar = (e: React.FormEvent) => { e.preventDefault(); if (!podeApagarMesa(passe)) { setPasse(''); return setErrada(true) } apagarMesa(); tv() }
  const tv = () => { acordarSom(); location.hash = '#/tv' }
  const entrar = (papel: string) => { location.href = `${location.pathname}?room=${codigo}#/${papel}` }
  return (
    <main className="mx-auto grid min-h-dvh max-w-7xl content-center items-center gap-10 p-6 md:grid-cols-2">
      <Focos />
      <RelogioGrande className="mx-auto hidden w-full max-w-lg text-[clamp(1rem,1.9vw,1.8rem)] md:flex" />
      <div className="space-y-8">
        <div className="space-y-3">
          <h1 className="titulo text-[clamp(3.4rem,8vw,8rem)] leading-none">NYE Party Hub</h1>
          <p className="max-w-[42ch] text-xl font-medium">Dez jogos para a noite de Passagem de Ano. {telemovel ? 'Escreve o código que está na TV para entrares.' : 'Abre no PC ligado à TV e começa a jogar.'}</p>
        </div>
        {!telemovel && <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-amarelo min-h-14 text-lg" onClick={tv}>{guardada ? 'Continuar a noite' : 'Começar a festa'}</button>
          {guardada && !confirmar && <button className="btn min-h-14" onClick={() => setConfirmar(true)}>Começar do zero</button>}
          {confirmar && <form className="flex flex-wrap items-center gap-3" onSubmit={apagar}>
            {temPasseGuardada() && <input className="campo w-72!" type="password" autoFocus autoComplete="off" aria-label="Palavra-passe do comando" placeholder="Palavra-passe do comando" maxLength={MAX_PASSE} value={passe} onChange={e => { setPasse(e.target.value); setErrada(false) }} />}
            <button className="btn min-h-14 bg-laranja! text-ameixa">Apagar o grupo e os pontos</button>
            {errada && <p role="alert" className="font-semibold">Palavra-passe errada. A sala não foi apagada.</p>}
          </form>}
        </div>}
        {telemovel && <form className="painel space-y-3 p-5" onSubmit={e => { e.preventDefault(); entrar('jogador') }}>
          <label className="block space-y-2"><span className="block font-semibold">Código da TV</span>
            <input className="campo max-w-48 text-2xl font-bold uppercase tracking-widest" maxLength={4} autoComplete="off" autoCapitalize="characters" value={codigo}
              onChange={e => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></label>
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-amarelo min-h-14 text-lg" disabled={codigo.length !== 4}>Entrar para jogar</button>
            <button type="button" className="btn" disabled={codigo.length !== 4} onClick={() => entrar('comando')}>Ficar com o comando</button>
          </div>
        </form>}
        {telemovel && <ComoApp />}
      </div>
    </main>
  )
}
