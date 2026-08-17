import { access, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import process from 'node:process'

const args = process.argv.slice(2)
const packageIndex = args.indexOf('--package')
if (packageIndex < 0 || args[packageIndex + 1] === undefined) {
  throw new Error('usage: node scripts/smoke-harness.mjs --package <tarball> [--skip-browser]')
}
const packagePath = resolve(args[packageIndex + 1])
const skipBrowser = args.includes('--skip-browser')
await access(packagePath)

const dshHome = await mkdtemp(resolve(tmpdir(), 'dsh-whale-pet-smoke-'))
const env = { ...process.env, DSH_HOME: dshHome, NO_COLOR: '1', FORCE_COLOR: '0' }
const dsh = process.env.DSH_BIN ?? 'dsh'

function runDsh(commandArgs) {
  const result = spawnSync(dsh, commandArgs, { env, encoding: 'utf8' })
  if (result.status !== 0) {
    throw new Error(`dsh ${commandArgs.join(' ')} failed\n${result.stdout}\n${result.stderr}`)
  }
  return `${result.stdout}${result.stderr}`
}

async function stop(child) {
  if (child.exitCode !== null) return
  child.kill('SIGTERM')
  await Promise.race([
    new Promise(resolveExit => { child.once('exit', resolveExit) }),
    new Promise(resolveTimeout => { setTimeout(resolveTimeout, 5000) }),
  ])
  if (child.exitCode === null) child.kill('SIGKILL')
}

async function startWeb() {
  const child = spawn(dsh, ['--profile', 'web', '--host', '127.0.0.1', '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  let output = ''
  const append = chunk => { output += chunk.toString() }
  child.stdout.on('data', append)
  child.stderr.on('data', append)
  const url = await new Promise((resolveUrl, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`timed out waiting for Harness Web URL\n${output}`))
    }, 30_000)
    const check = () => {
      const match = output.match(/https?:\/\/127\.0\.0\.1:(\d+)/)
      if (match === null) return
      clearTimeout(timeout)
      resolveUrl(match[0])
    }
    child.stdout.on('data', check)
    child.stderr.on('data', check)
    child.once('exit', code => {
      clearTimeout(timeout)
      reject(new Error(`Harness Web exited before announcing a URL (${code})\n${output}`))
    })
  })
  return { child, url, output: () => output }
}

async function requireHtml(url) {
  const response = await fetch(url)
  const body = await response.text()
  if (!response.ok || !/<html/i.test(body)) throw new Error(`Harness root smoke failed: ${response.status}`)
}

async function dismissFirstRunNotice(page) {
  const noticeDialog = page.getByRole('dialog', { name: /Internal Testing Notice|内部测试/ })
  const providerDialog = page.getByRole('dialog', { name: /Add an API key|API.?key|密钥/ })
  try {
    await noticeDialog.waitFor({ state: 'visible', timeout: 15_000 })
    await noticeDialog.getByRole('button', { name: /Continue|继续/ }).click()
    await providerDialog.waitFor({ state: 'visible', timeout: 5000 })
    await providerDialog.getByRole('button', { name: /Configure later|稍后配置/ }).click()
    await page.locator('[role="presentation"]').waitFor({ state: 'hidden', timeout: 5000 })
  } catch (error) {
    const visibleDialogs = await page.getByRole('dialog').allTextContents()
    throw new Error(`${String(error)}\nVisible dialogs:\n${visibleDialogs.join('\n---\n')}`)
  }
}

async function waitForElementSize(page, selector, expectedSize) {
  await page.waitForFunction(({ target, expected }) => {
    const element = document.querySelector(target)
    if (!(element instanceof HTMLElement)) return false
    const box = element.getBoundingClientRect()
    return Math.abs(box.width - expected) < 1 && Math.abs(box.height - expected) < 1
  }, { target: selector, expected: expectedSize })
}

try {
  runDsh(['plugin', '--profile', 'web', 'add', packagePath])
  const composed = runDsh(['--profile', 'web', '--dump-config'])
  const occurrences = composed.match(/dsh-whale-pet/g)?.length ?? 0
  if (occurrences < 1) throw new Error('dsh-whale-pet is absent from composed config')

  const installed = await startWeb()
  try {
    await requireHtml(installed.url)
    const bundleResponse = await fetch(`${installed.url}/plugins/dsh-whale-pet/client.js`)
    const bundle = await bundleResponse.text()
    if (!bundleResponse.ok || !bundle.includes('__ModuleLoader__.load')) {
      throw new Error(`plugin client bundle smoke failed: ${bundleResponse.status}`)
    }
    if (!skipBrowser) {
      const { chromium } = await import('playwright')
      const browser = await chromium.launch({ headless: true })
      try {
        const page = await browser.newPage()
        const consoleErrors = []
        page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
        page.on('pageerror', error => { consoleErrors.push(`pageerror: ${error.message}`) })
        await page.goto(installed.url)
        const pet = page.locator('[data-dsh-whale-pet]')
        try {
          await pet.waitFor({ state: 'visible', timeout: 15_000 })
        } catch (error) {
          throw new Error(`${String(error)}\nBrowser errors:\n${consoleErrors.join('\n')}\nHarness output:\n${installed.output()}`)
        }
        await dismissFirstRunNotice(page)
        const petButton = pet.getByRole('button')
        await waitForElementSize(page, '.dwp-pet', 256)
        await petButton.hover()
        const greeting = page.locator('.dwp-bubble')
        await greeting.waitFor({ state: 'visible', timeout: 2000 })
        const greetingText = (await greeting.textContent())?.trim()
        if (greetingText !== "I'm right here!" && greetingText !== '我在这里～') {
          throw new Error(`unexpected idle greeting: ${greetingText ?? '<empty>'}`)
        }
        await petButton.click()
        try {
          await page.locator('.dwp-panel').waitFor({ state: 'visible', timeout: 5000 })
        } catch (error) {
          const expanded = await petButton.getAttribute('aria-expanded')
          throw new Error(`${String(error)}\naria-expanded=${expanded}\nBrowser errors:\n${consoleErrors.join('\n')}\nHarness output:\n${installed.output()}`)
        }
        if (await page.locator('.dwp-size,.dwp-toggle').count() !== 0) {
          throw new Error('retired size or animation controls are still visible')
        }
        await page.getByRole('button', { name: /Collapse pet|折叠宠物/ }).click()
        const launcher = page.getByRole('button', { name: /Restore pet|恢复宠物/ })
        await launcher.waitFor({ state: 'visible', timeout: 5000 })
        await waitForElementSize(page, '.dwp-launcher', 96)
        if (await launcher.locator('[data-asset="launcher"]').getAttribute('data-asset') !== 'launcher') {
          throw new Error('collapsed launcher does not use the chibi asset')
        }
        await launcher.click()
        await page.getByRole('button', { name: /Whale-girl pet|鲸鱼娘宠物/ }).waitFor({ state: 'visible' })
        await waitForElementSize(page, '.dwp-pet', 256)
        if (consoleErrors.length > 0) throw new Error(`browser console errors:\n${consoleErrors.join('\n')}`)
      } finally {
        await browser.close()
      }
    }
  } finally {
    await stop(installed.child)
  }

  runDsh(['plugin', '--profile', 'web', 'remove', 'dsh-whale-pet'])
  const removedConfig = runDsh(['--profile', 'web', '--dump-config'])
  if (removedConfig.includes('dsh-whale-pet')) throw new Error('plugin remains in config after uninstall')
  const removed = await startWeb()
  try { await requireHtml(removed.url) } finally { await stop(removed.child) }
  console.log(`Harness smoke OK in isolated DSH_HOME: ${dshHome}`)
} finally {
  if (process.env.KEEP_SMOKE_HOME !== '1') await rm(dshHome, { recursive: true, force: true })
}
