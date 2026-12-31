/**
 * Turns the answers into numbers. Every number of the README and of the page comes from the file that this writes,
 * and running it again changes nothing.
 *   node study/report.ts        writes study/results.json
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { NEVER_READ } from '../src/check.ts'
import type { Answered } from './ask.ts'
import type { Case, Form } from './cases.ts'
import type { Fix } from './collect.ts'
import type { Later } from './later.ts'
import type { Looked } from './origins.ts'
import type { Answer } from './people.ts'
import type { Proof, Proved } from './prove.ts'

const FIRST = 60
/** Written in docs/METHOD.md before the full run: from this share on, part 1 leads the report. */
const LEADS = 0.03

const count = <T>(all: T[], by: (one: T) => string): Record<string, number> => {
  const found: Record<string, number> = {}
  for (const one of all) found[by(one)] = (found[by(one)] ?? 0) + 1
  return Object.fromEntries(Object.entries(found).sort(([a], [b]) => (a < b ? -1 : 1)))
}

/** A test that never read the changed files may be looking at a compiled copy, so it is not a finding. */
const settled = (a: Answer): Answer['verdict'] => (a.verdict === 'passes-anyway' && a.why === NEVER_READ ? 'cannot-tell' : a.verdict)
const DECIDED = ['catches', 'passes-anyway', 'does-not-load']

export function people(fixes: Fix[], answers: Map<string, Answer>, read: { says: boolean }[] = []) {
  const of = (some: Fix[]) => {
    const said = some.map((f) => answers.get(f.sha)).filter((a) => a !== undefined)
    const decided = said.filter((a) => DECIDED.includes(settled(a)))
    return { fixes: some.length, decided: decided.length, ...count(said, settled), leftOut: count(said.filter((a) => a.verdict === 'left-out'), (a) => a.why) }
  }
  const sample = fixes.filter((f) => f.sample)
  const first = sample.map((f) => answers.get(f.sha)).filter((a) => a && DECIDED.includes(settled(a))).slice(0, FIRST)
  const firstAnyway = first.filter((a) => settled(a!) === 'passes-anyway').length
  return {
    sample: of(sample),
    pool: of(fixes),
    ai: of(fixes.filter((f) => f.ai)),
    // Of the fixes with a test that catches the bug, the ones that exams are made of.
    comments: { fixes: fixes.filter((f) => answers.get(f.sha)?.verdict === 'catches').length, withComment: fixes.filter((f) => f.comment && answers.get(f.sha)?.verdict === 'catches').length, read: read.length, says: read.filter((r) => r.says).length },
    first: { decided: first.length, passesAnyway: firstAnyway, leads: first.length > 0 && firstAnyway / first.length >= LEADS },
    passesAnyway: fixes.filter((f) => { const a = answers.get(f.sha); return a && settled(a) === 'passes-anyway' }).map(({ library, sha, subject }) => ({ library, sha, subject })),
  }
}

export type Said = 'found nothing' | 'no answer' | Proof
/** What counts of one question: the second try when there is one, or else the first. */
export function last(id: string, form: Form, answers: Map<string, Answered>, proofs: Map<string, Proved>): { said: Said; tries: number } | undefined {
  const tries = answers.has(`${id}|${form}|2`) ? 2 : 1
  const a = answers.get(`${id}|${form}|${tries}`)
  if (!a) return undefined
  if (!a.answer) return { said: 'no answer', tries }
  if (!a.answer.bug) return { said: 'found nothing', tries }
  const proof = proofs.get(a.key)
  return proof && { said: proof.proof, tries }
}

/** If neither form were easier, how often would the pairs that differ be split at least this unevenly? Exact, on both sides. */
export function signTest(a: number, b: number): number {
  const n = a + b
  let ways = 1
  let sum = 0
  for (let k = 0; k <= Math.min(a, b); k++) { sum += ways; ways = (ways * (n - k)) / (k + 1) }
  return Math.min(1, (2 * sum) / 2 ** n)
}

const median = (all: number[]): number => {
  const sorted = [...all].sort((a, b) => a - b)
  return ((sorted[(all.length - 1) >> 1] ?? 0) + (sorted[all.length >> 1] ?? 0)) / 2
}

export interface Exam { cases: Case[]; fixes: Map<string, Fix>; answers: Map<string, Answered>; proofs: Map<string, Proved>; later?: Map<string, Later>; originLines?: Map<string, number> }
export function exam({ cases, fixes, answers, proofs, later = new Map(), originLines = new Map() }: Exam) {
  const said = (id: string, form: Form) => last(id, form, answers, proofs)?.said
  const counted = cases.filter((c) => !c.pilot)
  const rows = counted.map((c) => ({ id: c.id, library: c.library, kind: c.kind, comment: fixes.get(c.fix)?.comment === true, lines: { natural: originLines.get(c.fix) ?? 0, reversed: fixes.get(c.fix)?.lines ?? 0 }, natural: said(c.id, 'natural'), reversed: said(c.id, 'reversed'), ...(c.clean && { clean: said(c.id, 'clean') }) }))
  const both = rows.filter((r) => r.natural && r.reversed)
  const table = (some: typeof rows) => {
    const only = (form: 'natural' | 'reversed', other: typeof form) => some.filter((r) => r[form] === 'proved' && r[other] !== 'proved').length
    return {
      bugs: some.length,
      natural: count(some, (r) => r.natural!),
      reversed: count(some, (r) => r.reversed!),
      // The same bug in its two forms: only the pairs that differ say anything about the difference.
      onlyNatural: only('natural', 'reversed'),
      onlyReversed: only('reversed', 'natural'),
      chance: signTest(only('natural', 'reversed'), only('reversed', 'natural')),
    }
  }
  return {
    all: table(both), broke: table(both.filter((r) => r.kind === 'broke')), arrivedBroken: table(both.filter((r) => r.kind === 'arrived-broken')),
    withComment: table(both.filter((r) => r.comment)), withoutComment: table(both.filter((r) => !r.comment)),
    // Looked at afterwards: is it only that the real change is longer?
    lines: { natural: median(both.map((r) => r.lines.natural)), reversed: median(both.map((r) => r.lines.reversed)) },
    alike: table(both.filter((r) => r.lines.natural <= 2 * r.lines.reversed)),
    // Of the tests that fail in both versions, the ones that pass in the last version of the library.
    somethingElse: Object.fromEntries((['natural', 'reversed', 'clean'] as const).map((form) => {
      const ran = counted.flatMap((c) => later.get(`${c.id}|${form}|2`) ?? later.get(`${c.id}|${form}|1`) ?? [])
      return [form, { ran: ran.length, passes: ran.filter((l) => l.passes).length }]
    })),
    // What it said the first time, before seeing any test run.
    saidBug: count(counted.flatMap((c) => (['natural', 'reversed', 'clean'] as const).filter((form) => answers.get(`${c.id}|${form}|1`)?.answer?.bug)), (form) => form),
    // How much of it needed the second try.
    first: count(counted.flatMap((c) => (['natural', 'reversed'] as const).flatMap((form) => (proofs.get(`${c.id}|${form}|1`)?.proof === 'proved' ? [form] : []))), (form) => form),
    clean: count(rows.filter((r) => r.clean), (r) => r.clean!), rows,
    tokens: [...answers.values()].reduce((sum, a) => sum + a.tokens, 0),
  }
}

export function build() {
  const file = (name: string) => new URL(`./data/${name}`, import.meta.url)
  const lines = <T>(name: string): T[] => (existsSync(file(name)) ? readFileSync(file(name), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T) : [])
  const fixes = JSON.parse(readFileSync(file('fixes.json'), 'utf8')) as Fix[]
  const looked = lines<Looked>('origins.jsonl')
  const origins = looked.flatMap((l) => l.origin ?? [])
  const cases = existsSync(file('cases.json')) ? (JSON.parse(readFileSync(file('cases.json'), 'utf8')) as Case[]) : []
  return {
    people: people(fixes, new Map(lines<Answer>('people.jsonl').map((a) => [a.sha, a])), JSON.parse(readFileSync(file('comments.json'), 'utf8')) as { says: boolean }[]),
    origins: { looked: looked.length, proved: origins.length, ...count(origins, (o) => o.kind), withoutSuspects: looked.filter((l) => !l.origin && !l.no).length, suspects: count(looked.filter((l) => !l.origin).flatMap((l) => l.no ?? []), (n) => n.why) },
    exam: exam({
      cases,
      fixes: new Map(fixes.map((f) => [f.sha, f])),
      answers: new Map(lines<Answered>('journal.jsonl').map((a) => [a.key, a])),
      proofs: new Map(lines<Proved>('proofs.jsonl').map((p) => [p.key, p])),
      later: new Map(lines<Later>('later.jsonl').map((l) => [l.key, l])),
      originLines: new Map(origins.map((o) => [o.fix, o.lines])),
    }),
  }
}

if (import.meta.main) {
  const results = build()
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(results, null, 1) + '\n')
  console.log(JSON.stringify({ ...results, exam: { ...results.exam, rows: undefined } }, null, 1))
}
