import { useEffect, useRef, useState } from 'react'
import { faltaParaMeiaNoite, festa, useTick } from '../lib/util'
import { tocar } from '../lib/sound'
import { Bola, Focos } from './Pista'

/** Relógio com 12 passas no lugar das horas. */
export function Passas({ comidas = 0, volta = 0, children, className = '' }: {
  comidas?: number; volta?: number; children?: React.ReactNode; className?: string
}) {
  const R = 78
  const arco = 2 * Math.PI * 60
  return (
    <div className={`relative aspect-square ${className}`}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <radialGradient id="passa" cx="35%" cy="30%">
            <stop offset="0" stopColor="#ff9ad0" /><stop offset=".45" stopColor="#d43a95" /><stop offset="1" stopColor="#8a1a6b" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="97" fill="#2a0038" stroke="#ffe600" strokeWidth="4" />
        <circle cx="100" cy="100" r="60" fill="none" stroke="#5a1478" strokeWidth="3" />
        <circle cx="100" cy="100" r="60" fill="none" stroke="#ffe600" strokeWidth="3" strokeLinecap="round"
          strokeDasharray={`${arco * volta} ${arco}`} transform="rotate(-90 100 100)" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = ((i + 1) * 30 * Math.PI) / 180
          return (
            <g key={i} transform={`translate(${100 + R * Math.sin(a)} ${100 - R * Math.cos(a)}) rotate(${i * 47})`}>
              {i < comidas
                ? <ellipse rx="8.5" ry="6.5" fill="none" stroke="#b98aff" strokeOpacity=".7" strokeDasharray="2 2.5" />
                : <>
                    <path d="M-10 0C-11-4-7-6-5-7C-2-9 1-6 4-7C8-7 9-4 10-1C12 2 8 4 7 6C4 9 1 6-2 7.500C-6 9-8 5-10 0Z" fill="url(#passa)" />
                    <path d="M-6-3Q-3-1-4 2M-1-5Q1-2-1 0T0 5M4-4Q3-1 6 0M3 5Q4 3 3 2M-7 3L-5 4" fill="none" stroke="#4a0540" strokeWidth="1" strokeLinecap="round" />
                  </>}
            </g>
          )
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

const dois = (n: number) => String(n).padStart(2, '0')
function partes(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 }
}
export function textoFalta(ms: number) {
  if (ms <= 0) return 'Feliz 2027!'
  const { d, h, m, s } = partes(ms)
  return `${d ? `${d} d ` : ''}${dois(h)}:${dois(m)}:${dois(s)}`
}

/** Cada algarismo tem largura fixa para a contagem não tremer. */
const Digitos = ({ texto }: { texto: string }) => <>{[...texto].map((x, i) => <span key={i} className={/\d/.test(x) ? 'digito' : ''}>{x}</span>)}</>

/** Bola de espelhos pendurada no teto, com a contagem por baixo. */
export function RelogioGrande({ className = '' }: { className?: string }) {
  useTick()
  const ms = faltaParaMeiaNoite()
  const { d, h, m, s } = partes(ms)
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative w-[74%]">
        <span className="absolute bottom-[99%] left-1/2 h-screen w-[0.4em] -translate-x-1/2 bg-ameixa" aria-hidden="true" />
        <Bola className="block w-full" />
      </div>
      <div role="timer" className="painel relative -mt-[10%] w-full px-[1em] py-[0.8em] text-center">
        {ms > 0 && <p className="font-semibold">{d > 0 ? `${d === 1 ? 'Falta 1 dia' : `Faltam ${d} dias`} e` : 'Faltam'}</p>}
        <div className="@container"><p className="whitespace-nowrap font-letreiro text-[19cqw] leading-tight text-amarelo">{ms > 0 ? <Digitos texto={`${dois(h)}:${dois(m)}:${dois(s)}`} /> : 'Feliz 2027!'}</p></div>
      </div>
    </div>
  )
}

export function RelogioPequeno() {
  useTick()
  return <span role="timer" className="font-bold tabular-nums text-amarelo">{textoFalta(faltaParaMeiaNoite())}</span>
}

/** Nos últimos 12 segundos tapa tudo: uma badalada, uma passa. */
export function MeiaNoite({ aoComecar, previsoes, abrir }: { aoComecar: () => void; previsoes: number; abrir: () => void }) {
  useTick(100)
  const [fechado, setFechado] = useState(false)
  const ms = faltaParaMeiaNoite()
  const ativo = ms <= 12000 && ms > -120000
  const comidas = ms > 0 ? Math.min(12, 12 - Math.ceil(ms / 1000) + 1) : 12
  const ultima = useRef(ativo ? comidas : 0)
  const celebrou = useRef(ms <= 0)
  const inicio = useRef(aoComecar)
  inicio.current = aoComecar

  useEffect(() => { if (ativo) inicio.current() }, [ativo])
  useEffect(() => {
    if (ativo && ms > 0 && comidas !== ultima.current) { ultima.current = comidas; tocar('badalada') }
    if (ms <= 0 && !celebrou.current) { celebrou.current = true; tocar('meiaNoite'); festa(true) }
  })
  useEffect(() => {
    if (!ativo || ms > 0 || fechado) return
    // quem estava a carregar em teclas na contagem não deve fechar a festa sem querer
    const f = () => { if (faltaParaMeiaNoite() < -4000) setFechado(true) }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [ativo, ms > 0, fechado])

  if (!ativo || fechado) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-rosa p-6" role="alertdialog" aria-label="Meia-noite">
      <Focos />
      <div className="flex flex-col items-center gap-[3vh]">
        <Passas comidas={comidas} volta={comidas / 12} className="w-[min(72vh,86vw)]">
          {ms > 0
            ? <div className="font-letreiro text-[min(24vh,28vw)] leading-none text-amarelo">{Math.ceil(ms / 1000)}</div>
            : <div className="font-letreiro text-[min(11vh,13vw)] leading-none text-amarelo">Feliz<br />2027</div>}
        </Passas>
        {ms > 0
          ? <p className="tv-texto">Uma passa e um desejo a cada badalada</p>
          : <div className="flex flex-wrap justify-center gap-3">
              {previsoes > 0 && <button className="btn btn-amarelo tv-texto" onClick={() => { setFechado(true); abrir() }}>Abrir as previsões</button>}
              <button className={`btn tv-texto ${previsoes > 0 ? '' : 'btn-amarelo'}`} onClick={() => setFechado(true)}>Voltar à festa</button>
            </div>}
      </div>
    </div>
  )
}
