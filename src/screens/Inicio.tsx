import { useEffect, useMemo, useRef, useState } from 'react'
import { apagarMesa, podeApagarMesa, resumoMesa, temPasseGuardada } from '../net/useHost'
import { acordarSom } from '../lib/sound'
import { elenco } from '../lib/elenco'
import { MAX_PASSE } from '../net/passe'
import { Capa3D, Contagem, FOTO } from '../components/Capa3D'
import { ComoApp } from '../components/ComoApp'
import { juntar } from '../components/Votos'
import { eTelemovel, ler, salaDoUrl } from '../lib/util'


function InicioTv() {
  const mesa = useMemo(resumoMesa, [])
  const gente = useMemo(() => elenco(mesa?.gente ?? []), [mesa])
  const [confirmar, setConfirmar] = useState(false)
  const [passe, setPasse] = useState('')
  const [errada, setErrada] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const tv = () => { acordarSom(); location.hash = '#/tv' }
  const perguntar = () => { setPasse(''); setErrada(false); setConfirmar(true) }
  const apagar = (e: React.FormEvent) => { e.preventDefault(); if (!podeApagarMesa(passe)) { setPasse(''); return setErrada(true) } apagarMesa(); tv() }
  // como numa consola: setas para escolher, Espaço ou Enter para entrar
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
      const itens = [...(menu.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])], i = itens.indexOf(document.activeElement as HTMLElement)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); itens[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length]?.focus() }
      else if (e.key === 'Escape') setConfirmar(false)
      else if (e.key === ' ' && !e.repeat && i < 0 && !confirmar) { e.preventDefault(); tv() }
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [confirmar])
  const n = mesa?.gente.length ?? 0
  return (
    <main className="capa">
      <div className="absolute inset-0" aria-hidden="true"><Capa3D gente={gente} /></div>
      <div className="capa-veu" />
      <div className="capa-texto">
        <h1 className="montra-titulo capa-titulo">NYE<br />Party Hub</h1>
        <Contagem />
        {confirmar ? (
          <form key="confirmar" className="capa-menu" onSubmit={apagar} ref={menu as never}>
            <p className="capa-aviso">{n ? `Vais apagar ${n === 1 ? 'a pessoa do grupo' : `as ${n} pessoas do grupo`} e todos os pontos.` : 'Vais apagar a sala guardada neste computador.'}</p>
            {temPasseGuardada() && <input className="campo max-w-88" type="password" autoFocus autoComplete="off" aria-label="Palavra-passe do comando" placeholder="Palavra-passe do comando" maxLength={MAX_PASSE} value={passe} onChange={e => { setPasse(e.target.value); setErrada(false) }} />}
            {errada && <p role="alert" className="font-semibold">Palavra-passe errada. A sala não foi apagada.</p>}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button className="consola-principal capa-perigo">Apagar tudo</button>
              <button type="button" className="capa-item" onClick={() => setConfirmar(false)}>Voltar atrás</button>
            </div>
          </form>
        ) : (
          <div key="menu" className="capa-menu" ref={menu}>
            <button className="consola-principal" onClick={tv}>{mesa ? 'Continuar a noite' : 'Começar a festa'}<kbd>Espaço</kbd></button>
            {mesa && n > 0 && <p className="capa-guardado">{n === 1 ? '1 pessoa' : `${n} pessoas`} no grupo.{mesa.frente.length > 0 && mesa.frente.length < 4 && <> {juntar(mesa.frente.map(p => p.name))} {mesa.frente.length > 1 ? 'vão' : 'vai'} à frente com {mesa.pontos === 1 ? '1 ponto' : `${mesa.pontos} pontos`}.</>}</p>}
            {mesa && <button className="capa-item" onClick={perguntar}>Começar do zero</button>}
          </div>
        )}
      </div>
    </main>
  )
}

/** No telemóvel não há capa ao vivo: quem chega quer entrar depressa. */
function InicioTelemovel() {
  const [codigo, setCodigo] = useState(() => salaDoUrl || ler<string>('nye27-sala') || '')
  const campo = useRef<HTMLInputElement>(null)
  const entrar = (papel: string) => { location.href = `${location.pathname}?room=${codigo}#/${papel}` }
  const pronto = codigo.length === 4
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col bg-ameixa">
      <div className="capa-foto"><img src={FOTO} alt="" /><h1 className="montra-titulo">NYE<br />Party Hub</h1></div>
      <div className="flex flex-1 flex-col gap-6 px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <Contagem />
        <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (pronto) entrar('jogador') }}>
          <label className="block space-y-3"><span className="block text-xl font-semibold">Escreve o código que está na TV</span>
            <span className="codigo" data-cheio={pronto || undefined}>
              {[0, 1, 2, 3].map(i => <span key={i} aria-hidden="true" data-vez={i === Math.min(codigo.length, 3) || undefined}>{codigo[i]}</span>)}
              <input ref={campo} maxLength={4} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="characters" enterKeyHint="go" aria-label="Código da TV" value={codigo}
                onChange={e => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} onFocus={e => { const x = e.currentTarget; setTimeout(() => x.setSelectionRange(4, 4), 0) }} />
            </span></label>
          <button className="btn btn-amarelo min-h-16 w-full font-letreiro! text-2xl font-normal!" disabled={!pronto}>Entrar para jogar</button>
          <button type="button" className="btn min-h-14 w-full" disabled={!pronto} onClick={() => entrar('comando')}>Ficar com o comando</button>
        </form>
        <ComoApp />
      </div>
    </main>
  )
}

export const Inicio = () => (eTelemovel() ? <InicioTelemovel /> : <InicioTv />)
