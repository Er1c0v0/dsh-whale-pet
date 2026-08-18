import { createHash } from 'node:crypto'
import { access, readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'

const root = resolve(import.meta.dirname, '..')
const config = JSON.parse(await readFile(resolve(root, 'assets.config.json'), 'utf8'))
const idleAnimation = JSON.parse(await readFile(resolve(root, 'src/client/idle-animation.json'), 'utf8'))
const outputDir = resolve(root, 'character/generated')
const workingNames = [
  'working_0', 'working_0_1', 'working_1', 'working_1_2',
  'working_2', 'working_2_3', 'working_3',
]
const readyNames = ['ready_0', 'ready_1', 'ready', 'ready_3', 'ready_4']
const idlePillowNames = idleAnimation.assets
const idleWaveNames = idleAnimation.wave.assets
const runtimeAssets = [
  ...idlePillowNames.map(name => ({ name, source: name })),
  ...idleWaveNames.map(name => ({ name, source: 'idle_pillow_wave' })),
  ...workingNames.map(name => ({ name, source: name })),
  { name: 'need_input', source: 'need_input' },
  ...readyNames.map(name => ({ name, source: name })),
  { name: 'blocked', source: 'blocked' },
  { name: 'launcher', source: 'reference' },
]
const sha256 = buffer => createHash('sha256').update(buffer).digest('hex')
const failures = []

for (const [name, expected] of Object.entries(config.sources)) {
  const source = await readFile(resolve(root, `character/${name}.png`))
  const actual = sha256(source)
  if (actual !== expected) failures.push(`${name}.png source hash changed`)
}

const manifest = JSON.parse(await readFile(resolve(outputDir, 'manifest.json'), 'utf8'))
let totalBytes = 0
for (const { name, source } of runtimeAssets) {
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
  if (manifest.assets[name]?.sourceSha256 !== config.sources[source]) failures.push(`${name} manifest source hash mismatch`)
  if (manifest.assets[name]?.outputSha256 !== sha256(buffer)) failures.push(`${name} manifest output hash mismatch`)
}

const anchor = manifest.workingAnchor
for (const name of workingNames) {
  const bounds = manifest.assets[name].bounds
  if (Math.abs(bounds.centerX - anchor.centerX) > config.validation.workingMaxCenterDriftPx) {
    failures.push(`${name} center anchor drift exceeds ${config.validation.workingMaxCenterDriftPx}px`)
  }
  if (Math.abs(bounds.bottom - anchor.bottom) > config.validation.workingMaxBottomDriftPx) {
    failures.push(`${name} bottom anchor drift exceeds ${config.validation.workingMaxBottomDriftPx}px`)
  }
  if (Math.abs(bounds.height - anchor.height) > config.validation.workingMaxHeightDriftPx) {
    failures.push(`${name} foreground height drift exceeds ${config.validation.workingMaxHeightDriftPx}px`)
  }
}
const waveAnchor = manifest.waveAnchor
for (const name of idleWaveNames) {
  const bounds = manifest.assets[name].bounds
  if (Math.abs(bounds.centerX - waveAnchor.centerX) > config.validation.waveMaxCenterDriftPx) {
    failures.push(`${name} center anchor drift exceeds ${config.validation.waveMaxCenterDriftPx}px`)
  }
  if (Math.abs(bounds.bottom - waveAnchor.bottom) > config.validation.waveMaxBottomDriftPx) {
    failures.push(`${name} bottom anchor drift exceeds ${config.validation.waveMaxBottomDriftPx}px`)
  }
  if (Math.abs(bounds.height - waveAnchor.height) > config.validation.waveMaxHeightDriftPx) {
    failures.push(`${name} foreground height drift exceeds ${config.validation.waveMaxHeightDriftPx}px`)
  }
  if (JSON.stringify(manifest.assets[name]?.crop) !== JSON.stringify(config.waveCrops[name])) {
    failures.push(`${name} crop does not match assets.config.json`)
  }
  if (manifest.assets[name]?.cropRationale !== config.waveCropRationale) {
    failures.push(`${name} crop rationale does not match assets.config.json`)
  }
}
const expectedReadyAnimation = { delayMs: 160, frames: readyNames }
if (JSON.stringify(manifest.animations?.ready) !== JSON.stringify(expectedReadyAnimation)) {
  failures.push('ready animation manifest does not match the runtime sequence')
}
if (JSON.stringify(manifest.animations?.idle) !== JSON.stringify(idleAnimation.awake)) {
  failures.push('idle animation manifest does not match the runtime sequence')
}
if (JSON.stringify(manifest.animations?.wave) !== JSON.stringify(idleAnimation.wave)) {
  failures.push('wave animation manifest does not match the runtime sequence')
}
const idleSequences = [idleAnimation.awake, idleAnimation.wave, idleAnimation.preview]
if (idleSequences.some(sequence => sequence.frames.length !== sequence.durationsMs.length)) {
  failures.push('idle animation frames and durations must have matching lengths')
}
const configuredIdleNames = new Set([...idlePillowNames, ...idleWaveNames])
const referencedIdleNames = [
  ...Object.values(idleAnimation.phases),
  ...idleSequences.flatMap(sequence => sequence.frames),
]
if (referencedIdleNames.some(name => !configuredIdleNames.has(name))) {
  failures.push('idle animation references an asset missing from its asset list')
}
const readyBounds = readyNames.map(name => manifest.assets[name].bounds)
const readyCenter = manifest.readyAnchor?.centerX
if (typeof readyCenter !== 'number') failures.push('ready anchor is missing from the manifest')
for (const [index, bounds] of readyBounds.entries()) {
  if (typeof readyCenter === 'number'
    && Math.abs(bounds.centerX - readyCenter) > config.validation.readyMaxCenterDriftPx) {
    failures.push(`${readyNames[index]} horizontal center drift exceeds ${config.validation.readyMaxCenterDriftPx}px`)
  }
}
if (manifest.assets.ready_1.bounds.bottom
  >= manifest.assets.ready_0.bounds.bottom - config.validation.readyMinimumTakeoffRisePx) {
  failures.push('ready takeoff frame does not rise enough from anticipation')
}
if (manifest.assets.ready_3.bounds.bottom
  <= manifest.assets.ready.bounds.bottom + config.validation.readyMinimumDescentReturnPx) {
  failures.push('ready descent frame does not return toward the landing baseline')
}
if (JSON.stringify(manifest.assets.launcher?.crop) !== JSON.stringify(config.launcherCrop)) {
  failures.push('launcher crop does not match assets.config.json')
}
if (manifest.assets.launcher?.cropRationale !== config.launcherCropRationale) {
  failures.push('launcher crop rationale does not match assets.config.json')
}
await access(resolve(outputDir, 'contact-sheet.png'))
await access(resolve(outputDir, 'working-preview.gif'))
await access(resolve(outputDir, 'ready-preview.gif'))
await access(resolve(outputDir, 'idle-preview.gif'))
await access(resolve(outputDir, 'hover-preview.gif'))
const workingPreviewBytes = (await stat(resolve(outputDir, 'working-preview.gif'))).size
const readyPreviewBytes = (await stat(resolve(outputDir, 'ready-preview.gif'))).size
const idlePreviewBytes = (await stat(resolve(outputDir, 'idle-preview.gif'))).size
const hoverPreviewBytes = (await stat(resolve(outputDir, 'hover-preview.gif'))).size
if (totalBytes > config.validation.maximumRuntimeWebpBytes) {
  failures.push(`runtime WebP total ${totalBytes} bytes exceeds ${config.validation.maximumRuntimeWebpBytes}`)
}

if (failures.length > 0) {
  console.error(failures.map(message => `- ${message}`).join('\n'))
  process.exitCode = 1
} else {
  console.log(`Assets OK: ${runtimeAssets.length} WebP files, ${totalBytes} bytes; preview GIFs ${workingPreviewBytes + readyPreviewBytes + idlePreviewBytes + hoverPreviewBytes} bytes`)
}
