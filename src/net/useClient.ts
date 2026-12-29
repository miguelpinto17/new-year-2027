import { useCallback, useEffect, useRef, useState } from 'react'
import Peer, { type DataConnection } from 'peerjs'
import type { Action } from '../engine/types'
import { thawTimer, type Priv, type Pub } from '../engine/views'
import { meuToken } from '../lib/util'
import { idDaSala, type Papel, type ParaTelemovel, type ParaTv } from './protocol'

export type Ligado = 'a ligar' | 'ligado' | 'sala não encontrada' | 'sem ligação'
interface Vista { pub: Pub; priv: Priv | null; peek: Priv | null; autorizado: boolean }

export function useClient(room: string, papel: Papel) {
  const conn = useRef<DataConnection | null>(null)
  const [estado, setEstado] = useState<Ligado>('a ligar')
  const [vista, setVista] = useState<Vista | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const enviar = useCallback((m: ParaTv) => { if (conn.current?.open) void conn.current.send(m) }, [])

  useEffect(() => {
    let peer: Peer | null = null
    let fim = false
    let visto = Date.now()
    let espera: ReturnType<typeof setTimeout> | undefined
    const outra = (e: Ligado, ms: number) => {
      if (fim) return
      setEstado(e)
      clearTimeout(espera)
      espera = setTimeout(ligar, ms)
    }
    function ligar() {
      if (fim) return
      espera = undefined
      visto = Date.now()
      peer?.destroy()
      const p = (peer = new Peer())
      const atual = () => !fim && peer === p
      p.on('open', () => {
        if (!atual()) return
        const c = (conn.current = p.connect(idDaSala(room), { reliable: true }))
        c.on('open', () => { visto = Date.now(); void c.send({ t: 'hello', papel, token: meuToken() } satisfies ParaTv) })
        c.on('data', raw => {
          if (!atual()) return
          visto = Date.now()
          const m = raw as ParaTelemovel
          if (m.t === 'view') { setEstado('ligado'); setErro(null); setVista({ ...m, pub: thawTimer(m.pub, Date.now()) }) }
          if (m.t === 'erro') setErro(m.msg)
        })
        c.on('close', () => { if (atual()) outra('sem ligação', 1500) })
      })
      p.on('error', e => { if (atual()) outra(e.type === 'peer-unavailable' ? 'sala não encontrada' : 'sem ligação', 3000) })
    }
    ligar()
    const pulso = setInterval(() => {
      enviar({ t: 'ping' })
      if (espera === undefined && Date.now() - visto > 12000) outra('sem ligação', 0)
    }, 3000)
    const voltou = () => {
      if (document.visibilityState !== 'visible') return
      enviar({ t: 'ping' })
      // se a TV não responder depressa ao desbloquear, liga de novo
      const antes = Date.now()
      setTimeout(() => { if (!fim && visto < antes) outra('sem ligação', 0) }, 2500)
    }
    document.addEventListener('visibilitychange', voltou)
    return () => {
      fim = true
      clearTimeout(espera); clearInterval(pulso)
      document.removeEventListener('visibilitychange', voltou)
      peer?.destroy()
    }
  }, [room, papel, enviar])

  const act = useCallback((action: Action) => enviar({ t: 'act', action }), [enviar])
  const entrar = useCallback((name: string) => { setErro(null); enviar({ t: 'join', name }) }, [enviar])
  const espreitar = useCallback((id: string | null) => enviar({ t: 'peek', id }), [enviar])
  return { estado, vista, erro, act, entrar, espreitar }
}
