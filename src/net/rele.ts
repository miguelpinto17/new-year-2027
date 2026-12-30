/**
 * Segundo caminho entre telemóveis e TV, para redes que bloqueiam a ligação direta.
 * As mensagens passam por servidores MQTT públicos e gratuitos, cifradas de ponta a ponta:
 * telemóvel e TV combinam uma chave (ECDH) e o servidor só vê texto cifrado.
 */
export interface Canal { readonly open: boolean; send(m: unknown): unknown; close(): void }

/** Por ordem de preferência: com 15 telemóveis, o primeiro entregou tudo e o segundo perdeu mais de metade. Esse fica de reserva. */
const SERVIDORES = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt']
const RESERVA_MS = 3000
export const releDisponivel = () => typeof crypto !== 'undefined' && !!crypto.subtle

type Bytes = Uint8Array<ArrayBuffer>
const enc = new TextEncoder()
const dec = new TextDecoder()
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('')
const b64 = (b: ArrayBuffer | Bytes) => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s) }
const deB64 = (s: string): Bytes => Uint8Array.from(atob(s), c => c.charCodeAt(0))

const CURVA = { name: 'ECDH', namedCurve: 'P-256' }
const novoPar = () => crypto.subtle.generateKey(CURVA, false, ['deriveKey'])
const publica = async (p: CryptoKeyPair) => b64(await crypto.subtle.exportKey('raw', p.publicKey))
const combinar = async (p: CryptoKeyPair, outra: string) => crypto.subtle.deriveKey(
  { name: 'ECDH', public: await crypto.subtle.importKey('raw', deB64(outra), CURVA, false, []) },
  p.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
async function cifrar(k: CryptoKey, m: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return { iv: b64(iv), d: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(m)))) }
}
const decifrar = async (k: CryptoKey, m: Envelope): Promise<unknown> =>
  JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(m.iv!) }, k, deB64(m.d!))))

/** k: chave pública. iv e d: mensagem cifrada. r: a TV já não conhece este canal. */
interface Envelope { id?: string; k?: string; iv?: string; d?: string; r?: 1 }

/** O nome do tópico não mostra o código da sala a quem estiver a ver o servidor. */
async function topico(room: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`nye-party-hub-27:${room}`)))
  return `nye27/${Array.from(h.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('')}`
}

/** Executa por ordem: cifrar é assíncrono e as mensagens não se podem trocar. */
function fila() {
  let f: Promise<unknown> = Promise.resolve()
  return (t: () => Promise<unknown>) => { f = f.then(t).catch(() => { /* mensagem estragada: ignora-se */ }) }
}

/**
 * Envia uma de cada vez, com um intervalo: os servidores gratuitos deitam fora parte das rajadas.
 * Uma vista nova toma o lugar da que ainda não saiu para o mesmo telemóvel.
 */
export function compassado(enviar: (para: string, m: unknown) => void, ms: number) {
  const espera: { para: string; m: unknown }[] = []
  let relogio: ReturnType<typeof setTimeout> | undefined
  const vista = (m: unknown) => (m as { t?: unknown }).t === 'view'
  const sair = () => {
    const x = espera.shift()
    relogio = x && setTimeout(sair, ms)
    if (x) enviar(x.para, x.m)
  }
  return {
    por(para: string, m: unknown) {
      const velha = vista(m) && espera.find(x => x.para === para && vista(x.m))
      if (velha) velha.m = m
      else espera.push({ para, m })
      if (relogio === undefined) sair()
    },
    parar() { clearTimeout(relogio); espera.length = 0 },
  }
}

/** O mínimo de MQTT 3.1.1: subscrever um tópico e publicar sem confirmação. Volta a ligar sozinho. */
export function pacote(tipo: number, ...partes: Uint8Array[]): Bytes {
  let n = partes.reduce((a, p) => a + p.length, 0)
  const cab = [tipo]
  do { const b = n % 128; n = Math.floor(n / 128); cab.push(n ? b | 128 : b) } while (n)
  const out = new Uint8Array(cab.length + partes.reduce((a, p) => a + p.length, 0))
  out.set(cab)
  let i = cab.length
  for (const p of partes) { out.set(p, i); i += p.length }
  return out
}
export const texto = (s: string) => { const b = enc.encode(s); return new Uint8Array([b.length >> 8, b.length & 255, ...b]) }
/** Separa os pacotes completos de um bocado de dados e devolve o que sobrou. */
export function separar(buf: Uint8Array): { pacotes: { tipo: number; corpo: Uint8Array }[]; resto: Uint8Array } {
  const pacotes = []
  for (;;) {
    let n = 0, mult = 1, i = 1
    for (; i < buf.length && i < 5; i++) { n += (buf[i] & 127) * mult; mult *= 128; if (!(buf[i] & 128)) break }
    if (i >= buf.length || i >= 5 || buf.length < i + 1 + n) return { pacotes, resto: buf }
    pacotes.push({ tipo: buf[0] >> 4, corpo: buf.slice(i + 1, i + 1 + n) })
    buf = buf.slice(i + 1 + n)
  }
}
function mqtt(url: string, ouvir: string, receber: (e: Envelope) => void, estado: (pronto: boolean) => void) {
  let ws: WebSocket | null = null
  let pronto = false
  let fim = false
  let espera: ReturnType<typeof setTimeout>
  let pulso: ReturnType<typeof setInterval>
  const abrir = () => {
    if (fim) return
    let resto: Uint8Array = new Uint8Array()
    const w = (ws = new WebSocket(url, 'mqtt'))
    w.binaryType = 'arraybuffer'
    w.onopen = () => w.send(pacote(0x10, texto('MQTT'), new Uint8Array([4, 2, 0, 60]), texto(`nye${id().slice(0, 18)}`)))
    w.onmessage = e => {
      const novo = new Uint8Array(e.data as ArrayBuffer)
      const junto = new Uint8Array(resto.length + novo.length)
      junto.set(resto); junto.set(novo, resto.length)
      const r = separar(junto)
      resto = r.resto
      for (const { tipo, corpo } of r.pacotes) {
        if (tipo === 2 && corpo[1] === 0) w.send(pacote(0x82, new Uint8Array([0, 1]), texto(ouvir), new Uint8Array([0])))
        else if (tipo === 9) { pronto = true; estado(true) }
        else if (tipo === 3) try {
          const m: unknown = JSON.parse(dec.decode(corpo.slice(2 + corpo[0] * 256 + corpo[1])))
          if (typeof m === 'object' && m !== null) receber(m)
        } catch { /* lixo de outra pessoa no servidor público */ }
      }
    }
    w.onclose = () => { clearInterval(pulso); if (pronto) { pronto = false; estado(false) } if (!fim) espera = setTimeout(abrir, 2500) }
    clearInterval(pulso)
    pulso = setInterval(() => { if (w.readyState === 1) w.send(pacote(0xc0)) }, 25000)
  }
  abrir()
  return {
    publicar(t: string, m: Envelope) { if (pronto && ws?.readyState === 1) ws.send(pacote(0x30, texto(t), enc.encode(JSON.stringify(m)))) },
    fechar() { fim = true; clearTimeout(espera); clearInterval(pulso); ws?.close() },
  }
}

/** Lado da TV: cada telemóvel que chega torna-se um Canal igual aos da ligação direta. */
export function releTv(room: string, receber: (c: Canal, m: unknown) => void, largar: (c: Canal) => void, estado: (ligado: boolean) => void) {
  let fim = false
  const fechar: (() => void)[] = []
  const prontos = new Set<string>()
  void (async () => {
    const [par, t] = await Promise.all([novoPar(), topico(room)])
    const minha = await publica(par)
    if (fim) return
    for (const url of SERVIDORES) {
      const canais = new Map<string, { chave: Promise<CryptoKey>; canal: Canal; entra: ReturnType<typeof fila>; sai: ReturnType<typeof fila> }>()
      const ritmo = compassado((eu, x) => { const c = canais.get(eu); c?.sai(async () => m.publicar(`${t}/${eu}`, await cifrar(await c.chave, x))) }, 25)
      const m = mqtt(url, `${t}/tv`, e => {
        if (typeof e.id !== 'string' || !/^[0-9a-f]{24}$/.test(e.id)) return
        const eu = e.id
        const responder = (x: Envelope) => m.publicar(`${t}/${eu}`, x)
        let c = canais.get(eu)
        if (typeof e.k === 'string') {
          if (!c) {
            if (canais.size >= 120) { const [velho, v] = canais.entries().next().value!; canais.delete(velho); largar(v.canal) }
            const chave = combinar(par, e.k)
            chave.catch(() => canais.delete(eu))
            const canal: Canal = {
              get open() { return canais.has(eu) },
              send: x => ritmo.por(eu, x),
              close: () => { canais.delete(eu); responder({ r: 1 }) },
            }
            c = { chave, canal, entra: fila(), sai: fila() }
            canais.set(eu, c)
          }
          return responder({ k: minha })
        }
        if (!c) return responder({ r: 1 })
        const { chave, canal, entra } = c
        if (e.iv && e.d) entra(async () => receber(canal, await decifrar(await chave, e)))
      }, ok => { if (ok) prontos.add(url); else prontos.delete(url); estado(prontos.size > 0) })
      fechar.push(() => { ritmo.parar(); m.fechar() })
    }
  })()
  return () => { fim = true; fechar.forEach(f => f()) }
}

/** Lado do telemóvel: tenta o primeiro servidor e, se ele não abrir depressa, também o de reserva. */
export function releTelemovel(room: string, em: { abriu: (c: Canal) => void; dados: (c: Canal, m: unknown) => void; caiu: (c: Canal) => void }) {
  let fim = false
  let algum = false
  const fechar: (() => void)[] = []
  void (async () => {
    const [par, t] = await Promise.all([novoPar(), topico(room)])
    const minha = await publica(par)
    if (fim) return
    const abrir = (url: string) => {
      if (fim || algum) return
      const eu = id()
      let chave: Promise<CryptoKey> | null = null
      let insiste: ReturnType<typeof setInterval> | undefined
      const sai = fila()
      const entra = fila()
      const acabar = () => { clearInterval(insiste); m.fechar() }
      const canal: Canal = {
        get open() { return chave !== null && !fim },
        send: x => { const k = chave; if (k) sai(async () => m.publicar(`${t}/tv`, { id: eu, ...(await cifrar(await k, x)) })) },
        close: acabar,
      }
      const m = mqtt(url, `${t}/${eu}`, e => {
        if (e.r && chave) { acabar(); return em.caiu(canal) }
        if (typeof e.k === 'string' && !chave) {
          clearInterval(insiste)
          chave = combinar(par, e.k)
          algum = true
          return em.abriu(canal)
        }
        const k = chave
        if (k && e.iv && e.d) entra(async () => em.dados(canal, await decifrar(await k, e)))
      }, ok => {
        clearInterval(insiste)
        if (!ok || chave) return
        const ola = () => m.publicar(`${t}/tv`, { id: eu, k: minha })
        ola()
        insiste = setInterval(ola, 1000)
      })
      fechar.push(acabar)
    }
    abrir(SERVIDORES[0])
    const reserva = setTimeout(() => SERVIDORES.slice(1).forEach(abrir), RESERVA_MS)
    fechar.push(() => clearTimeout(reserva))
  })()
  return () => { fim = true; fechar.forEach(f => f()) }
}
