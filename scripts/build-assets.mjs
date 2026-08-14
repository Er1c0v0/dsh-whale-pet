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
const runtimeNames = ['idle', 'working_0', 'working_1', 'working_2', 'working_3', 'need_input', 'ready', 'blocked']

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
  return { left, top, right, bottom, centerX: (left + right) / 2 }
}

async function shiftCanvas(buffer, width, height, dx, dy) {
  if (dx === 0 && dy === 0) return buffer
  const cropLeft = Math.max(0, -dx)
  const cropTop = Math.max(0, -dy)
  const cropWidth = width - Math.abs(dx)
  const cropHeight = height - Math.abs(dy)
  const cropped = await sharp(buffer)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .png()
    .toBuffer()
  return sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: cropped, left: Math.max(0, dx), top: Math.max(0, dy) }])
    .png()
    .toBuffer()
}

await mkdir(outputDir, { recursive: true })
await mkdir(docsDir, { recursive: true })
const processed = new Map()
for (const name of runtimeNames) {
  const source = await readFile(resolve(sourceDir, `${name}.png`))
  const actualHash = sha256(source)
  if (actualHash !== config.sources[name]) {
    throw new Error(`${name}.png hash mismatch: expected ${config.sources[name]}, got ${actualHash}`)
  }
  const decoded = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const removed = removeConnectedBackground(decoded.data, decoded.info.width, decoded.info.height)
  const resized = await sharp(removed.data, {
    raw: { width: decoded.info.width, height: decoded.info.height, channels: 4 },
  }).resize(config.canvasSize, config.canvasSize, { fit: 'fill' }).png().toBuffer()
  const raw = await sharp(resized).raw().toBuffer({ resolveWithObject: true })
  processed.set(name, {
    sourceHash: actualHash,
    background: removed.background,
    removedPixels: removed.removedPixels,
    png: resized,
    bounds: alphaBounds(raw.data, raw.info.width, raw.info.height),
  })
}

const working = runtimeNames.filter(name => name.startsWith('working_'))
const targetCenter = median(working.map(name => Math.round(processed.get(name).bounds.centerX)))
const targetBottom = median(working.map(name => processed.get(name).bounds.bottom))
for (const name of working) {
  const item = processed.get(name)
  const manual = config.workingAlignment.manualOffsets[name]
  const dx = Math.round(targetCenter - item.bounds.centerX) + manual.x
  const dy = Math.round(targetBottom - item.bounds.bottom) + manual.y
  item.offset = { x: dx, y: dy }
  item.png = await shiftCanvas(item.png, config.canvasSize, config.canvasSize, dx, dy)
  const raw = await sharp(item.png).raw().toBuffer({ resolveWithObject: true })
  item.bounds = alphaBounds(raw.data, raw.info.width, raw.info.height)
}

const manifest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  canvasSize: config.canvasSize,
  workingAnchor: { centerX: targetCenter, bottom: targetBottom },
  assets: {},
}
for (const name of runtimeNames) {
  const item = processed.get(name)
  const webp = await sharp(item.png).webp({
    quality: config.webpQuality,
    alphaQuality: 100,
    smartSubsample: true,
  }).toBuffer()
  await writeFile(resolve(outputDir, `${name}.webp`), webp)
  manifest.assets[name] = {
    source: `../${name}.png`,
    sourceSha256: item.sourceHash,
    outputSha256: sha256(webp),
    bytes: webp.byteLength,
    backgroundRgb: item.background,
    removedPixels: item.removedPixels,
    offset: item.offset ?? { x: 0, y: 0 },
    bounds: item.bounds,
  }
}
await writeFile(resolve(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

const cell = 256
const labels = runtimeNames.map((name, index) => {
  const x = (index % 4) * cell
  const y = Math.floor(index / 4) * cell
  return `<text x="${x + 10}" y="${y + 24}" font-family="sans-serif" font-size="16" fill="#17324d">${name}</text>`
}).join('')
const labelSvg = Buffer.from(`<svg width="${cell * 4}" height="${cell * 2}" xmlns="http://www.w3.org/2000/svg">${labels}</svg>`)
const contactBase = sharp({
  create: { width: cell * 4, height: cell * 2, channels: 4, background: '#dcecf7' },
})
const contactComposites = []
for (const [index, name] of runtimeNames.entries()) {
  const image = await sharp(processed.get(name).png).resize(cell, cell).png().toBuffer()
  contactComposites.push({ input: image, left: (index % 4) * cell, top: Math.floor(index / 4) * cell })
}
contactComposites.push({ input: labelSvg, left: 0, top: 0 })
const contactSheet = await contactBase.composite(contactComposites).png().toBuffer()
await writeFile(resolve(outputDir, 'contact-sheet.png'), contactSheet)
await writeFile(resolve(docsDir, 'contact-sheet.png'), contactSheet)

const gif = GIFEncoder()
for (const name of ['working_0', 'working_1', 'working_2', 'working_3', 'working_2', 'working_1']) {
  const frame = await sharp({
    create: { width: cell, height: cell, channels: 4, background: '#dcecf7' },
  }).composite([{ input: await sharp(processed.get(name).png).resize(cell, cell).png().toBuffer(), left: 0, top: 0 }])
    .raw()
    .toBuffer()
  const palette = quantize(frame, 256)
  const index = applyPalette(frame, palette)
  gif.writeFrame(index, cell, cell, { palette, delay: 600 })
}
gif.finish()
const gifBytes = gif.bytes()
await writeFile(resolve(outputDir, 'working-preview.gif'), gifBytes)
await writeFile(resolve(docsDir, 'working-preview.gif'), gifBytes)

console.log(`Generated ${runtimeNames.length} runtime assets in ${outputDir}`)
