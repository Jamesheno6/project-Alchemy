// Python runs here, away from the page. Network and storage globals are removed after start-up.
// This lowers risk; a worker on the same origin is not a security boundary (docs/LIMITS.md).
import { loadPyodide } from './pyodide/pyodide.mjs'
let run
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'boot') {
      const py = await loadPyodide({ indexURL: new URL('./pyodide/', import.meta.url).href })
      py.runPython(data.harness)
      run = py.globals.get('_alchemy_run')
      run(JSON.stringify({ code: 'def f(): return 1', fn: 'f', cases: [{ args: [], expect: 1 }] }))
      for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'importScripts']) {
        for (let o = self; o; o = Object.getPrototypeOf(o)) { try { delete o[k] } catch { /* fixed property */ } }
        try { Object.defineProperty(self, k, { value: undefined, configurable: false, writable: false }) } catch { /* already gone */ }
      }
      postMessage({ type: 'ready' })
    } else if (data.type === 'run') {
      postMessage({ type: 'result', id: data.id, out: run(data.payload) })
    }
  } catch (e) {
    postMessage({ type: 'error', id: data.id, message: String((e && e.message) || e).slice(-600) })
  }
}
