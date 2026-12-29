import { memo } from 'react'
import { naipes } from '../lib/jogos'

const COXA = 'M-10 -14C-13 2-7 18-5 31L5 31C8 18 12 2 9 -14Z'
const CANELA = 'M-5 -3L-3.4 24L-5 31H6L3.6 24L5 -3Z'

/** Perna com anca e joelho. O atraso diz em que momento do galope ela está. */
function Perna({ x, y, tipo, atraso, cor, meia, casco }: { x: number; y: number; tipo: 'frente' | 'tras'; atraso: number; cor: string; meia: string; casco: string }) {
  const d = { animationDelay: `${-atraso}s` }
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={`cv-coxa cv-${tipo}`} style={d}>
        <path d={COXA} fill={cor} />
        <g transform="translate(0 30)">
          <g className={`cv-canela cv-${tipo}-j`} style={d}>
            <circle r="5.4" fill={cor} />
            <path d={CANELA} fill={cor} />
            <path d="M-3.9 15H4.2L3.6 24L6 31H-5L-3.4 24Z" fill={meia} />
            <path d="M-5.5 30H6L8.500 37H-6.500Z" fill={casco} />
          </g>
        </g>
      </g>
    </g>
  )
}

/** Cavalo e jóquei de perfil, virados para a direita. */
export const Cavalo = memo(function Cavalo({ naipe, correr = false, className = '', style }: { naipe: number; correr?: boolean; className?: string; style?: React.CSSProperties }) {
  const n = naipes[naipe]
  const { pelo, sombra, crina, meia, focinho } = n.pelagem
  const casco = '#2a1a22'
  return (
    <svg viewBox="0 0 250 172" className={`cv ${correr ? 'cv-corre' : ''} ${className}`} style={{ ['--cv-fase' as string]: `${-naipe * 0.13}s`, ...style }} role="img" aria-label={`${n.cavalo}, o cavalo de ${n.nome}`}>
      <g className="cv-corpo">
        <Perna x={72} y={94} tipo="tras" atraso={0.09} cor={sombra} meia={sombra} casco={casco} />
        <Perna x={150} y={98} tipo="frente" atraso={0.35} cor={sombra} meia={sombra} casco={casco} />
        <g transform="translate(50 66)"><path className="cv-cauda" d="M4 -5C-10 -16-26 -9-36 2C-42 9-50 8-55 5C-51 17-40 22-29 18C-33 25-41 28-46 28C-32 36-14 25-7 12C-4 7 1 6 5 6Z" fill={crina} /></g>
        <Perna x={64} y={92} tipo="tras" atraso={0} cor={pelo} meia={meia} casco={casco} />
        <Perna x={144} y={98} tipo="frente" atraso={0.26} cor={pelo} meia={meia} casco={casco} />
        {/* tronco, pescoço e cabeça */}
        <path d="M46 66C54 53 72 53 88 58C104 62 120 61 133 56C147 49 158 34 172 23C178 18 186 16 193 20C204 26 214 38 223 47C229 53 226 62 218 62C210 62 203 58 196 56C190 55 185 57 182 62C176 74 172 88 164 100C156 112 140 114 124 112C106 110 92 105 78 109C60 113 44 104 42 86C41 78 42 72 46 66Z" fill={pelo} />
        <path d="M78 109C92 105 106 110 124 112C140 114 156 112 164 100C150 105 134 103 118 100C102 97 88 99 78 109Z" fill={sombra} opacity=".55" />
        <path d="M58 66C52 76 53 90 62 99" fill="none" stroke={sombra} strokeWidth="2.500" strokeLinecap="round" opacity=".7" />
        <path d="M183 60C178 56 177 48 181 43" fill="none" stroke={sombra} strokeWidth="2.500" strokeLinecap="round" opacity=".7" />
        <path d="M209 34C216 40 222 46 224 50C228 56 225 62 218 62C212 62 208 60 206 57C211 51 212 43 209 34Z" fill={focinho} />
        <path d="M178 22L177 6L187 17Z" fill={pelo} /><path d="M185 19L189 5L194 20Z" fill={sombra} />
        <ellipse cx="195" cy="33" rx="3.400" ry="3.800" fill="#1a0a14" /><circle cx="196.200" cy="31.700" r="1.200" fill="#fff" />
        <ellipse cx="220" cy="51" rx="1.700" ry="2.400" fill="#1a0a14" />
        <path d="M212 58C216 59 220 58 223 56" fill="none" stroke="#1a0a14" strokeWidth="1.500" strokeLinecap="round" opacity=".7" />
        <path className="cv-crina" d="M190 17C183 10 174 13 168 20C158 23 152 32 146 38C138 41 133 48 127 57C135 59 141 57 145 53C147 57 152 55 154 48C158 50 163 45 164 39C169 40 173 34 175 28C181 29 187 24 190 17Z" fill={crina} />
        {/* arreios e manta */}
        <path d="M200 26L193 55M186 42L208 45M208 45L212 33M208 45C190 62 166 60 146 47" fill="none" stroke={n.cor} strokeWidth="2.800" strokeLinecap="round" />
        <path d="M86 57C98 61 112 61 123 59L127 88C113 93 97 92 84 88Z" fill={n.cor} />
        <text x="105" y="83" textAnchor="middle" fontSize="25" fill="#2a0038">{n.g}</text>
        {/* jóquei */}
        <g className="cv-joquei">
          <path d="M96 50C104 58 116 58 122 66L114 82L121 86" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M118 73L113 83L122 87" fill="none" stroke="#2a0038" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M88 49C90 33 108 22 126 22C134 23 135 33 129 38C119 43 111 55 100 57C92 58 88 55 88 49Z" fill={n.cor} />
          <path d="M104 27C110 34 112 42 110 50L118 44C119 36 117 28 114 24Z" fill="#fff" />
          <path d="M126 31L134 44L149 46" fill="none" stroke={n.cor} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="150" cy="46" r="4" fill="#f0b48c" />
          <circle cx="138" cy="19" r="9.500" fill="#f0b48c" />
          <path d="M127 19C126 7 146 3 150 15L156 18C152 21 146 19 141 18C137 18 133 21 127 19Z" fill={n.cor} />
          <path d="M127 19C133 21 137 18 141 18" fill="none" stroke="#2a0038" strokeWidth="2" />
        </g>
      </g>
    </svg>
  )
})
