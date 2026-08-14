import http from 'node:http'
import { build } from 'esbuild'

const result = await build({
  entryPoints: ['tests/visual/fixture.tsx'],
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  jsx: 'automatic',
  loader: { '.webp': 'dataurl' },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
})
const bundle = result.outputFiles[0].contents
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
html,body,#root{width:100%;height:100%;margin:0;overflow:hidden}body{background:#f4f8fb;color:#17324d;--color-surface:#fff;--color-border:#9bb7cb;--color-accent:#2f80ed} @media(prefers-color-scheme:dark){body{background:#101b26;color:#e5f3ff;--color-surface:#172737;--color-border:#527089;--color-accent:#5aaaf7}}
</style></head><body><div id="root"></div><script>${Buffer.from(bundle).toString('utf8')}</script></body></html>`

http.createServer((request, response) => {
  if (request.url === '/favicon.ico') {
    response.writeHead(204).end()
    return
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  response.end(html)
}).listen(4173, '127.0.0.1')
