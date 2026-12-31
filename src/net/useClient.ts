import { useCallback, useEffect, useRef, useState } from 'react'
import Peer from 'peerjs'
import type { Action } from '../engine/types'
import { thawTimer, type Priv, type Pub } from '../engine/views'
import { guardar, meuToken, soRele } from '../lib/util'
import { releDisponivel, releTelemovel, type Canal } from './rele'
import { VERSAO, idDaSala, type Papel, type ParaTelemovel, type ParaTv } from './protocol'

export type Ligado = 'a ligar' | 'ligado' | 'sala não encontrada' | 'sem ligação'
interface Vista { pub: Pub; priv: Priv | null; peek: Priv | null; autorizado: boolean; manda: boolean; temPasse: boolean }

export function useClient(room: string, papel: Papel) {
  const conn = useRef<Canal | null>(null)
  const confirmar = useRef(() => {})
  const [estado, setEstado] = useState<Ligado>('a ligar')
  const [vista, setVista] = useState<Vista | null>(null)
  const [antigo, setAntigo] = useState<'tv' | 'telemovel' | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [errPasse, setErrPasse] = useState<string | null>(null)
  const enviar = useCallback((m: ParaTv) => { if (conn.current?.open) conn.current.send(m) }, [])

  useEffect(() => {
    let peer: Peer | null = null
    let fecharRele: (() => void) | null = null
    let fim = false
    let visto = Date.now()
    let vez = 0
    let espera: ReturnType<typeof setTimeout> | undefined
    let segundo: ReturnType<typeof setTimeout> | undefined
    /** canais abertos que ainda não responderam, cada um a repetir o pedido de entrada */
    const candidatos = new Map<Canal, ReturnType<typeof setInterval>>()
    let n: number | undefined
    const largarTudo = () => { clearTimeout(segundo); candidatos.forEach(i => clearInterval(i)); candidatos.clear(); conn.current = null; peer?.destroy(); peer = null; fecharRele?.(); fecharRele = null }
    const outra = (e: Ligado, ms: number) => {
      if (fim) return
      setEstado(e)
      clearTimeout(espera)
      espera = setTimeout(ligar, ms)
    }
    /** Tenta a ligação direta e, se ela não abrir logo, também o segundo caminho. Fica o primeiro que responder. */
    function ligar() {
      if (fim) return
      largarTudo()
      const esta = ++vez
      const atual = () => !fim && vez === esta
      espera = undefined
      visto = Date.now()
      const abriu = (c: Canal) => {
        if (!atual() || conn.current) return c.close()
        clearTimeout(espera)
        espera = undefined
        // a primeira mensagem pode perder-se: repete até a TV responder
        const ola = () => { c.send({ t: 'hello', papel, token: meuToken() } satisfies ParaTv) }
        ola()
        candidatos.set(c, setInterval(ola, 900))
      }
      const escolher = (c: Canal) => {
        conn.current = c
        clearTimeout(segundo)
        for (const [o, i] of candidatos) {
          clearInterval(i)
          if (o !== c) { o.send({ t: 'tchau' } satisfies ParaTv); setTimeout(() => o.close(), 500) }
        }
        candidatos.clear()
      }
      const dados = (c: Canal, raw: unknown) => {
        if (!atual()) return
        if (!conn.current && candidatos.has(c)) escolher(c)
        if (conn.current !== c) return
        visto = Date.now()
        const m = raw as ParaTelemovel
        if (m.t === 'view' && m.v !== VERSAO) { setAntigo((m.v ?? 0) < VERSAO ? 'tv' : 'telemovel'); return }
        // uma vista mais antiga do que a que já se tem chegou atrasada
        if (m.t === 'view' && n !== undefined && m.n < n) return
        if (m.t === 'view') { if (n === undefined) guardar('nye27-sala', room); setAntigo(null); n = m.n; setEstado('ligado'); setErro(null); setVista({ ...m, pub: thawTimer(m.pub, Date.now()) }) }
        if (m.t === 'passe') setErrPasse(m.msg)
        if (m.t === 'erro') setErro(m.msg)
      }
      const caiu = (c: Canal) => {
        if (!atual()) return
        clearInterval(candidatos.get(c))
        const ultimo = candidatos.delete(c) && candidatos.size === 0 && !conn.current
        if (ultimo || conn.current === c) outra('sem ligação', 300)
      }
      const abrirSegundo = () => {
        clearTimeout(segundo)
        if (atual() && !conn.current && !fecharRele && releDisponivel()) fecharRele = releTelemovel(room, { abriu, dados, caiu })
      }
      segundo = setTimeout(abrirSegundo, soRele ? 0 : 1200)
      if (soRele) return
      const p = (peer = new Peer())
      p.on('open', () => {
        if (!atual() || conn.current) return
        const c = p.connect(idDaSala(room), { reliable: true })
        c.on('open', () => abriu(c))
        c.on('data', raw => dados(c, raw))
        c.on('close', () => caiu(c))
      })
      p.on('error', e => {
        if (!atual() || conn.current) return
        abrirSegundo()
        if (candidatos.size) return
        outra(e.type === 'peer-unavailable' ? 'sala não encontrada' : 'sem ligação', 6000)
      })
    }
    // depois de cada toque, a TV responde logo; se a resposta se perdeu, pede-se outra vez sem esperar pelo pulso
    confirmar.current = () => { const antes = Date.now(); setTimeout(() => { if (!fim && visto < antes) enviar({ t: 'ping', n }) }, 700) }
    ligar()
    const pulso = setInterval(() => {
      enviar({ t: 'ping', n })
      if (espera === undefined && Date.now() - visto > 12000) outra('sem ligação', 0)
    }, 3000)
    const voltou = () => {
      if (document.visibilityState !== 'visible') return
      enviar({ t: 'ping', n })
      // se a TV não responder depressa ao desbloquear, liga de novo
      const antes = Date.now()
      setTimeout(() => { if (!fim && visto < antes) outra('sem ligação', 0) }, 2500)
    }
    document.addEventListener('visibilitychange', voltou)
    return () => {
      fim = true
      clearTimeout(espera); clearInterval(pulso)
      document.removeEventListener('visibilitychange', voltou)
      largarTudo()
    }
  }, [room, papel, enviar])

  const act = useCallback((action: Action) => { enviar({ t: 'act', action }); confirmar.current() }, [enviar])
  const entrar = useCallback((name: string) => { setErro(null); enviar({ t: 'join', name }) }, [enviar])
  const comandar = useCallback((passe: string) => { setErrPasse(null); enviar({ t: 'comandar', passe }) }, [enviar])
  const espreitar = useCallback((id: string | null) => enviar({ t: 'peek', id }), [enviar])
  const reagir = useCallback((e: number) => enviar({ t: 'reagir', e }), [enviar])
  const toques = useCallback((v: number) => enviar({ t: 'toques', v }), [enviar])
  return { antigo, estado, vista, erro, reagir, toques, act, entrar, espreitar, comandar, errPasse }
}
