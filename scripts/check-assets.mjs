import { createHash } from 'node:crypto'
import { access, readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'

const root = resolve(import.meta.dirname, '..')
const config = JSON.parse(await readFile(resolve(root, 'assets.config.json'), 'utf8'))
const outputDir = resolve(root, 'character/generated')
const runtimeNames = ['idle', 'working_0', 'working_1', 'working_2', 'working_3', 'need_input', 'ready', 'blocked']
const sha256 = buffer => createHash('sha256').update(buffer).digest('hex')
const failures = []

for (const [name, expected] of Object.entries(config.sources)) {
  const source = await readFile(resolve(root, `character/${name}.png`))
  const actual = sha256(source)
  if (actual !== expected) failures.push(`${name}.png source hash changed`)
}

const manifest = JSON.parse(await readFile(resolve(outputDir, 'manifest.json'), 'utf8'))
let totalBytes = 0
for (const name of runtimeNames) {
  const path = resolve(outputDir, `${name}.webp`)
  const buffer = await readFile(path)
  totalBytes += buffer.byteLength
  const metadata = await sharp(buffer).metadata()
  if (metadata.width !== config.canvasSize || metadata.height !== config.canvasSize) {
    failures.push(`${name}.webp is not ${config.canvasSize}x${config.canvasSize}`)
  }
  if (!metadata.hasAlpha) failures.push(`${name}.webp has no alpha channel`)
  const raw = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const corners = [0, raw.info.width - 1, (raw.info.height - 1) * raw.info.width, raw.info.width * raw.info.height - 1]
  if (corners.some(pixel => raw.data[pixel * 4 + 3] !== 0)) failures.push(`${name}.webp has an opaque corner`)
  if (manifest.assets[name]?.sourceSha256 !== config.sources[name]) failures.push(`${name} manifest source hash mismatch`)
  if (manifest.assets[name]?.outputSha256 !== sha256(buffer)) failures.push(`${name} manifest output hash mismatch`)
}

const anchor = manifest.workingAnchor
for (const name of runtimeNames.filter(value => value.startsWith('working_'))) {
  const bounds = manifest.assets[name].bounds
  if (Math.abs(bounds.centerX - anchor.centerX) > 2) failures.push(`${name} center anchor drift exceeds 2px`)
  if (Math.abs(bounds.bottom - anchor.bottom) > 2) failures.push(`${name} bottom anchor drift exceeds 2px`)
}
await access(resolve(outputDir, 'contact-sheet.png'))
await access(resolve(outputDir, 'working-preview.gif'))
const previewBytes = (await stat(resolve(outputDir, 'working-preview.gif'))).size
if (totalBytes > 1_050_000) failures.push(`runtime WebP total ${totalBytes} bytes exceeds 1,050,000`)

if (failures.length > 0) {
  console.error(failures.map(message => `- ${message}`).join('\n'))
  process.exitCode = 1
} else {
  console.log(`Assets OK: ${runtimeNames.length} WebP files, ${totalBytes} bytes; preview GIF ${previewBytes} bytes`)
}
