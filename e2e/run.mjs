// Browser checks against the production build, served from a subpath as GitHub Pages does.
// Usage: npm run build && npm run e2e [-- name]   Add SHOTS=1 to save screenshots to e2e/shots.
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { extname, join } from 'node:path'
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { TASKS, lessonById } from '../src/content/index.ts'
import { LABS } from '../src/content/labs.ts'
import { Rng } from '../src/engine/rng.ts'
import { traceAsks } from '../src/engine/arm.ts'
import { comboKey, combos } from '../src/engine/rust.ts'
let pw; try { pw = await import('playwright') } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright') }
const { chromium, devices } = pw.default ?? pw
const rec = JSON.parse(readFileSync(new URL('../src/content/rust-results.json', import.meta.url)))
const DIST = new URL('../dist/', import.meta.url).pathname, SUB = '/project-alchemy/', SHOTS = process.env.SHOTS && new URL('./shots/', import.meta.url).pathname
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const MIME = { '.txt': 'text/plain; charset=utf-8', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.zip': 'application/zip' }
// A second subpath, whose service worker can be switched to a newer version.
const UPD = '/update/'; let newer = false
const server = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); const base = [SUB, UPD].find(b => p.startsWith(b)); let f = base ? p.slice(base.length) || 'index.html' : null; if (!f || f.includes('..') || !existsSync(join(DIST, f))) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }); const body = readFileSync(join(DIST, f)); r.end(base === UPD && f === 'sw.js' && newer ? String(body).replace(/(APP = 'alchemy-app-' \+ scope \+ ')/, '$1next-') : body) })
await new Promise(r => server.listen(0, r))
const URL0 = `http://localhost:${server.address().port}${SUB}`
const browser = await chromium.launch()
const must = (c, m) => { if (!c) throw new Error(m) }

async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 850 }, acceptDownloads: true, ...opts }), p = await ctx.newPage(), errs = []
  p.setDefaultTimeout(12000)
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET|Failed to load resource/.test(m.text())) errs.push(m.text()) })
  await p.goto(opts.url ?? URL0); await p.locator('main h1').waitFor()
  return { ctx, p, errs }
}
const state = p => p.evaluate(() => new Promise((res, rej) => { const o = indexedDB.open('project-alchemy', 1); o.onsuccess = () => { const g = o.result.transaction('kv').objectStore('kv').get('state'); g.onsuccess = () => { res(g.result); o.result.close() } }; o.onerror = rej }))
const settle = p => p.waitForTimeout(120)
const text = s => s.replace(/`|\*\*/g, '')
const found = async p => { await p.getByRole('button', { name: 'Start from foundations' }).click(); await p.getByRole('link', { name: 'Continue' }).waitFor(); await settle(p) }
const lesson = async (p, id) => { await p.goto(URL0 + '#/lesson/' + id); await p.getByRole('heading', { name: lessonById(id).title, level: 1 }).waitFor(); await settle(p) }
const code = async (p, s) => { await p.locator('.cm-content').fill(s) }
const pass = p => p.locator('.result.good').waitFor({ timeout: 45000 }), fail = p => p.locator('.result.fail').waitFor({ timeout: 45000 })
const rustPick = t => combos(t).find(c => { const o = rec.tasks[t.id].runs[comboKey(t, c)]; return o.k === 'ran' && !o.panic && o.rows.every(r => r[1] === r[2]) })

/** Solves any task through the interface, the way a learner would. */
async function solve(p, t, seed, go) {
  const r = new Rng(seed), w = p.locator('.task')
  if (t.kind === 'predict') { await w.locator('input.answer').fill(t.gen(r).answer); await w.getByRole('button', { name: 'Check', exact: true }).click() }
  if (t.kind === 'choice') { const i = t.gen(r); for (const [k, o] of i.options.entries()) if (o.ok) await w.locator('.opts input').nth(k).check(); await w.getByRole('button', { name: 'Check', exact: true }).click() }
  if (t.kind === 'bytes') { for (const b of t.gen(r).answer) await w.getByRole('button', { name: `Byte ${b}`, exact: true }).click(); await w.getByRole('button', { name: 'Check', exact: true }).click() }
  if (t.kind === 'order') { for (const l of t.orders[0]) await w.locator('.pool button').filter({ has: p.locator('code', { hasText: new RegExp('^' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).first().click(); await w.getByRole('button', { name: 'Check', exact: true }).click() }
  if (t.kind === 'trace') for (const a of traceAsks(t.src, t.gen(r), t.maxAsks)) { await w.locator('input.answer').fill(a.answer); await w.getByRole('button', { name: 'Check', exact: true }).click() }
  if (t.kind === 'rust') { const c = rustPick(t); for (const [i, k] of Object.keys(t.slots).entries()) await w.locator('select').nth(i).selectOption(String(c[k])); await w.getByRole('button', { name: go ?? 'Compile and test' }).click() }
  if (t.kind === 'python' || t.kind === 'arm') { await code(p, t.solution); await w.getByRole('button', { name: go ?? 'Run checks' }).click() }
}
async function runLesson(p, id) {
  const l = lessonById(id)
  for (const [i, t] of l.tasks.entries()) {
    await p.getByRole('heading', { name: `Task ${i + 1} of ${l.tasks.length}` }).waitFor(); await settle(p)
    if (t.kind === 'breaker') { const v = BREAK[t.id]; for (const [k, x] of v.entries()) await p.locator('.task input.answer').nth(k).fill(x); await p.getByRole('button', { name: 'Try this input' }).click() }
    else await solve(p, t, (await state(p)).lessons[id].seeds[t.id])
    await pass(p); await p.getByRole('button', { name: i + 1 < l.tasks.length ? 'Next task' : 'Finish lesson' }).click()
  }
  await p.getByText('Lesson complete').waitFor(); await settle(p)
}
const BREAK = { 'c02.l03.t1': ['100', '100'], 'c04.l03.t2': ['1,2,3,4,5,6', '3', '1', '0'], 'c05.l03.t1': ['4, 9'], 'c06.l03.t2': ['1,2,3', '1,2'], 'c06.l05.t2': ['50000', '50000'], 'c07.l08.t1': ['1, 1', '1, 1'] }
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: SHOTS + n + '.png', fullPage: !n.includes('fold') }) }

const tests = {
  async 'account registration, separate guest data, sync and conflict protection'() {
    let row = { revision: 0, snapshot: null, terms_version: '2026-12-31' }, registration, writes = 0
    const device = async () => {
      const { p, errs } = await open({ serviceWorkers: 'block' })
      await p.route('https://*.supabase.co/**', async route => {
        const req = route.request(), path = new URL(req.url()).pathname
        let json
        const user = { id: 'test-account', email: 'learner@example.invalid' }
        if (path === '/auth/v1/signup') {
          registration = req.postDataJSON().data
          json = user
        } else if (path === '/auth/v1/token') {
          json = { access_token: 'testing', token_type: 'bearer', refresh_token: 'testing', expires_in: 3600, user }
        } else if (path === '/rest/v1/study_accounts' && req.method() === 'GET') json = row
        else if (path === '/rest/v1/study_accounts' && req.method() === 'PATCH') {
          if (new URL(req.url()).searchParams.get('revision') !== 'eq.' + row.revision) json = []
          else {
            row = { ...row, revision: row.revision + 1, snapshot: req.postDataJSON().snapshot }
            writes++
            json = [{ revision: row.revision }]
          }
        } else if (path === '/auth/v1/logout') json = {}
        else { errs.push('unexpected request ' + path); return route.abort() }
        await route.fulfill({ json })
      })
      await p.getByRole('link', { name: 'Sign in' }).click()
      await p.getByLabel('Email').waitFor()
      return { p, errs }
    }
    const credentials = async p => {
      await p.getByLabel('Email').fill('learner@example.invalid')
      await p.getByLabel('Password').fill('local-test-password')
    }
    const login = async p => {
      await credentials(p)
      await p.getByRole('button', { name: 'Sign in' }).click()
      await p.getByRole('link', { name: 'Account' }).waitFor()
    }
    const a = await device()
    await a.p.getByText('Create a team account').click()
    await credentials(a.p)
    await a.p.getByRole('button', { name: 'Create account' }).click()
    must(!registration, 'missing age or terms accepted')
    await a.p.getByRole('checkbox').first().check()
    await a.p.getByRole('checkbox').last().check()
    await a.p.getByRole('button', { name: 'Create account' }).click()
    await a.p.getByText(/Check your email/).waitFor()
    must(JSON.stringify(registration) === '{"adult_confirmed":true,"terms_version":"2026-12-31"}', 'unexpected profile fields')
    await login(a.p)
    await found(a.p)
    await a.p.locator('footer').getByText('Saved').waitFor()
    must(writes && row.snapshot.state.onboarded, 'progress was not sent')
    const b = await device()
    await login(b.p)
    await b.p.getByRole('link', { name: 'Continue' }).waitFor()
    await lesson(b.p, 'c01.l03')
    await code(b.p, '# saved on device B')
    await b.p.waitForTimeout(1500)
    must(Object.values(row.snapshot.drafts).some(d => d.code.includes('device B')), 'missing cloud draft')
    await lesson(a.p, 'c01.l01')
    await a.p.getByRole('alert').filter({ hasText: 'different session' }).waitFor()
    await b.p.getByRole('link', { name: 'Account' }).click()
    await b.p.getByRole('button', { name: 'Sign out' }).click()
    await b.p.getByRole('button', { name: 'Check my skills' }).waitFor()
    return [...a.errs, ...b.errs]
  },
  async 'welcome works without the course, editor or Python, even with an invalid hash'() {
    const { p, errs } = await open({ url: URL0 + '#/%zz', serviceWorkers: 'block' })
    const files = await p.evaluate(() => performance.getEntriesByType('resource').map(r => r.name))
    must(!files.some(f => /assets\/(cloud|screens|editor)-|pyodide\//.test(f)), 'unexpected startup requests ' + files)
    await found(p)
    return errs
  },
  async 'offline licences open as text and neighbouring Pages caches survive'() {
    const { p, ctx, errs } = await open()
    await p.evaluate(() => navigator.serviceWorker.ready)
    const other = 'alchemy-app-' + encodeURIComponent(URL0) + ':sibling'
    await p.evaluate(key => caches.open(key).then(() => true), other)
    await p.goto(URL0.replace(SUB, UPD))
    await p.evaluate(() => navigator.serviceWorker.ready)
    must(await p.evaluate(key => caches.has(key), other), 'another site lost its cache')
    await ctx.setOffline(true)
    await p.goto(URL0 + '#/settings')
    await p.getByText('Project Alchemy licences').waitFor()
    for (const name of ['LICENSE', 'LICENSE-CONTENT', 'TRADEMARKS', 'THIRD-PARTY-NOTICES']) {
      const link = p.locator(`a[href="./licences/project/${name}.txt"]`)
      const body = await link.evaluate(async a => (await fetch(a.href)).text())
      must(body === readFileSync(name === 'LICENSE' ? name : name + '.md', 'utf8'), 'offline notice mismatch ' + name)
    }
    await p.goto(URL0 + 'licences/packages.txt')
    must((await p.locator('body').innerText()).includes('## preact -'), 'missing Preact licence')
    return errs
  },
  async 'placement: all correct, with a refresh part-way'() {
    const { p, errs } = await open(); await shot(p, 'welcome')
    await p.getByRole('button', { name: 'Check my skills' }).click()
    for (let i = 0; i < 15; i++) {
      await settle(p); const d = (await state(p)).diagnostic; if (d.done) break
      if (i === 4) { await p.reload(); await p.getByRole('heading', { name: 'Question 5 of 9' }).waitFor() }
      const id = d.queue[d.index]; await solve(p, TASKS.get(id), d.seeds[id], 'Submit')
      await p.waitForFunction(i => !document.querySelector('h1')?.textContent.startsWith(`Question ${i} `) && !document.querySelector('h1')?.textContent.startsWith(`Question ${i},`), i + 1, { timeout: 45000 })
    }
    await p.getByRole('heading', { name: 'Where you stand' }).waitFor(); const s = await state(p)
    must(s.evidence.every(e => e.ok), 'some answers were marked wrong: ' + s.evidence.filter(e => !e.ok).map(e => e.task)); must(!(await p.locator('.continue').innerText()).includes('A pixel is a number'), 'a strong learner was sent to the start')
    await shot(p, 'placement'); return errs
  },
  async 'placement: nothing known starts at lesson one'() {
    const { p, errs } = await open(); await p.getByRole('button', { name: 'Check my skills' }).click()
    for (let i = 0; i < 15 && !(await p.getByRole('heading', { name: 'Where you stand' }).count()); i++) { await p.getByRole('button', { name: "I don't know" }).click(); await settle(p) }
    await p.locator('.continue').getByText('A pixel is a number').waitFor(); return errs
  },
  async 'wrong answer, hint, then success; refresh keeps the place'() {
    const { p, errs } = await open(); await found(p); await p.getByRole('link', { name: 'Continue' }).click(); await settle(p)
    await p.locator('.task input.answer').fill('1'); await p.getByRole('button', { name: 'Check', exact: true }).click(); await fail(p)
    await p.getByRole('button', { name: 'Give me a hint' }).click(); await p.locator('.hint').waitFor(); await settle(p)
    let s = await state(p); await solve(p, TASKS.get('c01.l01.t1'), s.lessons['c01.l01'].seeds['c01.l01.t1']); await pass(p); await settle(p)
    s = await state(p); must(s.evidence.map(e => `${e.ok}/${e.help}`).join() === 'false/none,true/hint', 'help was not recorded'); must(s.xp === 5, 'assisted XP')
    await p.getByRole('button', { name: 'Next task' }).click(); await settle(p); await p.reload(); await p.getByRole('heading', { name: 'Task 2 of 2' }).waitFor(); return errs
  },
  async 'Python: alternatives pass, hard-coding fails, endless loops stop, drafts survive'() {
    const { p, errs } = await open(); await found(p); await lesson(p, 'c06.l02'); const run = () => p.getByRole('button', { name: 'Run checks' }).click()
    await code(p, 'def dot(a, b):\n    return 9\n'); await run(); await fail(p); await shot(p, 'python-fail')
    await code(p, 'def dot(a, b)\n    return 9\n'); await run(); await p.getByText('could not parse').waitFor()
    await code(p, 'def dot(a, b):\n    while True: pass\n'); await run(); await p.getByText('Stopped after 6 seconds').waitFor({ timeout: 20000 })
    must((await p.locator('.cm-content').innerText()).includes('while True'), 'draft lost after a timeout')
    await code(p, 'import js\ndef dot(a, b):\n    for n in ("fetch", "XMLHttpRequest", "indexedDB"):\n        if getattr(js, n, None): raise RuntimeError("open " + n)\n    raise KeyError("closed")\n'); await run(); await p.locator('.result', { hasText: 'KeyError: ' }).waitFor({ timeout: 45000 })
    const alt = 'def dot(a, b):\n    if len(a) != len(b):\n        raise ValueError\n    return a[0] * b[0] + dot(a[1:], b[1:]) if a else 0\n'
    await code(p, alt); await p.waitForTimeout(500); await p.reload(); await p.locator('.cm-content').waitFor(); must((await p.locator('.cm-content').innerText()).includes('a[1:]'), 'draft lost on refresh')
    await run(); await pass(p); await settle(p); const s = await state(p); must(s.evidence.length === 3 && s.evidence.filter(e => !e.ok).length === 2, 'syntax errors and timeouts must not count as evidence: ' + s.evidence.length); return errs
  },
  async 'a revealed solution needs a fresh attempt'() {
    const { p, errs } = await open(); await found(p); await lesson(p, 'c01.l02'); const id = 'c01.l02.t1', seed = async () => (await state(p)).lessons['c01.l02'].seeds[id]
    for (const n of ['Give me a hint', 'Next hint', 'Show the worked solution']) await p.getByRole('button', { name: n }).click(); await settle(p)
    const a = await seed(); await solve(p, TASKS.get(id), a); await pass(p); must(!(await p.getByRole('button', { name: 'Next task' }).count()), 'advanced after a reveal')
    await p.getByRole('button', { name: 'Start a fresh attempt' }).click(); await settle(p); const b = await seed(); must(a !== b, 'same data after a reveal')
    await solve(p, TASKS.get(id), b); await pass(p); await p.getByRole('button', { name: 'Next task' }).waitFor(); await settle(p); must((await state(p)).evidence.map(e => e.help).join() === 'revealed,none', 'help levels'); return errs
  },
  async 'the dot-product sequence, start to finish'() {
    const { p, errs } = await open(); await found(p)
    for (const id of ['c06.l01', 'c06.l02', 'c06.l03', 'c06.l04', 'c06.l05', 'c06.l06', 'c06.l07', 'c06.l08']) { await lesson(p, id); if (id === 'c06.l06') { await p.getByRole('button', { name: /^Pin the/ }).click(); await shot(p, 'trace') } await runLesson(p, id) }
    await p.getByRole('button', { name: /all three versions/ }).click(); await shot(p, 'finish'); return errs
  },
  async 'chapter 7, start to finish'() {
    const { p, errs } = await open(); await found(p)
    for (let i = 1; i <= 8; i++) { const id = `c07.l0${i}`; await lesson(p, id); await shot(p, id); await runLesson(p, id) }
    await p.getByRole('button', { name: /all three versions/ }).click(); await p.getByRole('heading', { name: 'Normalise a vector' }).waitFor(); await p.goto(URL0 + '#/skills'); await settle(p); await shot(p, 'skills7'); return errs
  },
  async 'AArch64: step through a failing case'() {
    const { p, errs } = await open(); await found(p); await lesson(p, 'c06.l07'); await p.getByRole('button', { name: 'Run checks' }).click(); await fail(p)
    await p.getByRole('button', { name: 'Step through' }).click(); for (let i = 0; i < 4; i++) await p.getByRole('button', { name: 'Step', exact: true }).click(); await p.getByText(/^Step 4 of/).waitFor(); await shot(p, 'stepper')
    await code(p, 'vadd.i32 q0, q1, q2\n'); await p.getByRole('button', { name: 'Run checks' }).click(); await p.getByText(/outside this simulator/).waitFor(); return errs
  },
  async 'Rust: compiler message, then success'() {
    const { p, errs } = await open(); await found(p); await lesson(p, 'c01.l05'); await p.locator('.task select').first().selectOption('2'); await p.getByRole('button', { name: 'Compile and test' }).click(); await p.getByText(/The compiler rejected this \(E0/).waitFor(); await shot(p, 'rust'); await runLesson(p, 'c01.l05'); return errs
  },
  async 'Prompt Lab one, to the score'() {
    const { p, errs } = await open(); await found(p); const l = LABS[0]; await p.goto(URL0 + '#/lab/lab1')
    const pick = async (box, opts) => { for (const [i, o] of opts.entries()) if (o.ok) await box.locator('input').nth(i).check() }
    await pick(p.locator('.lab .opts'), l.missing); await p.getByRole('button', { name: 'Check' }).click(); await p.getByRole('button', { name: 'Write the brief' }).click()
    for (const [i, f] of l.fields.entries()) await pick(p.locator('fieldset').nth(i), f.options); await p.getByRole('button', { name: 'Check the brief' }).click(); await p.getByRole('button', { name: 'See what comes back' }).click()
    const input = { a: ['1,2', '3'], b: ['50000', '50000'], c: ['1', '1'], d: ['1', '1'] }
    for (const c of l.candidates) { await pick(p.locator('.lab .opts'), c.predict); await p.getByRole('button', { name: 'Check' }).click(); for (const [i, v] of input[c.id].entries()) await p.locator('.lab input.answer').nth(i).fill(v); await p.getByRole('button', { name: 'Run both' }).click(); await p.locator('.cases').waitFor(); await p.getByRole('button', { name: c.verdict === 'accept' ? 'Accept' : 'Reject' }).click(); if (c.id === 'b') await shot(p, 'lab'); await p.getByRole('button', { name: 'Continue' }).click() }
    await pick(p.locator('.lab .opts'), l.revise); await p.getByRole('button', { name: 'Check' }).click(); await p.getByRole('button', { name: 'See the result' }).click(); await p.getByText('How it went').waitFor(); await settle(p); must((await state(p)).labs.lab1.score === 100, 'score'); return errs
  },
  async 'offline restart, with Python'() {
    const { ctx, p, errs } = await open(); await found(p); await p.goto(URL0 + '#/settings'); await p.getByRole('button', { name: 'Download Python now' }).click({ timeout: 20000 }); await p.getByText('✓ Python is downloaded.').waitFor({ timeout: 30000 })
    await ctx.setOffline(true); await p.reload(); await lesson(p, 'c01.l03'); await p.getByText('You are offline.').waitFor(); await runLesson(p, 'c01.l03'); return errs
  },
  async 'offline after going straight to a Python lesson on the first visit'() {
    const { ctx, p, errs } = await open(); await found(p); await lesson(p, 'c01.l03'); await p.getByText('Loading Python').waitFor({ state: 'hidden', timeout: 30000 })
    await p.goto(URL0 + '#/settings'); await p.getByText('✓ Python is downloaded.').waitFor({ timeout: 30000 }); await ctx.setOffline(true); await p.reload(); await lesson(p, 'c01.l03'); await runLesson(p, 'c01.l03'); return errs
  },
  async 'reviews fall due, and a lapse returns tomorrow'() {
    const { p, errs } = await open(); await p.clock.install(); await p.reload(); await found(p); await lesson(p, 'c01.l01'); await runLesson(p, 'c01.l01'); await p.goto(URL0 + '#/'); await p.getByText('Nothing is due').waitFor()
    await p.clock.setSystemTime(Date.now() + 2 * 864e5); await p.reload(); await p.getByRole('link', { name: 'Start review' }).click(); await p.getByRole('heading', { name: 'Review', exact: true }).waitFor(); await settle(p)
    const before = (await state(p)).evidence.length, w = p.locator('.task')
    if (await w.locator('.cm-content').count()) await w.getByRole('button', { name: 'Run checks' }).click()
    else { must(await w.locator('input.answer').count(), 'the review picked a task this check cannot answer wrongly'); await w.locator('input.answer').fill('987654'); await w.getByRole('button', { name: 'Check', exact: true }).click() }
    await fail(p); await settle(p); const s = await state(p), e = s.evidence.at(-1), now = await p.evaluate(() => Date.now()); must(s.evidence.length === before + 1 && e.source === 'review' && !e.ok, 'the miss was not recorded')
    const days = e.skills.map(k => (s.reviews[k].due - now) / 864e5); must(days.every(d => d > 0.9 && d <= 1.01), 'a missed skill should return in one day, got ' + days); return errs
  },
  async 'export, conflict preview, import'() {
    const a = await open(); await found(a.p); await lesson(a.p, 'c01.l01'); await runLesson(a.p, 'c01.l01'); await lesson(a.p, 'c01.l03'); await code(a.p, 'def scale(p, n, d):\n    return 1\n'); await a.p.waitForTimeout(500); await a.p.goto(URL0 + '#/settings')
    const [d] = await Promise.all([a.p.waitForEvent('download'), a.p.getByRole('button', { name: 'Export' }).click()]), file = await d.path()
    const b = await open(); await found(b.p); await lesson(b.p, 'c01.l03'); await code(b.p, 'def scale(p, n, d):\n    return 2\n'); await b.p.waitForTimeout(500); await b.p.goto(URL0 + '#/settings'); await b.p.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await b.p.getByText('not a Project Alchemy export').waitFor()
    await b.p.locator('input[type=file]').setInputFiles(file); await b.p.getByText(/differs? from this device/).waitFor(); await shot(b.p, 'import'); await b.p.getByLabel('When code differs, keep').selectOption('there'); await b.p.getByRole('button', { name: 'Combine' }).click(); await b.p.getByText('are now combined').waitFor(); await settle(b.p)
    must((await state(b.p)).lessons['c01.l01'].done, 'lesson not imported'); await lesson(b.p, 'c01.l03'); must((await b.p.locator('.cm-content').innerText()).includes('return 1'), 'draft not imported'); return [...a.errs, ...b.errs]
  },
  async 'phone: no sideways scroll, big targets, panes keep their place'() {
    const { p, errs } = await open(devices['iPhone 13']); await shot(p, 'm-welcome'); await found(p)
    for (const r of ['', 'privacy', 'terms', 'account', 'map', 'practice', 'lab', 'lab/lab3', 'skills', 'projects', 'settings', 'lesson/c06.l06', 'lesson/c06.l07', 'lesson/c04.l05', 'lesson/c04.l01', 'lesson/c02.l02', 'lesson/c07.l05', 'lesson/c07.l06', 'challenge/dot.rust']) {
      await p.goto(URL0 + '#/' + r); await p.locator('main h1').first().waitFor(); await settle(p); const t = p.getByRole('tab', { name: 'Work' }); if (await t.count()) await t.tap(); await settle(p)
      const o = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,a.button,select')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => e.textContent) })); must(o.over <= 0, `${r} scrolls sideways by ${o.over}px`); must(!o.small.length, `${r} small targets: ${o.small}`); await shot(p, 'm-' + (r.replace(/\W/g, '-') || 'home'))
    }
    await p.goto(URL0 + '#/lesson/c06.l07'); await p.evaluate(() => scrollTo(0, 260)); await settle(p); const y = await p.evaluate(() => scrollY); await p.getByRole('tab', { name: 'Work' }).tap(); await settle(p); await p.getByRole('tab', { name: 'Learn' }).tap(); await settle(p); must(Math.abs((await p.evaluate(() => scrollY)) - y) < 5, 'scroll position lost')
    await p.getByRole('tab', { name: 'Work' }).tap(); await p.locator('.cm-content').tap(); await p.locator('.punct').getByRole('button', { name: '#', exact: true }).tap(); must((await p.locator('.cm-content').innerText()).includes('#'), 'symbol bar'); return errs
  },
  async 'Python cannot load in the skills check: nothing is recorded, and retrying works'() {
    const { ctx, p, errs } = await open({ serviceWorkers: 'block' }); let block = true; await ctx.route('**/pyodide/**', r => (block ? r.abort() : r.continue()))
    await p.getByRole('button', { name: 'Check my skills' }).click(); await settle(p)
    let n = 0; for (; n < 9; n++) { const d = (await state(p)).diagnostic; if (TASKS.get(d.queue[d.index]).kind === 'python') break; await p.getByRole('button', { name: "I don't know" }).click(); await settle(p) }
    must(n < 9, 'no Python question was found'); const d = (await state(p)).diagnostic, t = TASKS.get(d.queue[d.index]); await p.getByText('Python could not load').waitFor(); await code(p, t.solution)
    await p.getByRole('button', { name: 'Submit' }).click(); await fail(p); await settle(p); must((await state(p)).evidence.length === n && (await state(p)).diagnostic.index === n, 'a loading failure was treated as an answer')
    block = false; await p.getByRole('button', { name: 'Try again' }).click(); await p.getByText('Python could not load').waitFor({ state: 'hidden', timeout: 30000 }); await p.getByText('Loading Python').waitFor({ state: 'hidden', timeout: 30000 })
    await p.getByRole('button', { name: 'Submit' }).click(); await p.getByRole('heading', { name: new RegExp(`Question ${n + 2}\\b`) }).waitFor({ timeout: 30000 }); await settle(p); must((await state(p)).evidence.at(-1).ok, 'the retry was not accepted'); return errs.filter(e => !/pyodide|fetch|module/i.test(e))
  },
  async 'an app update waits for consent and keeps drafts'() {
    const url = URL0.replace(SUB, UPD), { p, errs } = await open({ url }); await found(p); await p.goto(url + '#/settings'); await p.getByText('✓ Lessons are ready offline.').waitFor()
    await p.goto(url + '#/lesson/c01.l03'); await p.locator('.cm-content').waitFor(); await code(p, '# my draft\n'); await p.waitForTimeout(500)
    newer = true; await p.reload(); await p.getByText('A new version is ready').waitFor(); await Promise.all([p.waitForEvent('load'), p.getByRole('button', { name: 'Update now' }).click()])
    await p.locator('.cm-content').waitFor(); must((await p.locator('.cm-content').innerText()).includes('my draft'), 'draft lost in the update'); await settle(p)
    const c = await p.evaluate(() => caches.keys()); must(c.filter(k => k.startsWith('alchemy-app-')).every(k => k.includes('next')), 'the old cache is still there: ' + c); return errs
  },
  async 'accessibility rules, both themes'() {
    const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), bad = []
    await Promise.all(['light', 'dark'].map(async colorScheme => { const { p } = await open({ colorScheme }); const run = async n => { await p.evaluate(axe); const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })); for (const v of r.violations) bad.push(`${colorScheme} ${n}: ${v.id} ${v.nodes.slice(0, 2).map(x => x.target + ' ' + (x.any[0]?.message ?? '')).join(' ; ')}`) }
      await p.goto(URL0 + '#/settings'); await p.getByLabel('Theme').selectOption(colorScheme)
      await p.goto(URL0 + '#/'); await p.getByText('Check my skills').waitFor(); await settle(p)
      await run('welcome'); await found(p); for (const r of ['', 'privacy', 'terms', 'account', 'map', 'practice', 'lab', 'lab/lab3', 'skills', 'projects', 'settings', 'lesson/c06.l06', 'lesson/c06.l07', 'lesson/c04.l05', 'lesson/c04.l01', 'lesson/c02.l02']) { await p.goto(URL0 + '#/' + r); await p.locator('main h1').first().waitFor(); await settle(p); await run(r || 'home') }
      await p.goto(URL0 + '#/lesson/c06.l07'); await p.getByRole('button', { name: 'Run checks' }).click(); await fail(p); await run('failed result') }))
    must(!bad.length, bad.join('\n')); return []
  },
  async 'keyboard only: answer a question and leave the editor'() {
    const { p, errs } = await open(); await found(p); await lesson(p, 'c01.l01'); const s = await state(p); await p.locator('.task input.answer').focus(); await p.keyboard.type(TASKS.get('c01.l01.t1').gen(new Rng(s.lessons['c01.l01'].seeds['c01.l01.t1'])).answer); await p.keyboard.press('Enter'); await pass(p)
    await lesson(p, 'c01.l03'); await p.locator('.cm-content').focus(); await p.keyboard.press('Escape'); await p.keyboard.press('Tab'); must(!(await p.evaluate(() => document.activeElement.closest('.cm-editor'))), 'trapped in the editor')
    await p.getByRole('separator').focus(); await p.keyboard.press('ArrowRight'); must((await p.getByRole('separator').getAttribute('aria-valuenow')) === '47', 'pane resize'); return errs
  },
  async 'screens in both themes'() {
    for (const colorScheme of ['dark', 'light']) { const { p } = await open({ colorScheme }); await p.goto(URL0 + '#/settings'); await p.getByLabel('Theme').selectOption(colorScheme); await p.goto(URL0 + '#/'); await found(p); for (const r of ['', 'map', 'skills', 'lesson/c04.l06']) { await p.goto(URL0 + '#/' + r); await settle(p); await shot(p, `${colorScheme}-${r.replace(/\W/g, '-') || 'home'}`) } } return []
  },
}
const only = process.argv[2], list = Object.entries(tests).filter(([n]) => !only || n.includes(only)); let bad = 0
await Promise.all([0, 1, 2, 3].map(async () => { while (list.length) { const [n, f] = list.shift(), t = Date.now(); try { const e = await f(); must(!e.length, 'console errors: ' + e.join(' | ')); console.log(`ok    ${n} (${((Date.now() - t) / 1000).toFixed(1)}s)`) } catch (e) { bad++; console.log(`FAIL  ${n}\n      ${String(e.message).split('\n').slice(0, 9).join('\n      ')}`) } } }))
await browser.close(); server.close(); console.log(bad ? `${bad} failed` : 'All browser checks passed'); process.exit(bad ? 1 : 0)
