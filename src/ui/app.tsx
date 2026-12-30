import { useEffect, useState } from 'preact/hooks'
import { Link } from './bits.tsx'
import { saveError, useRoute, useStore } from './state.ts'
import { Home, MapView, Projects, Skills } from './home.tsx'
import { Diagnostic, Placement, Welcome } from './diagnostic.tsx'
import { LessonView } from './lesson.tsx'
import { Challenge, Practice, Review } from './practice.tsx'
import { LabView, Labs } from './lab.tsx'
import { Settings } from './settings.tsx'
import { updateReady, useOffline } from './offline.ts'
const NAV = [['', 'Bench'], ['map', 'Map'], ['practice', 'Practice'], ['lab', 'Prompt Lab'], ['skills', 'Skills'], ['projects', 'Projects']]
export function App() {
  const s = useStore(), r = useRoute(), off = useOffline(), [online, setOnline] = useState(navigator.onLine)
  useEffect(() => { const f = () => setOnline(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }, [])
  useEffect(() => { document.documentElement.dataset.theme = s.prefs.theme }, [s.prefs.theme])
  // iOS lays the keyboard over the page, so lift the sticky run bar by the part it covers.
  useEffect(() => { const v = window.visualViewport; if (!v) return; const f = () => document.documentElement.style.setProperty('--kb', (v.scale === 1 ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0) + 'px'); v.addEventListener('resize', f); v.addEventListener('scroll', f); return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f) } }, [])
  const [a = '', b = ''] = r
  useEffect(() => { document.getElementById('main')?.focus({ preventScroll: true }) }, [a, b])
  const page = !s.onboarded && a !== 'settings' && a !== 'diagnostic' ? <Welcome /> :
    a === 'map' ? <MapView /> : a === 'lesson' ? <LessonView key={b} id={b} /> : a === 'practice' ? <Practice /> : a === 'review' ? <Review /> : a === 'challenge' ? <Challenge key={b} skill={b} /> :
    a === 'lab' ? (b ? <LabView key={b} id={b} /> : <Labs />) : a === 'skills' ? <Skills /> : a === 'projects' ? <Projects /> : a === 'settings' ? <Settings /> : a === 'diagnostic' ? <Diagnostic /> : a === 'placement' ? <Placement /> : <Home />
  return <>
    <a class="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')!.focus() }}>Skip to content</a>
    <header class="top"><Link to="" class="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 21 20H3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" /><path d="M7 14h10" stroke="var(--teal)" stroke-width="1.8" /></svg>Project Alchemy</Link>
      {s.onboarded && <nav aria-label="Main">{NAV.map(([p, t]) => <a key={p} href={'#/' + p} aria-current={a === p ? 'page' : undefined}>{t}</a>)}</nav>}
      <Link to="settings" class="gear">Settings</Link></header>
    {!online && <p class="banner">You are offline. Lessons and progress still work{off.python ? '' : ', but Python has not been downloaded to this device'}.</p>}
    {off.waiting && <p class="banner">A new version is ready. Your drafts are saved. <button onClick={updateReady}>Update now</button></p>}
    {saveError && <p class="banner bad" role="alert">{saveError}</p>}
    <main id="main" tabIndex={-1}>{page}</main>
  </>
}
