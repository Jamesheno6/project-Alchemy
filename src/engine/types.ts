import type { Rng } from './rng.ts'

/** Bump when the shape of lessons or tasks changes. Saved attempts record it. */
export const SCHEMA_VERSION = 1
/** Bump when lesson content or generators change, because old seeds then replay differently. */
export const CONTENT_VERSION = 1

export type Lang = 'python' | 'rust' | 'arm' | 'concept' | 'prompt'
export type Domain = 'ml' | 'gfx' | 'core'
export type Mode = 'read' | 'trace' | 'debug' | 'write' | 'test'
/** Modes that prove construction or repair, not only recognition. */
export const BUILD_MODES: readonly Mode[] = ['debug', 'write', 'test']

export interface Code { lang: 'python' | 'rust' | 'arm' | 'text'; src: string }

interface TaskBase {
  id: string
  mode: Mode
  skills: string[]
  prompt: string
  /** Hint ladder: a diagnostic question, a picture of the state, then a partial step. The worked solution follows. */
  hints: string[]
  /** Marks a task that uses the idea in an unfamiliar setting. Needed to confirm mastery. */
  transfer?: boolean
}

export interface PredictInst {
  prompt?: string; code?: Code; answer: string
  accept?: string[]
  tol?: number
  /** Wrong answer -> feedback. A leading "#tag|" records a named misconception. */
  wrong?: Record<string, string>
  explain: string
}
export interface PredictTask extends TaskBase { kind: 'predict'; gen: (r: Rng) => PredictInst }

export interface Option { t: string; ok?: boolean; why: string }
export interface ChoiceInst { prompt?: string; code?: Code; options: Option[]; explain: string }
export interface ChoiceTask extends TaskBase { kind: 'choice'; multi?: boolean; gen: (r: Rng) => ChoiceInst }

export interface OrderTask extends TaskBase {
  kind: 'order'; lang: Code['lang']
  /** Every accepted order. The first is the worked solution. */
  orders: string[][]
  distractors?: string[]
}

export interface BytesInst { prompt?: string; size: number; group: number; labels: string[]; answer: number[]; wrong?: Record<string, string>; explain: string }
export interface BytesTask extends TaskBase { kind: 'bytes'; gen: (r: Rng) => BytesInst }

export type BufType = 'u8' | 'i8' | 'i16' | 'u16' | 'i32' | 'u32' | 'i64' | 'f32'
export interface Buf { type: BufType; data: number[] }
export type RegInit = number | { buf: string; off?: number }
export interface ArmSetup { regs: Record<string, RegInit>; bufs?: Record<string, Buf> }
export interface ArmCase extends ArmSetup { expect: { regs?: Record<string, number>; bufs?: Record<string, number[]> } }

/** A line ending in "//? w3" pauses after it runs and asks for w3. */
export interface TraceTask extends TaskBase { kind: 'trace'; src: string; maxAsks: number; gen: (r: Rng) => ArmSetup; explain: string }

export interface ArmTask extends TaskBase {
  kind: 'arm'; starter: string; solution: string; faulty: string[]
  cases: (r: Rng) => ArmCase[]
  /** Also check that x19-x28 and sp are preserved. */
  abi?: boolean
}

export interface PyCase { args: unknown[]; expect?: unknown; raises?: string }
export interface PythonTask extends TaskBase {
  kind: 'python'; fn: string; starter: string; solution: string; faulty: string[]
  cases: (r: Rng) => PyCase[]
  tol?: number
  /** Arguments must not be mutated. */
  pure?: boolean
  /** A required technique, scored apart from correctness. */
  forbid?: { calls: string[]; why: string }
}

export interface Param { name: string; type: 'int' | 'int[]' | 'float[]' }
/** The learner supplies an input that exposes a faulty implementation. */
export interface BreakerTask extends TaskBase {
  kind: 'breaker'; code: Code; params: Param[]
  runner: { type: 'python'; fn: string; reference: string } | { type: 'wasm'; fn: string; reference: string }
  /** Reject inputs outside the contract. Returns a message or null. */
  contract: (args: any[]) => string | null
  example: any[]
  explain: string
}

/** Rust with a small set of edits. Every combination was compiled and run by rustc when the content was recorded. */
export interface RustTask extends TaskBase {
  kind: 'rust'
  /** Source with [[slot]] markers. */
  template: string
  slots: Record<string, { options: string[]; start: number }>
  /** Body of main(); it calls check("label", expected, actual). */
  harness: string
  explain: string
  /** Optional option-level notes, keyed "slot:index". */
  notes?: Record<string, string>
}

export type Task = PredictTask | ChoiceTask | OrderTask | BytesTask | TraceTask | ArmTask | PythonTask | BreakerTask | RustTask

export interface Bridge { known: string; changes: string; predict: string; answer: string }
export interface Lesson {
  id: string; chapter: number; title: string; lang: Lang; domain: Domain; minutes: number
  /** The hardest thing the lesson asks for. Decides what evidence can skip it. */
  mode: Mode
  objective: string; skills: string[]; needs: string[]
  bridge?: Bridge
  teach: string; more?: string
  tasks: Task[]
  /** What the learner can run, inspect or explain at the end. */
  evidence: string
  workbook?: string
}
export interface Planned { id: string; chapter: number; title: string; lang: Lang }
export interface Chapter { n: number; title: string; outcome: string; needs: number[] }
export interface Skill { id: string; concept: string; lang: Lang; name: string; needs: string[] }
