import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Peer from 'peerjs'
import { initial, performer, recuperar, reduce, sameName, timeLeft, ritmo } from '../engine/reducer'
import { eGrupo, PASSO_MS } from '../engine/grupo'
import type { Action, State } from '../engine/types'
import { freezeTimer, privateView, publicView } from '../engine/views'
import { faltaParaMeiaNoite, guardar, ler } from '../lib/util'
import { releDisponivel, releTv, type Canal } from './rele'
import { conferir, limparPasse, MIN_PASSE } from './passe'
import { VERSAO, idDaSala, lerAcao, novaSala, REACOES, type Reacao, type Papel, type ParaTelemovel, type ParaTv } from './protocol'

const CHAVE = 'nye27-mesa'
/** Nenhum duelo surpresa pode estragar a contagem. */
const longeDaMeiaNoite = () => Math.abs(faltaParaMeiaNoite()) > 4 * 60_000
interface Guardado { room: string; state: State; claims: Record<string, string>; cmd: string | null; passe?: string | null }
interface Ligacao { conn: Canal; papel: Papel; token: string; peek: string | null; visto: number; reagiu?: number }

/** O que a página inicial mostra da noite guardada neste computador. */
export function resumoMesa() {
  const g = ler<Guardado>(CHAVE)
  if (!g?.state?.players) return null
  const s = recuperar(g.state), pontos = (id: string) => s.pontos[id] ?? 0, ps = [...s.players].sort((a, b) => pontos(b.id) - pontos(a.id))
  const max = ps.length ? pontos(ps[0].id) : 0, frente = max > 0 ? ps.filter(p => pontos(p.id) === max) : []
  return { sala: g.room, gente: s.players, frente, pontos: max }
}
/** Com passe, só quem a sabe apaga a sala. */
export const podeApagarMesa = (tentativa: string) => { const p = ler<Guardado>(CHAVE)?.passe; return !p || limparPasse(tentativa) === p }
export const temPasseGuardada = () => !!ler<Guardado>(CHAVE)?.passe
export const apagarMesa = () => { try { localStorage.removeItem(CHAVE) } catch { /* nada a apagar */ } }

/** O PC é a única fonte de verdade: guarda o estado e responde aos telemóveis. */
export function useHost() {
  const ref = useRef<Guardado>(null as unknown as Guardado)
  const guardada = useRef(false)
  if (!ref.current) {
    const g = ler<Guardado>(CHAVE)
    guardada.current = g !== null
    // um comando dado por uma versão antiga, sem passe, deixa de valer
    ref.current = g ? { ...g, cmd: g.passe ? g.cmd : null, state: recuperar(g.state) } : { room: novaSala(), state: initial(), claims: {}, cmd: null }
  }
  const ligs = useRef(new Map<Canal, Ligacao>())
  const [state, setState] = useState(ref.current.state)
  const [room, setRoom] = useState(ref.current.room)
  const [rele, setRele] = useState(false)
  // o segundo caminho só abre quando o código é mesmo desta TV, ou se o servidor do primeiro não responder
  const [podeRele, setPodeRele] = useState(false)
  const [rede, setRede] = useState<'a ligar' | 'ligada' | 'sem rede'>('a ligar')
  const [online, setOnline] = useState<string[]>([])
  const [comando, setComando] = useState(false)
  const [temPasse, setTemPasse] = useState(!!ref.current.passe)

  const api = useMemo(() => {
    const r = ref.current
    const vivas = () => [...ligs.current.values()]
    const existe = (id: string | undefined) => r.state.players.some(p => p.id === id)
    const jogadorDe = (l: Ligacao) => (existe(r.claims[l.token]) ? r.claims[l.token] : null)
    const ligados = () => [...new Set(vivas().map(jogadorDe).filter(x => x !== null))]
    /** quem está ligado e não disse “Já venho”: só estes são chamados e só por estes se espera */
    const ativos = () => ligados().filter(id => !r.state.fora.includes(id))
    const manda = (l: Ligacao) => !!r.passe && l.token === r.cmd
    const falhas = new Map<string, number>()
    const enviar = (l: Ligacao, m: ParaTelemovel) => { if (l.conn.open) try { void l.conn.send(m) } catch { /* fechou entretanto */ } }

    let n = Date.now()
    let breve: ReturnType<typeof setTimeout> | undefined
    const mostrar = (ls: Ligacao[], on = ligados()) => {
      const pub = freezeTimer(publicView(r.state, on), Date.now())
      for (const l of ls) {
        const eu = jogadorDe(l)
        const podeVer = manda(l) && l.peek && existe(l.peek) && !on.includes(l.peek)
        enviar(l, {
          t: 'view', v: VERSAO, n, pub, priv: eu ? privateView(r.state, eu, Date.now()) : null,
          peek: podeVer ? { ...privateView(r.state, l.peek!, Date.now()), frases: [], ficha: null, missoes: [], enviada: null, missaoNaTv: null, meuNumero: null, previsoes: [], minhaPrevisao: false } : null, autorizado: l.papel === 'jogador' || manda(l), manda: manda(l), temPasse: !!r.passe,
        })
      }
    }
    const difundir = () => {
      clearTimeout(breve); breve = undefined
      n++
      const on = ligados()
      mostrar(vivas(), on)
      setOnline(on)
      setComando(vivas().some(manda))
    }
    /** Junta várias chegadas e saídas num só envio, para não afogar os servidores gratuitos. */
    const emBreve = () => { breve ??= setTimeout(difundir, 400) }
    /** o que cada telemóvel já tocou nesta ronda; não passa pelo estado para não obrigar a um envio por toque */
    let tocados: Record<string, number> = {}
    const aTocar = (s: State) => (eGrupo(s.game) && s.game.phase === 'jogo') || (s.game?.kind === 'cavalos' && s.game.phase === 'corrida')
    const act = (a: Action) => {
      const antes = r.state
      r.state = reduce(antes, a, { now: Date.now(), rand: Math.random, online: longeDaMeiaNoite() || a.type === 'duelo' ? ativos() : [], sossego: !longeDaMeiaNoite(), falta: faltaParaMeiaNoite(), telemoveis: ativos().length, ligados: ativos() })
      if (r.state === antes) return
      if (!aTocar(antes)) tocados = {}
      guardar(CHAVE, r)
      setState(r.state)
      difundir()
    }
    const autorizar = (token: string) => { r.cmd = token; guardar(CHAVE, r); difundir() }
    /** Devolve se ficou guardada. Vazia tira a passe. */
    const mudarPasse = (nova: string) => {
      const p = limparPasse(nova)
      if (p && p.length < MIN_PASSE) return false
      r.passe = p || null
      falhas.clear()
      // passe nova ou apagada: quem comandava perde o comando
      r.cmd = null
      guardar(CHAVE, r)
      setTemPasse(!!p)
      difundir()
      return true
    }
    const entrar = (l: Ligacao, nome: string) => {
      const acha = () => r.state.players.find(p => sameName(p.name, nome))
      let p = acha()
      if (p && vivas().some(o => o.token !== l.token && jogadorDe(o) === p!.id))
        return enviar(l, { t: 'erro', msg: `${p.name} já está noutro telemóvel. Escolhe outro nome.` })
      if (!p) { act({ type: 'player.add', name: nome }); p = acha() }
      if (!p) return enviar(l, { t: 'erro', msg: r.state.aviso ?? 'Escreve um nome para entrar.' })
      for (const [t, id] of Object.entries(r.claims)) if (id === p.id) delete r.claims[t]
      r.claims[l.token] = p.id
      guardar(CHAVE, r)
      if (r.state.fora.includes(p.id)) act({ type: 'player.fora', playerId: p.id, fora: false })
      else difundir()
    }
    const permitido = (l: Ligacao, a: Action) => {
      if (manda(l)) return true
      const eu = jogadorDe(l)
      if (!eu) return false
      if (['ponte.escolher', 'luz.apanhado', 'bomba.passar', 'cadeira.sentar', 'laser.toque', 'chao.escolher', 'duelo.aposta', 'duelo.jogada', 'duelo.recusar', 'roda.girar', 'missao.nova', 'missao.feita', 'missao.recusar', 'missao.tirar', 'missao.reparei', 'missao.julgar', 'missao.acusar', 'missao.escolher', 'previsao.nova', 'previsao.tirar', 'previsao.votar', 'ficha.responder', 'ficha.trocar', 'frase.nova', 'frase.tirar', 'player.avatar', 'player.aspeto', 'player.fora', 'desafio.novo', 'desafio.votar', 'desafio.voto', 'desafio.recusar', 'desafio.limite', 'desafio.numero'].includes(a.type) || a.type === 'words.submit' || a.type.startsWith('duelo.p') || a.type === 'duelo.valor' || a.type === 'imp.seen' || a.type === 'imp.vote' || a.type === 'bet' || a.type === 'card.vote' || a.type === 'quiz.answer') return 'playerId' in a && a.playerId === eu
      const g = r.state.game
      if (g?.kind !== 'palavras' || performer(r.state, g)?.id !== eu) return false
      return a.type === 'word.got' || (a.type === 'next' && g.phase === 'pronto')
    }
    const receber = (conn: Canal, raw: unknown) => {
      if (typeof raw !== 'object' || raw === null) return
      const m = raw as ParaTv
      const l = ligs.current.get(conn)
      if (m.t === 'hello') {
        if (!l && ligs.current.size >= 40) return conn.close()
        if (typeof m.token !== 'string' || (m.papel !== 'comando' && m.papel !== 'jogador')) return
        const nova: Ligacao = { conn, papel: m.papel, token: m.token, peek: null, visto: Date.now() }
        ligs.current.set(conn, nova)
        // ler o código do comando não dá nada: só a passe o dá, em 'comandar'
        mostrar([nova])
        if (!l) emBreve()
        return
      }
      if (!l) return
      if (m.t === 'tchau') { ligs.current.delete(conn); return }
      l.visto = Date.now()
      if (m.t === 'ping') {
        // se a última vista se perdeu pelo caminho, vai outra vez
        if (typeof m.n === 'number' && m.n !== n) mostrar([l])
        else enviar(l, { t: 'pong' })
      }
      else if (m.t === 'toques') {
        const id = jogadorDe(l)
        if (id && !r.state.duelo && aTocar(r.state) && Number.isInteger(m.v)) tocados[id] = Math.max(0, Math.min(3000, m.v))
        if (id && r.state.duelo?.quem.includes(id) && Number.isInteger(m.v)) dispatchEvent(new CustomEvent('nye-toques', { detail: { id, v: Math.max(0, Math.min(300, m.v)) } }))
      }
      else if (m.t === 'reagir') {
        const p = r.state.players.find(x => x.id === jogadorDe(l))
        const emoji = REACOES[m.e]
        if (!p || !emoji || Date.now() - (l.reagiu ?? 0) < 400) return
        l.reagiu = Date.now()
        dispatchEvent(new CustomEvent<Reacao>('nye-reacao', { detail: { id: l.reagiu + Math.random(), emoji, nome: p.name } }))
      }
      else if (m.t === 'join' && typeof m.name === 'string') entrar(l, m.name)
      else if (m.t === 'comandar') {
        // quem ainda não tem nome partilha as mesmas tentativas, para não as renovar a cada ligação
        const x = conferir(r.passe ?? null, m.passe, falhas, jogadorDe(l) ?? 'sem nome')
        if (x.ok) autorizar(l.token)
        else enviar(l, { t: 'passe', msg: x.msg })
      }
      else if (m.t === 'peek') { l.peek = typeof m.id === 'string' ? m.id : null; difundir() }
      else if (m.t === 'act') { const a = lerAcao(m.action); if (a && permitido(l, a)) act(a) }
    }
    const largar = (conn: Canal) => { if (ligs.current.delete(conn)) emBreve() }
    return { act, tocados: () => ({ ...tocados }), mudarPasse, receber, largar, difundir, vivas }
  }, [])

  useEffect(() => {
    let peer: Peer | null = null
    let fim = false
    let ocupada = 0
    let espera: ReturnType<typeof setTimeout>
    let marcada = false
    const depois = (f: () => void, ms: number) => { clearTimeout(espera); marcada = true; espera = setTimeout(() => { marcada = false; if (!fim) f() }, ms) }
    const abrir = () => {
      peer?.destroy()
      const p = (peer = new Peer(idDaSala(ref.current.room)))
      // depois de um erro a biblioteca diz também que se desligou: isso não pode cancelar a nova tentativa já marcada
      let falhou = false
      // às vezes o servidor aceita a ligação e nunca responde, sem dar erro nenhum: abre o outro caminho e tenta de novo
      depois(() => { setRede('sem rede'); setPodeRele(true); abrir() }, 9000)
      p.on('open', () => { clearTimeout(espera); marcada = false; ocupada = 0; guardar(CHAVE, ref.current); setRede('ligada'); setPodeRele(true) })
      p.on('connection', conn => {
        if (ligs.current.size >= 40) return conn.close()
        conn.on('data', d => api.receber(conn, d))
        conn.on('close', () => api.largar(conn))
        conn.on('error', () => api.largar(conn))
      })
      p.on('disconnected', () => { if (!fim && !falhou && peer === p && !p.destroyed) { setRede('sem rede'); depois(() => { if (peer !== p || p.destroyed) return; p.reconnect(); depois(() => { if (peer === p && !p.destroyed && !p.open) p.disconnect() }, 9000) }, 2000) } })
      p.on('error', e => {
        if (fim || peer !== p) return
        if (e.type === 'unavailable-id') {
          // depois de um refresh, o servidor demora uns segundos a libertar o código
          falhou = true
          if (guardada.current && ++ocupada < 8) return depois(abrir, 2500)
          ocupada = 0
          setPodeRele(false)
          ref.current.room = novaSala()
          setRoom(ref.current.room)
          return depois(abrir, 100)
        }
        if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { falhou = true; setRede('sem rede'); setPodeRele(true); depois(abrir, 4000) }
      })
    }
    abrir()
    // o servidor pode esquecer-se da sala sem avisar a TV: sem ninguém ligado, a TV procura-se a si própria e, se não se encontrar, abre outra vez
    let prova: Peer | null = null
    const procurar = setInterval(() => {
      const p = peer
      // rede de segurança: fechada e sem nada marcado, a sala nunca mais abria
      if (!p?.open && !marcada) return abrir()
      if (prova || !p?.open || api.vivas().length) return
      const t = (prova = new Peer())
      const larga = () => { clearTimeout(limite); if (prova === t) prova = null; t.destroy() }
      const limite = setTimeout(larga, 8000)
      t.on('open', () => { const c = t.connect(idDaSala(ref.current.room)); c.on('open', larga) })
      t.on('error', e => { larga(); if (!fim && peer === p && e.type === 'peer-unavailable' && !api.vivas().length) { setRede('sem rede'); setPodeRele(false); abrir() } })
    }, 12_000)
    const vigia = setInterval(() => {
      for (const l of api.vivas()) if (Date.now() - l.visto > 15000) { l.conn.close(); api.largar(l.conn) }
    }, 3000)
    const fechar = () => peer?.destroy()
    addEventListener('pagehide', fechar)
    return () => { fim = true; clearTimeout(espera); clearInterval(vigia); clearInterval(procurar); prova?.destroy(); removeEventListener('pagehide', fechar); fechar() }
  }, [api])

  useEffect(() => {
    if (!podeRele || !releDisponivel()) return
    const fechar = releTv(room, api.receber, api.largar, setRele)
    return () => { fechar(); setRele(false) }
  }, [api, room, podeRele])

  // relógio dos jogos
  useEffect(() => {
    const t = state.timer
    if (!t || t.endsAt === null) return
    const id = setTimeout(() => api.act({ type: 'timeout' }), timeLeft(t, Date.now()) + 20)
    return () => clearTimeout(id)
  }, [state.timer, api])
  // quando já toda a gente respondeu no telemóvel, revela sem ser preciso carregar em nada
  const jogo = state.game
  const presentes = useMemo(() => online.filter(id => !state.fora.includes(id)), [online, state.fora])
  const feitos: Record<string, unknown> | null = jogo?.kind === 'ponte' && jogo.phase === 'escolha' ? jogo.escolhas : jogo?.kind === 'cadeiras' && jogo.phase === 'sentar' ? jogo.tempos : jogo?.kind === 'card' && !jogo.revealed ? jogo.votes : jogo?.kind === 'quiz' && jogo.phase === 'pergunta' ? jogo.answers
    : jogo?.kind === 'previsoes' && jogo.phase === 'ler' ? jogo.votos
    : jogo?.kind === 'impostor' && jogo.phase === 'apontar' ? Object.fromEntries(Object.entries(jogo.votes).filter(([, v]) => v.length === jogo.impostors.length)) : null
  // quem entrou a meio de uma ronda do Impostor não vota nela
  const votantes = jogo?.kind === 'ponte' || jogo?.kind === 'cadeiras' ? presentes.filter(id => jogo.vivos.includes(id)) : jogo?.kind === 'impostor' ? presentes.filter(id => jogo.order.includes(id)) : presentes
  const todosFeitos = !!feitos && !state.duelo && !state.desafio && !state.cena && votantes.length >= 2 && (jogo?.kind === 'ponte' || jogo?.kind === 'cadeiras' || votantes.length * 2 >= state.players.length - state.fora.length) && votantes.every(id => feitos[id] !== undefined)
  useEffect(() => {
    if (!todosFeitos) return
    const id = setTimeout(() => api.act({ type: 'reveal' }), 900)
    return () => clearTimeout(id)
  }, [todosFeitos, api])
  const d = state.desafio
  const juizes = d?.fase === 'voto' ? presentes.filter(id => !d.quem.includes(id)) : []
  const todosJulgaram = juizes.length > 0 && juizes.every(id => d!.votos[id] !== undefined)
  useEffect(() => {
    if (!todosJulgaram) return
    const id = setTimeout(() => api.act({ type: 'reveal' }), 900)
    return () => clearTimeout(id)
  }, [todosJulgaram, api])
  // hipóteses: um instante de suspense antes de mostrar os dois números
  const suspense = d?.fase === 'contagem' ? d.id : null
  useEffect(() => {
    if (suspense === null) return
    const id = setTimeout(() => api.act({ type: 'reveal' }), 2500)
    return () => clearTimeout(id)
  }, [suspense, api])
  // apostas do duelo e “alguém reparou?”: fecham logo que todos os ligados tenham respondido
  const du = state.duelo
  const ce = state.cena
  const plateia = du?.fase === 'apostas' ? presentes.filter(id => !du.quem.includes(id)) : ce?.kind === 'missao' && ce.fase === 'reparou' ? presentes.filter(id => id !== ce.alvo && id !== ce.par && id !== ce.autor) : []
  const respostas: Record<string, unknown> = du?.fase === 'apostas' ? du.apostas : ce?.kind === 'missao' ? ce.respostas : {}
  const plateiaPronta = plateia.length > 0 && plateia.every(id => respostas[id] !== undefined)
  useEffect(() => {
    if (!plateiaPronta) return
    const id = setTimeout(() => api.act({ type: 'reveal' }), 900)
    return () => clearTimeout(id)
  }, [plateiaPronta, api])
  const aCorrer = state.game?.kind === 'cavalos' && state.game.phase === 'corrida'
  const ritmoCorrida = state.game?.kind === 'cavalos' && aCorrer ? ritmo(state.game) : 0
  useEffect(() => {
    if (!aCorrer) return
    const id = setInterval(() => api.act({ type: 'race.step' }), ritmoCorrida)
    return () => clearInterval(id)
  }, [aCorrer, ritmoCorrida, api])

  const aSomar = eGrupo(state.game) && state.game.phase === 'jogo' && state.timer?.endsAt != null && !state.duelo && !state.desafio && !state.cena
  useEffect(() => {
    if (!aSomar) return
    const id = setInterval(() => api.act({ type: 'grupo.passo', v: api.tocados() }), PASSO_MS)
    return () => clearInterval(id)
  }, [aSomar, api])

  const pub = useMemo(() => publicView(state, online), [state, online])
  const ver = useCallback((id: string) => privateView(state, id), [state])
  return { pub, act: api.act, ver, room, rede: rele ? 'ligada' as const : rede, comando, temPasse, mudarPasse: api.mudarPasse }
}
