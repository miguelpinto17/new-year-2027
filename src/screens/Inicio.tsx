import { useState } from 'react'
import { apagarMesa, haMesaGuardada } from '../net/useHost'
import { acordarSom } from '../lib/sound'
import { salaDoUrl } from '../lib/util'
import { RelogioGrande } from '../components/Relogio'
import { Focos } from '../components/Pista'

export function Inicio() {
  const [codigo, setCodigo] = useState(salaDoUrl)
  const guardada = haMesaGuardada()
  const [confirmar, setConfirmar] = useState(false)
  const tv = () => { acordarSom(); location.hash = '#/tv' }
  const entrar = (papel: string) => { location.href = `${location.pathname}?room=${codigo}#/${papel}` }
  return (
    <main className="mx-auto grid min-h-dvh max-w-7xl content-center items-center gap-10 p-6 md:grid-cols-2">
      <Focos />
      <RelogioGrande className="mx-auto hidden w-full max-w-lg text-[clamp(1rem,1.9vw,1.8rem)] md:flex" />
      <div className="space-y-8">
        <div className="space-y-3">
          <h1 className="titulo text-[clamp(3.4rem,8vw,8rem)] leading-none">NYE Party Hub</h1>
          <p className="max-w-[42ch] text-xl font-medium">Nove jogos para a noite de Passagem de Ano. Abre no PC ligado à TV e começa a jogar.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-amarelo min-h-14 text-lg" onClick={tv}>{guardada ? 'Continuar a noite' : 'Começar a festa'}</button>
          {guardada && !confirmar && <button className="btn min-h-14" onClick={() => setConfirmar(true)}>Começar do zero</button>}
          {confirmar && <button className="btn min-h-14 bg-laranja! text-ameixa" onClick={() => { apagarMesa(); tv() }}>Apagar grupo e pontos</button>}
        </div>
        <form className="painel space-y-3 p-5 lg:hidden" onSubmit={e => { e.preventDefault(); entrar('jogador') }}>
          <label className="block space-y-2"><span className="block">Estás no telemóvel? Escreve o código que está na TV</span>
            <input className="campo max-w-48 text-2xl font-bold uppercase tracking-widest" maxLength={4} autoComplete="off" autoCapitalize="characters" value={codigo}
              onChange={e => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></label>
          <div className="flex flex-wrap gap-3">
            <button className="btn" disabled={codigo.length !== 4}>Entrar para jogar</button>
            <button type="button" className="btn" disabled={codigo.length !== 4} onClick={() => entrar('comando')}>Ficar com o comando</button>
          </div>
        </form>
      </div>
    </main>
  )
}
