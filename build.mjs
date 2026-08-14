import { rm, mkdir } from 'node:fs/promises'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'

const id = 'dsh-whale-pet'

await rm('lib', { recursive: true, force: true })
await mkdir('lib', { recursive: true })

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  sourcemap: true,
  legalComments: 'none',
})

await build({
  entryPoints: ['src/client/index.ts'],
  outfile: 'lib/client.js',
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: ['chrome120', 'firefox121', 'safari17'],
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
  loader: { '.webp': 'dataurl' },
  sourcemap: true,
  minify: true,
  legalComments: 'none',
  banner: { js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(id)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;` },
  footer: { js: 'return module.exports; } });' },
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
})

execFileSync(process.execPath, [
  './node_modules/typescript/bin/tsc',
  '-p',
  'tsconfig.build.json',
], { stdio: 'inherit' })
