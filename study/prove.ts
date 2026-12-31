/**
 * Runs the tests that the model wrote: each one against the version that it reviewed and against the corrected one.
 * It runs code of other people and of a model, so it only runs in GitHub Actions.
 *   node study/prove.ts honojs/hono work out
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Run } from '../src/run.ts'
import type { Answered } from './ask.ts'
import type { Case, Form } from './cases.ts'
import { apply, Checkout, LeftOut, onlyInActions } from './checkout.ts'
import { Journal } from './lib/journal.ts'

export type Proof =
  /** It fails with the bug and passes without it. */
  | 'proved'
  /** It passes with the bug in place. */
  | 'does-not-fail'
  /** It never starts. */
  | 'does-not-load'
  /** It fails in the corrected version too: either it is wrong, or it found something else. */
  | 'fails-in-both'
  | 'changes-its-mind'

export interface Proved { key: string; proof: Proof; failed: string[]; output: string }

const RUNS = 2

// vitest reports a file that does not load as one failed test with the name of the file, sometimes from the folder of its package.
const wholeFile = (name: string) => /^(?:\S+\/)?(\S+) > \1$/.test(name)
const names = (run: Run, outcome: string) => [...(run.report ?? [])].filter(([name, c]) => c.outcome === outcome && !wholeFile(name)).map(([name]) => name)
const started = (run: Run) => names(run, 'passed').length + names(run, 'failed').length > 0
/** Some projects run each file twice, in two ways, and one of them may not start in an old version. The tests that ran decide. */
export const passes = (run: Run): boolean => started(run) && !names(run, 'failed').length && (run.ok || [...run.report!].some(([name, c]) => wholeFile(name) && c.outcome === 'failed'))

/** The same rule as `judge`, for a test that is asked to fail first. */
export function prove(reviewed: Run[], corrected: Run[]): Pick<Proved, 'proof' | 'failed'> {
  if (!reviewed.every(started)) return { proof: 'does-not-load', failed: [] }
  if (reviewed.every(passes)) return { proof: 'does-not-fail', failed: [] }
  if (reviewed.some(passes)) return { proof: 'changes-its-mind', failed: [] }
  const failed = names(reviewed[0]!, 'failed').filter((name) => reviewed.every((r) => r.report!.get(name)?.outcome === 'failed'))
  if (corrected.every(passes)) return { proof: 'proved', failed }
  if (corrected.some(passes)) return { proof: 'changes-its-mind', failed }
  // Several tests in one file: one that tells the versions apart is enough only if no other complains about the corrected one.
  return { proof: 'fails-in-both', failed }
}

/** What failed, and the end of what the command printed. */
export const printed = (run: Run): string => `${[...(run.report ?? [])].filter(([, c]) => c.outcome !== 'passed').map(([n, c]) => `${n}: ${c.message}`).join('\n')}\n${run.tail}`.slice(0, 3000)

/** Leaves on disk the version that was reviewed, or the corrected one. */
export function place(library: Checkout, one: Case, form: Form, version: 'reviewed' | 'corrected'): void {
  if (form === 'reversed') return library.goTo(version === 'reviewed' ? `${one.fix}~1` : one.fix)
  // As when its origin was proved.
  library.goTo(one.setup.tools === 'now' ? one.fix : one.origin)
  if (one.setup.tools === 'now') library.bringSource(one.origin)
  // In the clean form the model already reviewed the corrected version, and there is no other.
  if ((version === 'corrected' || form === 'clean') && !apply(library, one.fix, one.fixSource)) throw new Error(`The fix of ${one.id} does not fit`)
}

if (import.meta.main) {
  onlyInActions()
  const [name = '', work = '', out = ''] = process.argv.slice(2)
  const cases = new Map((JSON.parse(readFileSync(new URL('./data/cases.json', import.meta.url), 'utf8')) as Case[]).filter((c) => c.library === name).map((c) => [c.id, c]))
  const done = new Journal<Proved>(new URL('./data/proofs.jsonl', import.meta.url).pathname)
  const pending = new Journal<Answered>(new URL('./data/journal.jsonl', import.meta.url).pathname).all().filter((a) => cases.has(a.case) && a.answer?.bug && !done.get(a.key))
  mkdirSync(out, { recursive: true })
  const file = `${out}/${name.replace('/', '__')}.jsonl`
  writeFileSync(file, '')
  if (pending.length) {
    const library = new Checkout(name, work)
    for (const { key, case: id, form, testPath, answer } of pending) {
      const runs = async (version: 'reviewed' | 'corrected'): Promise<Run[]> => {
        place(library, cases.get(id)!, form, version)
        mkdirSync(dirname(`${library.path}/${testPath}`), { recursive: true })
        writeFileSync(`${library.path}/${testPath}`, answer!.test)
        const all: Run[] = []
        for (let i = 0; i < RUNS; i++) all.push(await library.test([testPath]))
        return all
      }
      try {
        const reviewed = await runs('reviewed')
        const said = prove(reviewed, form === 'clean' ? reviewed : await runs('corrected'))
        const line: Proved = { key, ...said, output: printed(reviewed[0]!) }
        console.log(`${key} ${line.proof}`)
        appendFileSync(file, JSON.stringify(line) + '\n')
      } catch (error) {
        if (!(error instanceof LeftOut)) throw error
        console.log(`${key} ${error.message}`)
      }
    }
  }
}
