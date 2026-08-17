import { gzipSync } from 'node:zlib'
import { readFile, stat } from 'node:fs/promises'

const config = JSON.parse(await readFile('assets.config.json', 'utf8'))
const bundle = await readFile('lib/client.js')
const text = bundle.toString('utf8')
const gzipBytes = gzipSync(bundle).byteLength
const failures = []

if (!text.includes('window.__ModuleLoader__.load({ id: "dsh-whale-pet"')) failures.push('Harness loader registration is missing or has the wrong id')
if (!text.includes('data:image/webp;base64,')) failures.push('runtime WebP assets are not inlined')
if (/https?:\/\/[^"']+\.webp|\/plugins\/[^"']+\.webp/.test(text)) failures.push('bundle references an external WebP URL')
if (bundle.byteLength > config.bundleBudget.maximumBytes) {
  failures.push(`client.js is ${bundle.byteLength} bytes; limit is ${config.bundleBudget.maximumBytes}`)
}
if (gzipBytes > config.bundleBudget.maximumGzipBytes) {
  failures.push(`client.js gzip is ${gzipBytes} bytes; limit is ${config.bundleBudget.maximumGzipBytes}`)
}
for (const path of ['lib/index.js', 'lib/client.js', 'lib/client.js.map', 'lib/types/index.d.ts', 'lib/types/client/index.d.ts']) {
  try { await stat(path) } catch { failures.push(`missing build artifact ${path}`) }
}

if (failures.length > 0) {
  console.error(failures.map(message => `- ${message}`).join('\n'))
  process.exitCode = 1
} else {
  console.log(`Bundle OK: ${bundle.byteLength} bytes, gzip ${gzipBytes} bytes`)
}
