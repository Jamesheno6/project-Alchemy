import { get } from './state.ts'
import { Model } from '../engine/mastery.ts'
import { SKILLS } from '../content/skills.ts'
import { LESSONS } from '../content/index.ts'
export const model = (s = get()) => new Model(SKILLS, LESSONS, s.evidence, Object.entries(s.lessons).filter(([, l]) => l.done).map(([k]) => k))
