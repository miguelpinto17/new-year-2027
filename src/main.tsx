import { createRoot } from 'react-dom/client'
import '@fontsource/shrikhand/latin-400.css'
import '@fontsource-variable/rubik'
import './index.css'
import { Protecao } from './components/Protecao'
import { eIos, prepararApp } from './lib/app'
import { eTelemovel, salaDoUrl, useHash } from './lib/util'
import { Inicio } from './screens/Inicio'
import { Telemovel } from './screens/Telemovel'
import { Tv } from './screens/Tv'

function App() {
  const rota = useHash()
  if (rota === 'tv' && !eTelemovel()) return <Tv />
  if ((rota === 'comando' || rota === 'jogador') && salaDoUrl.length === 4) return <Telemovel key={rota} room={salaDoUrl} papel={rota} />
  return <Inicio />
}

prepararApp()
// iPhone e iPad têm botões de vidro; os outros, em relevo. ?estilo=ios ou ?estilo=android mostra um deles em qualquer aparelho
const estilo = new URLSearchParams(location.search).get('estilo')
document.documentElement.classList.toggle('vidro', estilo ? estilo === 'ios' : eIos())
createRoot(document.getElementById('root')!).render(<Protecao><App /></Protecao>)
