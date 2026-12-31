import { defineConfig } from 'vitest/config'
import preact from '@preact/preset-vite'
import { cpSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const PY = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']
const walk = (d: string, p = ''): string[] => readdirSync(join(d, p), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d, join(p, e.name)) : [join(p, e.name)]))
// Keep repository notices and the offline distribution in sync.
function preparePublicFiles() {
  mkdirSync('public/pyodide', { recursive: true })
  for (const f of PY) cpSync(`node_modules/pyodide/${f}`, `public/pyodide/${f}`)
  mkdirSync('public/licences/project', { recursive: true })
  for (const name of ['LICENSE', 'LICENSE-CONTENT', 'TRADEMARKS', 'THIRD-PARTY-NOTICES']) {
    cpSync(name === 'LICENSE' ? name : name + '.md', `public/licences/project/${name}.txt`)
  }
}

const alchemy = () => ({
  name: 'alchemy',
  buildStart: preparePublicFiles,
  /** Built pages may only talk to their own origin. The dev server needs more, so this applies to builds alone. */
  transformIndexHtml: { order: 'post' as const, handler: (html: string, ctx: { server?: unknown }) => (ctx.server ? html : html.replace('<title>', `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://mmvqrkxknxybgpracntt.supabase.co; object-src 'none'; base-uri 'none'; form-action 'none'">\n<title>`)) },
  closeBundle() {
    const pyAll = PY.map(f => 'pyodide/' + f).sort()
    const pyHash = createHash('sha256'); for (const f of pyAll) pyHash.update(f).update(readFileSync(join('dist', f)))
    const pyV = pyHash.digest('hex').slice(0, 12)
    writeFileSync('dist/runtime.json', JSON.stringify({ pythonBytes: pyAll.reduce((n, f) => n + statSync(join('dist', f)).size, 0), pythonVersion: pyV, files: pyAll }))
    const files = walk('dist').map(f => f.replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.endsWith('.map'))
    const isPy = (f: string) => f.startsWith('pyodide/')
    const h = (fs: string[]) => { const x = createHash('sha256'); for (const f of fs) x.update(f).update(readFileSync(join('dist', f))); return x.digest('hex').slice(0, 12) }
    const app = files.filter(f => !isPy(f)).sort()
    const sw = readFileSync('dist/sw.js', 'utf8').replace('__APP__', JSON.stringify(app)).replace('__PY__', JSON.stringify(pyAll)).replaceAll('__APP_V__', h(app)).replaceAll('__PY_V__', pyV)
    writeFileSync('dist/sw.js', sw)
  },
})
// A relative base lets one build work at a domain root, at a GitHub Pages subpath and on localhost.
export default defineConfig({
  base: './',
  plugins: [preact(), alchemy()],
  build: { license: { fileName: 'licences/packages.txt' }, target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
