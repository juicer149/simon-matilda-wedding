// A small static server for the brush tool: node tools/brush/serve.mjs [port]
// It answers this computer only, and hands out nothing but the tool, the brush,
// what the brush borrows from the pen, and the two fonts.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname, join, normalize} from 'node:path'
const root = join(import.meta.dirname, '../..'), port = Number(process.argv[2] ?? 8147), start = 'tools/brush/brush.html'
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf'}
const folders = ['tools/brush/', 'static/js/brush/', 'static/js/pen/']
const fonts = ['8vIU7ww63mVu7gtR-kwKxNvkNOjw-tbnTYo', 'co3umX5slCNuHLi8bLeY9MK7whWMhyjypVO7abI26QOD_s06GnM', 'co3smX5slCNuHLi8bLeY9MK7whWMhyjYrGFEsdtdc62E6zd5wDDOjw'].map(name => `prototype/assets/${name}.ttf`)
createServer(async (request, response) => {
  try {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^\/+/, '')
    if (!path) return response.writeHead(302, {location: '/' + start}).end()
    if (!types[extname(path)] || !fonts.includes(path) && !folders.some(folder => path.startsWith(folder))) throw 0
    const body = await readFile(join(root, path))
    response.writeHead(200, {'content-type': types[extname(path)], 'cache-control': 'no-store'}).end(body)
  } catch { response.writeHead(404).end('Not found') }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/${start}`))
