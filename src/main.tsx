import { createRoot } from 'react-dom/client'
import '@fontsource/shrikhand/latin-400.css'
import '@fontsource-variable/rubik'
import './index.css'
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

createRoot(document.getElementById('root')!).render(<App />)
