import { eIos, instalada, useInstalar } from '../lib/app'

/** Convite para pôr o site no ecrã principal. Desaparece quando já se abriu pelo ícone. */
export function ComoApp({ room }: { room?: string }) {
  const { instalar, ecraInteiro } = useInstalar()
  if (instalada()) return null
  return (
    <section className="space-y-3 rounded-3xl bg-botao/60 p-4 text-base" aria-label="Usar como app">
      <h2 className="font-letreiro text-xl leading-tight text-amarelo">Usa isto como uma app</h2>
      {eIos() ? <p>No Safari, toca em Partilhar e escolhe “Adicionar ao ecrã principal”. Depois abre pelo ícone{room ? <> e escreve o código <strong>{room}</strong></> : ' e escreve o código da TV'}.</p>
        : !instalar && <p>No menu do browser (⋮), escolhe “Adicionar ao ecrã principal”.</p>}
      {(instalar || ecraInteiro) && <div className="grid auto-cols-fr grid-flow-col gap-2">
        {instalar && <button type="button" className="btn btn-amarelo" onClick={instalar}>Instalar</button>}
        {ecraInteiro && <button type="button" className="btn" onClick={ecraInteiro}>Ecrã inteiro</button>}
      </div>}
    </section>
  )
}
