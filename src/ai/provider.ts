import { TASKS } from '../content/index.ts'
import { LABS } from '../content/labs.ts'
/**
 * The seam for future local and cloud models. A provider may explain, ask or propose. It never grades:
 * the deterministic checks own correctness and progression, so nothing here returns a pass or fail.
 */
export interface HintRequest { taskId: string; code: string; level: number }
export interface ReviewRequest { taskId: string; code: string; verdict: string }
export interface CandidateRequest { labId: string; brief: string; files: { name: string; text: string }[] }
export type Origin = 'pre-written' | 'live model'
export interface Reply { text: string; origin: Origin }
/** Generated code is always untrusted. It has to pass the same checks as the learner's code. */
export interface Proposal { id: string; code: string; summary: string; claim?: string; origin: Origin; trusted: false }
export interface AiProvider {
  readonly id: string; readonly name: string
  /** True when a request leaves this page. The UI must then show describeRequest() and get consent first. */
  readonly live: boolean
  hint(r: HintRequest, signal?: AbortSignal): Promise<Reply>
  review(r: ReviewRequest, signal?: AbortSignal): Promise<Reply>
  candidates(r: CandidateRequest, signal?: AbortSignal): Promise<Proposal[]>
}
export class FixtureProvider implements AiProvider {
  readonly id = 'fixture'; readonly name = 'Pre-written (offline)'; readonly live = false
  async hint(r: HintRequest): Promise<Reply> { const h = TASKS.get(r.taskId)?.hints ?? []; return { text: h[Math.min(r.level, h.length - 1)] ?? 'Say the contract in your own words. Which sentence does your code not meet?', origin: 'pre-written' } }
  async review(r: ReviewRequest): Promise<Reply> { return { text: `Look at the smallest failing case first. ${(await this.hint({ taskId: r.taskId, code: r.code, level: 0 })).text}`, origin: 'pre-written' } }
  async candidates(r: CandidateRequest): Promise<Proposal[]> { return (LABS.find(l => l.id === r.labId)?.candidates ?? []).map(({ id, code, summary, claim }) => ({ id, code, summary, claim, origin: 'pre-written', trusted: false })) }
}
/** The exact text that would be sent. Shown before any live request. */
export const describeRequest = (op: 'hint' | 'review' | 'candidates', r: HintRequest | ReviewRequest | CandidateRequest) => JSON.stringify({ operation: op, ...r }, null, 2)
export const disabledProviders = [
  { id: 'local', name: 'Local model service', enabled: false, note: 'Would call an address you type in, such as an Ollama server on this machine.' },
  { id: 'gateway', name: 'Cloud gateway', enabled: false, note: 'Would call a server you run. The server holds the key, so no key ever reaches this page.' },
] as const
export const provider: AiProvider = new FixtureProvider()
