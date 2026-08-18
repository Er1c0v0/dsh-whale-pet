import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'
import gifenc from 'gifenc'

const { GIFEncoder, quantize, applyPalette } = gifenc

const root = resolve(import.meta.dirname, '..')
const sourceDir = resolve(root, 'character')
const outputDir = resolve(sourceDir, 'generated')
const docsDir = resolve(root, 'docs')
const config = JSON.parse(await readFile(resolve(root, 'assets.config.json'), 'utf8'))
const idleAnimation = JSON.parse(await readFile(resolve(root, 'src/client/idle-animation.json'), 'utf8'))
const workingNames = [
  'working_0', 'working_0_1', 'working_1', 'working_1_2',
  'working_2', 'working_2_3', 'working_3',
]
const readyNames = ['ready_0', 'ready_1', 'ready', 'ready_3', 'ready_4']
const idlePillowNames = idleAnimation.assets
const idleWaveNames = idleAnimation.wave.assets
const runtimeAssets = [
  ...idlePillowNames.map(name => ({ name, source: name })),
  ...idleWaveNames.map(name => ({
    name,
    source: 'idle_pillow_wave',
    crop: config.waveCrops[name],
    cropRationale: config.waveCropRationale,
  })),
  ...workingNames.map(name => ({ name, source: name })),
  { name: 'need_input', source: 'need_input' },
  ...readyNames.map(name => ({ name, source: name })),
  { name: 'blocked', source: 'blocked' },
  {
    name: 'launcher',
    source: 'reference',
    crop: config.launcherCrop,
    cropRationale: config.launcherCropRationale,
  },
]
const runtimeNames = runtimeAssets.map(asset => asset.name)
const workingSequence = [
  'working_0', 'working_0_1', 'working_1', 'working_1_2',
  'working_2', 'working_2_3', 'working_3', 'working_2_3',
  'working_2', 'working_1_2', 'working_1', 'working_0_1',
]
const readySequence = [...readyNames]

const sha256 = buffer => createHash('sha256').update(buffer).digest('hex')
const median = values => {
  const ordered = [...values].sort((a, b) => a - b)
  return ordered[Math.floor(ordered.length / 2)] ?? 255
}

function estimateBackground(data, width, height) {
  const channels = [[], [], []]
  const sample = (x, y) => {
    const i = (y * width + x) * 4
    channels[0].push(data[i])
    channels[1].push(data[i + 1])
    channels[2].push(data[i + 2])
  }
  for (let x = 0; x < width; x += 8) {
    sample(x, 0)
    sample(x, height - 1)
  }
  for (let y = 0; y < height; y += 8) {
    sample(0, y)
    sample(width - 1, y)
  }
  return channels.map(median)
}

function removeConnectedBackground(input, width, height) {
  const output = Buffer.from(input)
  const count = width * height
  const visited = new Uint8Array(count)
  const queue = new Int32Array(count)
  const bg = estimateBackground(input, width, height)
  const settings = config.background

  const isBackgroundColor = pixel => {
    const i = pixel * 4
    const r = input[i]
    const g = input[i + 1]
    const b = input[i + 2]
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const distance = Math.hypot(r - bg[0], g - bg[1], b - bg[2])
    return (r + g + b) / 3 >= settings.minimumBrightness
      && max - min <= settings.maximumChroma
      && distance <= settings.maximumColorDistance
  }

  const localGradient = pixel => {
    const x = pixel % width
    const y = Math.floor(pixel / width)
    const i = pixel * 4
    let gradient = 0
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue
      const ni = (ny * width + nx) * 4
      gradient = Math.max(
        gradient,
        Math.abs(input[i] - input[ni]),
        Math.abs(input[i + 1] - input[ni + 1]),
        Math.abs(input[i + 2] - input[ni + 2]),
      )
    }
    return gradient
  }

  let head = 0
  let tail = 0
  const enqueue = pixel => {
    if (visited[pixel] !== 0 || !isBackgroundColor(pixel)) return
    if (localGradient(pixel) > settings.maximumLocalGradient) return
    visited[pixel] = 1
    queue[tail++] = pixel
  }
  for (let x = 0; x < width; x += 1) {
    enqueue(x)
    enqueue((height - 1) * width + x)
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(y * width)
    enqueue(y * width + width - 1)
  }
  while (head < tail) {
    const pixel = queue[head++]
    const x = pixel % width
    const y = Math.floor(pixel / width)
    if (x > 0) enqueue(pixel - 1)
    if (x + 1 < width) enqueue(pixel + 1)
    if (y > 0) enqueue(pixel - width)
    if (y + 1 < height) enqueue(pixel + width)
  }

  for (let pixel = 0; pixel < count; pixel += 1) {
    const alphaIndex = pixel * 4 + 3
    if (visited[pixel] !== 0) {
      output[alphaIndex] = 0
      continue
    }
    if (!isBackgroundColor(pixel)) {
      output[alphaIndex] = 255
      continue
    }
    const x = pixel % width
    const y = Math.floor(pixel / width)
    let nearest = settings.featherRadius + 1
    for (let dy = -settings.featherRadius; dy <= settings.featherRadius; dy += 1) {
      for (let dx = -settings.featherRadius; dx <= settings.featherRadius; dx += 1) {
        const distance = Math.abs(dx) + Math.abs(dy)
        if (distance === 0 || distance >= nearest) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue
        if (visited[ny * width + nx] !== 0) nearest = distance
      }
    }
    output[alphaIndex] = nearest <= settings.featherRadius
      ? Math.round(255 * nearest / (settings.featherRadius + 1))
      : 255
  }
  return { data: output, background: bg, removedPixels: tail }
}

function keepLargestAlphaComponent(input, width, height, threshold = 24) {
  const output = Buffer.from(input)
  const visited = new Uint8Array(width * height)
  const queue = new Int32Array(width * height)
  let largest = []
  for (let start = 0; start < width * height; start += 1) {
    if (visited[start] !== 0 || input[start * 4 + 3] <= threshold) continue
    let head = 0
    let tail = 0
    const component = []
    visited[start] = 1
    queue[tail++] = start
    while (head < tail) {
      const pixel = queue[head++]
      component.push(pixel)
      const x = pixel % width
      const y = Math.floor(pixel / width)
      for (const neighbor of [
        x > 0 ? pixel - 1 : -1,
        x + 1 < width ? pixel + 1 : -1,
        y > 0 ? pixel - width : -1,
        y + 1 < height ? pixel + width : -1,
      ]) {
        if (neighbor < 0 || visited[neighbor] !== 0 || input[neighbor * 4 + 3] <= threshold) continue
        visited[neighbor] = 1
        queue[tail++] = neighbor
      }
    }
    if (component.length > largest.length) largest = component
  }
  const keep = new Uint8Array(width * height)
  for (const pixel of largest) keep[pixel] = 1
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    if (keep[pixel] === 0) output[pixel * 4 + 3] = 0
  }
  return output
}

function alphaBounds(data, width, height, threshold = 24) {
  let left = width
  let top = height
  let right = -1
  let bottom = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] <= threshold) continue
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < left || bottom < top) throw new Error('asset has no visible foreground')
  return {
    left,
    top,
    right,
    bottom,
    width: right - left + 1,
    height: bottom - top + 1,
    centerX: (left + right) / 2,
  }
}

await mkdir(outputDir, { recursive: true })
await mkdir(docsDir, { recursive: true })
const processed = new Map()
for (const asset of runtimeAssets) {
  const { name, source: sourceName, crop, cropRationale } = asset
  const source = await readFile(resolve(sourceDir, `${sourceName}.png`))
  const actualHash = sha256(source)
  if (actualHash !== config.sources[sourceName]) {
    throw new Error(`${sourceName}.png hash mismatch: expected ${config.sources[sourceName]}, got ${actualHash}`)
  }
  const input = crop === undefined ? sharp(source) : sharp(source).extract(crop)
  const decoded = await input.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const removed = removeConnectedBackground(decoded.data, decoded.info.width, decoded.info.height)
  const foregroundData = name === 'launcher'
    ? keepLargestAlphaComponent(removed.data, decoded.info.width, decoded.info.height, config.alphaThreshold)
    : removed.data
  const foregroundBounds = name === 'launcher'
    ? alphaBounds(foregroundData, decoded.info.width, decoded.info.height, config.alphaThreshold)
    : undefined
  let foreground = sharp(foregroundData, {
    raw: { width: decoded.info.width, height: decoded.info.height, channels: 4 },
  })
  if (foregroundBounds !== undefined) {
    foreground = foreground.extract({
      left: foregroundBounds.left,
      top: foregroundBounds.top,
      width: foregroundBounds.width,
      height: foregroundBounds.height,
    })
  }
  const resized = await foreground.resize(config.canvasSize, config.canvasSize, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  }).png().toBuffer()
  const raw = await sharp(resized).raw().toBuffer({ resolveWithObject: true })
  processed.set(name, {
    sourceName,
    sourceHash: actualHash,
    crop,
    cropRationale,
    background: removed.background,
    removedPixels: removed.removedPixels,
    png: resized,
    bounds: alphaBounds(raw.data, raw.info.width, raw.info.height, config.alphaThreshold),
  })
}

const targetHeight = median(workingNames.map(name => processed.get(name).bounds.height))
const targetCenter = median(workingNames.map(name => Math.round(processed.get(name).bounds.centerX)))
const targetBottom = median(workingNames.map(name => processed.get(name).bounds.bottom))
for (const name of workingNames) {
  const item = processed.get(name)
  const manual = config.workingAlignment.manualOffsets[name]
  const crop = await sharp(item.png).extract({
    left: item.bounds.left,
    top: item.bounds.top,
    width: item.bounds.width,
    height: item.bounds.height,
  }).resize({ height: targetHeight }).png().toBuffer()
  const resized = await sharp(crop).metadata()
  const left = Math.round(targetCenter - resized.width / 2) + manual.x
  const top = targetBottom - resized.height + 1 + manual.y
  if (left < 0 || top < 0 || left + resized.width > config.canvasSize || top + resized.height > config.canvasSize) {
    throw new Error(`${name} cannot fit normalized working canvas`)
  }
  item.offset = { x: left - item.bounds.left, y: top - item.bounds.top }
  item.scale = targetHeight / item.bounds.height
  item.png = await sharp({
    create: {
      width: config.canvasSize,
      height: config.canvasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite([{ input: crop, left, top }]).png().toBuffer()
  const raw = await sharp(item.png).raw().toBuffer({ resolveWithObject: true })
  item.bounds = alphaBounds(raw.data, raw.info.width, raw.info.height, config.alphaThreshold)
}

const idleWaveReference = processed.get(idleAnimation.phases.awake)
for (const name of idleWaveNames) {
  const item = processed.get(name)
  const manual = config.waveAlignment.manualOffsets[name]
  const crop = await sharp(item.png).extract({
    left: item.bounds.left,
    top: item.bounds.top,
    width: item.bounds.width,
    height: item.bounds.height,
  }).resize({ height: idleWaveReference.bounds.height }).png().toBuffer()
  const resized = await sharp(crop).metadata()
  const left = Math.round(idleWaveReference.bounds.centerX - resized.width / 2) + manual.x
  const top = idleWaveReference.bounds.bottom - resized.height + 1 + manual.y
  if (left < 0 || top < 0 || left + resized.width > config.canvasSize || top + resized.height > config.canvasSize) {
    throw new Error(`${name} cannot fit normalized idle-wave canvas`)
  }
  item.offset = { x: left - item.bounds.left, y: top - item.bounds.top }
  item.scale = idleWaveReference.bounds.height / item.bounds.height
  item.png = await sharp({
    create: {
      width: config.canvasSize,
      height: config.canvasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite([{ input: crop, left, top }]).png().toBuffer()
  const raw = await sharp(item.png).raw().toBuffer({ resolveWithObject: true })
  item.bounds = alphaBounds(raw.data, raw.info.width, raw.info.height, config.alphaThreshold)
}

const readyTargetCenter = median(readyNames.map(name => processed.get(name).bounds.centerX))
for (const name of readyNames) {
  const item = processed.get(name)
  const crop = await sharp(item.png).extract({
    left: item.bounds.left,
    top: item.bounds.top,
    width: item.bounds.width,
    height: item.bounds.height,
  }).png().toBuffer()
  const left = Math.round(readyTargetCenter - item.bounds.width / 2)
    + config.readyAlignment.manualXOffsets[name]
  const top = item.bounds.top
  if (left < 0 || left + item.bounds.width > config.canvasSize) {
    throw new Error(`${name} cannot fit horizontally aligned ready canvas`)
  }
  item.offset = { x: left - item.bounds.left, y: 0 }
  item.png = await sharp({
    create: {
      width: config.canvasSize,
      height: config.canvasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite([{ input: crop, left, top }]).png().toBuffer()
  const raw = await sharp(item.png).raw().toBuffer({ resolveWithObject: true })
  item.bounds = alphaBounds(raw.data, raw.info.width, raw.info.height, config.alphaThreshold)
}

const manifest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  canvasSize: config.canvasSize,
  workingAnchor: { centerX: targetCenter, bottom: targetBottom, height: targetHeight },
  waveAnchor: {
    centerX: idleWaveReference.bounds.centerX,
    bottom: idleWaveReference.bounds.bottom,
    height: idleWaveReference.bounds.height,
  },
  readyAnchor: { centerX: readyTargetCenter },
  animations: {
    idle: idleAnimation.awake,
    wave: idleAnimation.wave,
    working: { delayMs: 220, frames: workingSequence },
    ready: { delayMs: 160, frames: readySequence },
  },
  assets: {},
}
for (const name of runtimeNames) {
  const item = processed.get(name)
  const webp = await sharp(item.png).webp({
    quality: idleWaveNames.includes(name)
      ? config.waveWebpQuality
      : idlePillowNames.includes(name)
        ? config.idlePillowWebpQuality
        : config.webpQuality,
    alphaQuality: 100,
    smartSubsample: true,
  }).toBuffer()
  await writeFile(resolve(outputDir, `${name}.webp`), webp)
  manifest.assets[name] = {
    source: `../${item.sourceName}.png`,
    sourceSha256: item.sourceHash,
    outputSha256: sha256(webp),
    bytes: webp.byteLength,
    backgroundRgb: item.background,
    removedPixels: item.removedPixels,
    ...(item.crop === undefined ? {} : { crop: item.crop }),
    ...(item.cropRationale === undefined ? {} : { cropRationale: item.cropRationale }),
    ...(item.scale === undefined ? {} : { scale: item.scale }),
    offset: item.offset ?? { x: 0, y: 0 },
    bounds: item.bounds,
  }
}
await writeFile(resolve(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

const cell = 256
const columns = 4
const rows = Math.ceil(runtimeNames.length / columns)
const labels = runtimeNames.map((name, index) => {
  const x = (index % columns) * cell
  const y = Math.floor(index / columns) * cell
  return `<text x="${x + 10}" y="${y + 24}" font-family="sans-serif" font-size="16" fill="#17324d">${name}</text>`
}).join('')
const labelSvg = Buffer.from(`<svg width="${cell * columns}" height="${cell * rows}" xmlns="http://www.w3.org/2000/svg">${labels}</svg>`)
const contactBase = sharp({
  create: { width: cell * columns, height: cell * rows, channels: 4, background: '#dcecf7' },
})
const contactComposites = []
for (const [index, name] of runtimeNames.entries()) {
  const image = await sharp(processed.get(name).png).resize(cell, cell).png().toBuffer()
  contactComposites.push({ input: image, left: (index % columns) * cell, top: Math.floor(index / columns) * cell })
}
contactComposites.push({ input: labelSvg, left: 0, top: 0 })
const contactSheet = await contactBase.composite(contactComposites).png().toBuffer()
await writeFile(resolve(outputDir, 'contact-sheet.png'), contactSheet)
await writeFile(resolve(docsDir, 'contact-sheet.png'), contactSheet)

async function writePreview(name, sequence, delay) {
  const gif = GIFEncoder()
  for (const [frameIndex, frameName] of sequence.entries()) {
    const frame = await sharp({
      create: { width: cell, height: cell, channels: 4, background: '#dcecf7' },
    }).composite([{ input: await sharp(processed.get(frameName).png).resize(cell, cell).png().toBuffer(), left: 0, top: 0 }])
      .raw()
      .toBuffer()
    const palette = quantize(frame, 256)
    const indexedPixels = applyPalette(frame, palette)
    const frameDelay = Array.isArray(delay) ? delay[frameIndex] ?? delay[0] : delay
    gif.writeFrame(indexedPixels, cell, cell, { palette, delay: frameDelay })
  }
  gif.finish()
  const gifBytes = gif.bytes()
  await writeFile(resolve(outputDir, name), gifBytes)
  await writeFile(resolve(docsDir, name), gifBytes)
}

await writePreview('working-preview.gif', workingSequence, 220)
await writePreview('ready-preview.gif', readySequence, 160)
await writePreview('idle-preview.gif', idleAnimation.preview.frames, idleAnimation.preview.durationsMs)
await writePreview('hover-preview.gif', idleAnimation.wave.frames, idleAnimation.wave.durationsMs)

console.log(`Generated ${runtimeNames.length} runtime assets in ${outputDir}`)
