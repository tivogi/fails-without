/**
 * Asks Matilda Code about each case: one question at a time, each in a new session, without tools and from an empty
 * folder. Every answer goes to the journal as soon as it arrives, so it can be stopped and started again.
 *   node study/ask.ts pilot        the cases that only settle the limits
 *   node study/ask.ts exam         the ones that count
 *   node study/ask.ts exam 5       only the next 5 questions
 * After `prove` has run the tests, the same command gives the second try to the ones that have it.
 */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { git } from '../src/git.ts'
import { type Case, corrected, counts, type Form } from './cases.ts'
import { Budget } from './lib/budget.ts'
import { Journal } from './lib/journal.ts'
import { ask, NoService } from './lib/matilda.ts'
import type { Proved } from './prove.ts'
import { prompt, SCHEMA, view, type View } from './view.ts'

export interface Answered {
  /** `case|form|attempt` */
  key: string
  case: string
  form: Form
  attempt: 1 | 2
  testPath: string
  model: string
  date: string
  seconds: number
  tokens: number
  /** Missing when it did not answer in the shape that was asked for. */
  answer?: { bug: boolean; where: string; what: string; test: string }
}
export interface Question { one: Case; form: Form; attempt: 1 | 2; first?: Answered; proved?: Proved }

const PER_CASE = 80_000
/** The free plan gives 5 million once and 2 more each week. 80,000 for each of the 70 questions that were planned. */
const LIMIT = 5_600_000

/** Half of the bugs are asked first in one form and half in the other. */
export function questions(cases: Case[], asked: (key: string) => Answered | undefined, proof: (key: string) => Proved | undefined): Question[] {
  const forms = (i: number): Form[] => (i % 2 ? ['reversed', 'natural'] : ['natural', 'reversed'])
  const all = [0, 1].flatMap((turn) => cases.map((one, i) => ({ one, form: forms(i)[turn]! }))).concat(cases.filter((c) => c.clean).map((one) => ({ one, form: 'clean' })))
  return all.flatMap(({ one, form }): Question[] => {
    const key = `${one.id}|${form}`
    const first = asked(`${key}|1`)
    if (!first) return [{ one, form, attempt: 1 }]
    const proved = proof(`${key}|1`)
    return proved && proved.proof !== 'proved' && !asked(`${key}|2`) ? [{ one, form, attempt: 2, first, proved }] : []
  })
}

export function look(repo: string, one: Case, form: Form): View {
  const example = { example: one.example, exampleAt: `${one.fix}~1` }
  if (form === 'reversed') return view({ repo, before: one.fix, after: `${one.fix}~1`, source: one.fixSource, ...example })
  const after = form === 'natural' ? one.origin : corrected(repo, one)
  return view({ repo, before: `${one.origin}~1`, after, source: form === 'natural' ? one.originSource : [...new Set([...one.originSource, ...one.fixSource])], ...example })
}

/** The second try shows what its own test printed in the version that it reviewed, as anybody who runs it would see. It never mentions the corrected one. */
export function again(question: string, { answer }: Answered, { proof, output }: Proved): string {
  const { where, what, test } = answer!
  // oxlint-disable-next-line no-control-regex -- the colours of the terminal start with one
  const printed = output.replace(/\u001b\[[\d;]*m/g, '').trim().slice(0, 1500)
  return [question, `You already answered that there is a bug in ${where}: ${what}`, `This was your test:\n\n${test}`,
    `It was run against the version that has the change. ${proof === 'does-not-fail' ? 'It passed.' : `This is what it printed:\n\n${printed}`}`,
    'Answer again. You may correct the test, choose another bug, keep your answer, or say that there is no bug.'].join('\n\n')
}

if (import.meta.main) {
  const [which = '', most = '1000'] = process.argv.slice(2)
  if (which !== 'pilot' && which !== 'exam') throw new Error('Say pilot or exam')
  const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))
  const all = JSON.parse(readFileSync(at('./data/cases.json'), 'utf8')) as Case[]
  const journal = new Journal<Answered>(at('./data/journal.jsonl'))
  const proofs = new Journal<Proved>(at('./data/proofs.jsonl'))
  const budget = new Budget(LIMIT, PER_CASE)
  for (const a of journal.all()) budget.spend(a.tokens)
  const pending = questions(all.filter((c) => (which === 'pilot' ? c.pilot : counts(c))), (k) => journal.get(k), (k) => proofs.get(k))
  console.log(`${pending.length} questions left, ${budget.spent} tokens spent`)
  for (const { one, form, attempt, first, proved } of pending.slice(0, Number(most))) {
    if (budget.closed) { console.log('The limit of tokens is close. It stops here.'); break }
    const repo = at(`../.cache/${one.library.replace('/', '__')}.git`)
    if (!existsSync(repo)) git(at('..'), 'clone', '-q', '--bare', '--filter=blob:none', `https://github.com/${one.library}.git`, repo)
    const seen = look(repo, one, form)
    const question = prompt(seen)
    const start = Date.now()
    let said
    try {
      said = await ask<NonNullable<Answered['answer']>>(first && proved ? again(question, first, proved) : question, SCHEMA)
    } catch (error) {
      if (!(error instanceof NoService)) throw error
      console.log(`Matilda did not answer: ${error.message}\nNothing was lost. The same command continues from here.`)
      process.exitCode = 1
      break
    }
    budget.spend(said.tokens)
    const key = `${one.id}|${form}|${attempt}`
    journal.add({ key, case: one.id, form, attempt, testPath: seen.testPath, date: new Date().toISOString(), seconds: Math.round((Date.now() - start) / 1000), ...said })
    console.log(`${key}  ${said.answer ? (said.answer.bug ? 'a bug' : 'nothing') : 'no answer'}, ${said.tokens} tokens`)
  }
}
