import { useState } from 'react'
import { eIos, instalada, useInstalar, useVoltar } from '../lib/app'
import { eTelemovel } from '../lib/util'

/** No topo do telemóvel: tira o endereço da frente. Onde a página não o pode fazer (iPhone), explica como. */
export function BotaoInteiro({ room }: { room: string }) {
  const { ecraInteiro } = useInstalar()
  const [aberto, setAberto] = useState(false)
  useVoltar(aberto, () => setAberto(false))
  if (!eTelemovel() || instalada() || document.fullscreenElement) return null
  return (
    <>
      <button className="grid app-emoji size-11 shrink-0 place-items-center rounded-xl bg-ameixa text-amarelo" aria-label="Ecrã inteiro" onClick={() => (ecraInteiro ? ecraInteiro() : setAberto(true))}>
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>
      </button>
      {aberto && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-ameixa" role="dialog" aria-modal="true" aria-label="Ecrã inteiro">
          <div className="mx-auto max-w-xl space-y-5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3"><h2 className="font-letreiro text-2xl leading-tight text-amarelo">Ecrã inteiro</h2><button className="btn" onClick={() => setAberto(false)}>Fechar</button></div>
            <ComoApp room={room} />
          </div>
        </div>
      )}
    </>
  )
}

/** Convite para pôr o site no ecrã principal. Desaparece quando já se abriu pelo ícone. */
export function ComoApp({ room }: { room?: string }) {
  const { instalar, ecraInteiro } = useInstalar()
  if (instalada()) return null
  return (
    <section className="space-y-3 rounded-3xl bg-botao/60 p-4 text-base" aria-label="Usar como app">
      <h2 className="font-letreiro text-xl leading-tight text-amarelo">Usa isto como uma app</h2>
      {eIos() ? <>
        <p>No iPhone, só assim desaparece a barra do endereço:</p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>No Safari, toca em Partilhar, o quadrado com a seta para cima. Se não o vires, está no menu “⋯”.</li>
          <li>Escolhe “Adicionar ao ecrã principal”.</li>
          <li>Fecha este separador e abre o jogo pelo ícone novo.</li>
          <li>{room ? <>Escreve o teu nome. Se pedir o código, é <strong>{room}</strong>.</> : 'Escreve o código da TV e o teu nome.'}</li>
        </ol>
      </>
        : !instalar && <p>No menu do browser (⋮), escolhe “Adicionar ao ecrã principal”.</p>}
      {(instalar || ecraInteiro) && <div className="grid auto-cols-fr grid-flow-col gap-2">
        {instalar && <button type="button" className="btn btn-amarelo" onClick={instalar}>Instalar</button>}
        {ecraInteiro && <button type="button" className="btn" onClick={ecraInteiro}>Ecrã inteiro</button>}
      </div>}
    </section>
  )
}
