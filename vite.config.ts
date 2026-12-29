import { defineConfig } from 'vitest/config'
import preact from '@preact/preset-vite'
import { cpSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const PY = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']
const walk = (d: string, p = ''): string[] => readdirSync(join(d, p), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d, join(p, e.name)) : [join(p, e.name)]))
/** Copies the Python runtime out of node_modules and fills in the service worker's file list. */
const alchemy = () => ({
  name: 'alchemy',
  buildStart() { mkdirSync('public/pyodide', { recursive: true }); for (const f of PY) cpSync(`node_modules/pyodide/${f}`, `public/pyodide/${f}`) },
  configureServer() { mkdirSync('public/pyodide', { recursive: true }); for (const f of PY) cpSync(`node_modules/pyodide/${f}`, `public/pyodide/${f}`) },
  closeBundle() {
    const files = walk('dist').map(f => f.replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.endsWith('.map'))
    const isPy = (f: string) => f.startsWith('pyodide/')
    const h = (fs: string[]) => { const x = createHash('sha256'); for (const f of fs) x.update(f).update(readFileSync(join('dist', f))); return x.digest('hex').slice(0, 12) }
    const app = files.filter(f => !isPy(f)), py = files.filter(isPy)
    const bytes = py.reduce((n, f) => n + statSync(join('dist', f)).size, 0)
    const sw = readFileSync('dist/sw.js', 'utf8').replace('__APP__', JSON.stringify(app)).replace('__PY__', JSON.stringify(py)).replaceAll('__APP_V__', h(app)).replaceAll('__PY_V__', h(py))
    writeFileSync('dist/sw.js', sw)
    writeFileSync('dist/runtime.json', JSON.stringify({ pythonBytes: bytes, pythonCache: 'alchemy-py-' + h(py), files: py }))
  },
})
// A relative base lets one build work at a domain root, at a GitHub Pages subpath and on localhost.
export default defineConfig({
  base: './',
  plugins: [preact(), alchemy()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
