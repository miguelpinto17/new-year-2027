import { Component, type ReactNode } from 'react'

/** Se algo rebentar, explica o que fazer em vez de deixar o ecrã vazio. */
export class Protecao extends Component<{ children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false }
  static getDerivedStateFromError() { return { falhou: true } }
  render() {
    if (!this.state.falhou) return this.props.children
    return <Recado titulo="Algo correu mal" texto="Atualiza a página para voltares ao jogo. Se continuar, atualiza também a página no PC da TV." />
  }
}
export function Recado({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-4 p-6" role="alert">
      <h1 className="font-letreiro text-3xl leading-tight">{titulo}</h1>
      <p className="text-lg">{texto}</p>
      <button className="btn btn-amarelo min-h-14 text-lg" onClick={() => location.reload()}>Atualizar a página</button>
    </main>
  )
}
