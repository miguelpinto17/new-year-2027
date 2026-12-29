import { memo } from 'react'

const LUZES = ['#ffe600', '#00d9ff', '#ff6a00', '#b6f500', '#ff4fb0', '#8a3dff']
const rad = (g: number) => (g * Math.PI) / 180

/** Fundo da TV: focos de luz a sair do teto. */
export const Focos = memo(function Focos() {
  const cores = ['#8a3dff', '#ff6a00', '#ff5fb8']
  return (
    <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" className="pointer-events-none fixed inset-0 -z-10 size-full bg-rosa" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => {
        const p = (g: number) => `${960 + 2300 * Math.sin(rad(g))} ${-60 - 2300 * Math.cos(rad(g))}`
        return <path key={i} d={`M960 -60L${p(96 + i * 21)}L${p(103 + i * 21)}Z`} fill={cores[i % 3]} opacity=".32" />
      })}
    </svg>
  )
})

/** Chão de discoteca. Enche o elemento onde é posto. */
export const Chao = memo(function Chao() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-ameixa" aria-hidden="true">
      <div className="chao">
        {Array.from({ length: 80 }, (_, i) => (
          <i key={i} style={{ background: LUZES[(i * 7 + Math.floor(i / 16) * 3) % 6], animationDelay: `-${((i * 0.74) % 4.8).toFixed(2)}s` }} />
        ))}
      </div>
    </div>
  )
})

const FILAS = 13
const COLUNAS = 22
const BRILHO = ['#ffffff', '#e9ddff', '#c9b6f2', '#a48be0', '#7b5cc9']
const espelhos = Array.from({ length: FILAS * COLUNAS }, (_, n) => {
  const i = Math.floor(n / COLUNAS)
  const j = n % COLUNAS
  const lat = [-90 + (i * 180) / FILAS, -90 + ((i + 1) * 180) / FILAS]
  const lon = [-90 + (j * 180) / COLUNAS, -90 + ((j + 1) * 180) / COLUNAS]
  const p = (a: number, o: number) => `${(97 * Math.cos(rad(a)) * Math.sin(rad(o))).toFixed(2)} ${(97 * Math.sin(rad(a))).toFixed(2)}`
  const cor = (i * 31 + j * 17 + i * j * 5) % 11 < 3 ? LUZES[(i + j) % 6] : BRILHO[Math.min(4, Math.round(Math.hypot(i - 3, (j - 7) * 0.62) / 2.3))]
  return { d: `M${p(lat[0], lon[0])}L${p(lat[0], lon[1])}L${p(lat[1], lon[1])}L${p(lat[1], lon[0])}Z`, cor }
})
export const Bola = memo(function Bola({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden="true">
      <circle r="100" fill="#3a0a4d" />
      {espelhos.map((e, i) => <path key={i} d={e.d} fill={e.cor} stroke="#3a0a4d" strokeWidth=".9" />)}
    </svg>
  )
})
