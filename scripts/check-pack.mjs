import { spawnSync } from 'node:child_process'

const result = spawnSync('npm', ['pack', '--json', '--dry-run', '--ignore-scripts'], { encoding: 'utf8' })
if (result.status !== 0) {
  process.stderr.write(result.stderr)
  process.exit(result.status ?? 1)
}
const report = JSON.parse(result.stdout)[0]
const paths = report.files.map(file => file.path)
const forbidden = paths.filter(path =>
  path.startsWith('character/')
  || path.startsWith('tests/')
  || path.startsWith('scripts/')
  || path === 'PRD.md'
  || path.endsWith('.DS_Store')
  || path.includes('.env'),
)
const required = [
  'package.json',
  'lib/index.js',
  'lib/client.js',
  'cordis.patch.yml',
  'README.md',
  'README.zh-CN.md',
  'LICENSE',
  'LICENSES/CC-BY-4.0.txt',
  'ASSET_ATTRIBUTION.md',
]
const missing = required.filter(path => !paths.includes(path))
if (forbidden.length > 0 || missing.length > 0) {
  if (forbidden.length > 0) console.error(`Forbidden pack files:\n${forbidden.join('\n')}`)
  if (missing.length > 0) console.error(`Missing pack files:\n${missing.join('\n')}`)
  process.exitCode = 1
} else {
  console.log(`Package allowlist OK: ${paths.length} files, ${report.size} bytes packed`)
}
