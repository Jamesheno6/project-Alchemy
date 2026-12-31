import { Home, MapView, Projects, Skills } from './home.tsx'
import { Diagnostic, Placement } from './diagnostic.tsx'
import { LessonView } from './lesson.tsx'
import { Challenge, Practice, Review } from './practice.tsx'
import { LabView, Labs } from './lab.tsx'
import { Settings } from './settings.tsx'

export default function Screens({ a, b }: { a: string; b: string }) {
  return a === 'map' ? <MapView /> : a === 'lesson' ? <LessonView key={b} id={b} /> : a === 'practice' ? <Practice /> : a === 'review' ? <Review /> : a === 'challenge' ? <Challenge key={b} skill={b} /> :
    a === 'lab' ? (b ? <LabView key={b} id={b} /> : <Labs />) : a === 'skills' ? <Skills /> : a === 'projects' ? <Projects /> : a === 'settings' ? <Settings /> : a === 'diagnostic' ? <Diagnostic /> : a === 'placement' ? <Placement /> : <Home />
}
