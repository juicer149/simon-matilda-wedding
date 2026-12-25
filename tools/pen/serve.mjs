// A small static server for the pen tool: node tools/pen/serve.mjs [port]
// The tool uses the site's own pen and fonts: only those folders are served.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname, join, normalize} from 'node:path'
const root = join(import.meta.dirname, '../..'), port = Number(process.argv[2] ?? 8123)
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp4': 'video/mp4'}
createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^\/+/, '') || 'tools/pen/demo.html'
  try {
    if (!['tools/pen/', 'static/js/pen/', 'prototype/assets/'].some(folder => path.startsWith(folder))) throw 0
    const body = await readFile(join(root, path))
    response.writeHead(200, {'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store'}).end(body)
  } catch { response.writeHead(404).end('Not found') }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/tools/pen/demo.html`))
