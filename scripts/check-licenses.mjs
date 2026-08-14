import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const config = JSON.parse(await readFile(resolve(root, 'assets.config.json'), 'utf8'))
const attribution = await readFile(resolve(root, 'ASSET_ATTRIBUTION.md'), 'utf8')
const codeLicense = await readFile(resolve(root, 'LICENSE'), 'utf8')
const artLicense = await readFile(resolve(root, 'LICENSES/CC-BY-4.0.txt'), 'utf8')
const failures = []

if (!codeLicense.includes('MIT License')) failures.push('code LICENSE is not MIT')
if (!artLicense.includes('Creative Commons Attribution 4.0 International')) failures.push('asset license is not CC BY 4.0')
if (!attribution.includes('Er1c0v0')) failures.push('asset creator is missing')
if (!attribution.includes('generated personally by the creator')) failures.push('asset origin statement is missing')
if (/PENDING|TODO|OWNER/.test(attribution)) failures.push('asset attribution contains an unresolved placeholder')

for (const [name, expected] of Object.entries(config.sources)) {
  const source = await readFile(resolve(root, `character/${name}.png`))
  const actual = createHash('sha256').update(source).digest('hex')
  if (actual !== expected) failures.push(`${name}.png hash mismatch`)
  if (!attribution.includes(`character/${name}.png`) || !attribution.includes(expected)) {
    failures.push(`${name}.png is absent from ASSET_ATTRIBUTION.md`)
  }
}

if (failures.length > 0) {
  console.error(failures.map(message => `- ${message}`).join('\n'))
  process.exitCode = 1
} else {
  console.log('Licenses and asset provenance OK')
}
