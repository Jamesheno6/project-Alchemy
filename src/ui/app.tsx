import { useEffect, useState } from 'preact/hooks'
import { Link } from './bits.tsx'
import { draftWarning, saveError, useRoute, useStore } from './state.ts'
import { Welcome } from './welcome.tsx'
import { lazy, Suspense } from 'preact/compat'
import { updateReady, useOffline } from './offline.ts'
import { profile } from '../engine/profile.ts'
const Account = lazy(() => import('./account.tsx'))
const Policies = lazy(() => import('./policies.tsx'))
const Screens = lazy(() => import('./screens.tsx'))
const NAV = [['', 'Bench'], ['map', 'Map'], ['practice', 'Practice'], ['lab', 'Prompt Lab'], ['skills', 'Skills'], ['projects', 'Projects']]
export function App() {
  const s = useStore(), r = useRoute(), off = useOffline(), [online, setOnline] = useState(navigator.onLine)
  useEffect(() => { const f = () => setOnline(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }, [])
  useEffect(() => { document.documentElement.dataset.theme = s.prefs.theme }, [s.prefs.theme])
  // iOS lays the keyboard over the page, so lift the sticky run bar by the part it covers.
  useEffect(() => { const v = window.visualViewport; if (!v) return; const f = () => document.documentElement.style.setProperty('--kb', (v.scale === 1 ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0) + 'px'); v.addEventListener('resize', f); v.addEventListener('scroll', f); return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f) } }, [])
  const [status, setStatus] = useState(profile?.dirty ? 'Pending' : 'Saved')
  useEffect(() => {
    if (profile) void import('../engine/cloud.ts').then(m => m.watch(profile!, setStatus)).catch(() => setStatus('Sync unavailable. Export before closing.'))
  }, [])
  const [a = '', b = ''] = r
  useEffect(() => { document.getElementById('main')?.focus({ preventScroll: true }) }, [a, b])
  const page = a === 'account' ? <Account /> : a === 'privacy' || a === 'terms' ? <Policies privacy={a === 'privacy'} /> : !s.onboarded && a !== 'settings' && a !== 'diagnostic' ? <Welcome /> :
    <Screens a={a} b={b} />
  return <>
    <a class="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')!.focus() }}>Skip to content</a>
    <header class="top"><Link to="" class="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 21 20H3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" /><path d="M7 14h10" stroke="var(--teal)" stroke-width="1.8" /></svg>Project Alchemy</Link>
      {s.onboarded && <nav aria-label="Main">{NAV.map(([p, t]) => <a key={p} href={'#/' + p} aria-current={a === p ? 'page' : undefined}>{t}</a>)}</nav>}
      <Link to="settings" class="gear">Settings</Link>
      <Link to="account" class="signin">{profile ? 'Account' : 'Sign in'}</Link></header>
    {profile && !['Pending', 'Saving…', 'Saved'].includes(status) && <p class="banner bad" role="alert">{status} <Link to="account">Account</Link></p>}
    {!online && <p class="banner">You are offline. Lessons and progress still work{off.python ? '' : ', but Python has not been downloaded to this device'}.</p>}
    {off.waiting && !profile?.dirty && !saveError && !draftWarning && <p class="banner">A new version is ready. Your drafts are saved. <button onClick={updateReady}>Update now</button></p>}
    {draftWarning && <p class="banner bad" role="alert">{draftWarning}</p>}
    {saveError && <p class="banner bad" role="alert">{saveError}</p>}
    <main id="main" tabIndex={-1}><Suspense fallback={<p role="status">Opening…</p>}>{page}</Suspense></main>
    <footer>{profile && <span role="status">{status}</span>}<Link to="terms">Terms and Conditions</Link><Link to="privacy">Privacy Policy</Link></footer>
  </>
}
