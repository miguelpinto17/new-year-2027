// Serve dist/ em /nye-party-hub/, como o GitHub Pages, para testar os caminhos relativos.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
const base = '/nye-party-hub/'
const raiz = join(import.meta.dirname, '..', 'dist')
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x')
  if (!pathname.startsWith(base)) return res.writeHead(302, { location: base }).end()
  const f = normalize(join(raiz, pathname.slice(base.length) || 'index.html'))
  try {
    if (!f.startsWith(raiz)) throw 0
    const corpo = await readFile(f)
    res.writeHead(200, { 'content-type': tipos[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(corpo)
  } catch { res.writeHead(404).end('404') }
}).listen(4180, '127.0.0.1', () => console.log(`http://localhost:4180${base}`))
