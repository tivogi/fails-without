/**
 * Second step: which change brought each bug, proved by running the test of the fix on three versions.
 *
 *   before the suspect    passes
 *   the suspect           fails
 *   the suspect, fixed    passes
 *
 * If the test fails before the suspect too, nothing is proved: the bug may be older, or what it tests may be new.
 * Until 31 December the second one counted as 'arrived-broken' when the test failed there with another message. That
 * was not enough, so none of those counts any more. `docs/METHOD.md` tells what happened.
 *
 * It runs code of other people, so it only runs in GitHub Actions.
 *   node study/origins.ts honojs/hono work out
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { explain, looksLikeTest, split } from '../src/check.ts'
import { changes } from '../src/git.ts'
import type { Report } from '../src/junit.ts'
import type { Case } from './cases.ts'
import type { Fix } from './collect.ts'
import { apply, Checkout, LeftOut, onlyInActions } from './checkout.ts'
import type { Answer } from './people.ts'
import { suspects } from './trace.ts'

export interface Origin {
  library: string
  fix: string
  origin: string
  subject: string
  date: string
  /** Only 'broke' is proved. */
  kind: 'broke' | 'arrived-broken'
  /** The tests that tell the three versions apart. */
  witnesses: string[]
  setup: Setup
  source: string[]
  lines: number
}
/** How an old version was made to run the test of today. */
export interface Setup {
  /** With the tools of the fix, and only the source code of that day. Or with everything as it was that day. */
  tools: 'now' | 'then'
  /** The test file of the fix as it is, or the one of that day with only the new lines. */
  tests: 'whole' | 'new lines'
}
const SETUPS: Record<Setup['tools'], Setup[]> = {
  now: [{ tools: 'now', tests: 'whole' }, { tools: 'now', tests: 'new lines' }],
  then: [{ tools: 'then', tests: 'new lines' }, { tools: 'then', tests: 'whole' }],
}
const NO_RUN = 'the tests do not run in that version'
type Attempt = { origin: Origin } | { why: string; clue?: string }
/** Every bug that was looked at leaves a line, also when nothing could be proved. */
export interface Looked {
  library: string
  fix: string
  origin?: Origin
  no?: { suspect: string; why: string }[]
  /** Installing a whole old version is slow, so it is left for a second round, and only if the first one could not say. */
  round: 1 | 2
}

const MOST_SUSPECTS = 3
const MOST_FILES = 5
const MOST_LINES = 200
/** Part 3 takes at most five changes of each library. A few more are proved in case one of those cannot be used, or was in the pilot. */
const ENOUGH = 8
const CODE = /\.[cm]?[jt]sx?$|\.vue$/

const outcomes = (report: Report | undefined, names: string[], wanted: 'passed' | 'failed') => names.filter((n) => report?.get(n)?.outcome === wanted)

interface Size { source: string[]; lines: number }
const sizes = new Map<string, Size>()
/** The source code that a commit changed. */
function size(library: Checkout, sha: string): Size {
  const known = sizes.get(sha)
  if (known) return known
  if (library.git('rev-list', '--parents', '-n1', sha).trim().split(' ').length < 2) return { source: [], lines: 0 }
  const source = split(changes(library.path, `${sha}~1`, sha)).fix.filter((c) => CODE.test(c.path)).map((c) => c.path)
  const rows = source.length && source.length <= MOST_FILES ? library.git('diff', '--numstat', '--no-renames', `${sha}~1`, sha, '--', ...source).trim().split('\n') : []
  const found = { source, lines: rows.reduce((sum, row) => sum + row.split('\t').slice(0, 2).reduce((a, n) => a + (Number(n) || 0), 0), 0) }
  sizes.set(sha, found)
  return found
}
/** Nobody can review one of these as a whole, and most of them only move or format code. */
const tooBig = ({ source, lines }: Size) => source.length > MOST_FILES || lines > MOST_LINES

async function prove(library: Checkout, fix: Fix, witnesses: string[], sha: string, setups: Setup[]): Promise<Attempt> {
  const { source, lines } = size(library, sha)
  if (!source.length) return { why: 'it changes no source code' }
  const testFiles = changes(library.path, `${fix.sha}~1`, fix.sha).filter((c) => looksLikeTest(c.path)).map((c) => c.path)

  let last = NO_RUN
  let clue: string | undefined
  for (const setup of setups) {
    const at = (version: string): boolean => {
      library.goTo(setup.tools === 'now' ? fix.sha : version)
      if (setup.tools === 'now') library.bringSource(version)
      return library.bringTests(fix.sha, testFiles, setup.tests === 'new lines' ? version : undefined)
    }
    try {
      if (!at(sha)) continue
      const attempt = await library.test(fix.tests)
      const then = attempt.report
      const bad = outcomes(then, witnesses, 'failed')
      // They ran and passed: the other way would say the same.
      if (!bad.length && outcomes(then, witnesses, 'passed').length) return { why: 'the test does not fail there' }
      if (!bad.length) { clue ??= explain(attempt).slice(0, 700); continue }
      if (!apply(library, fix.sha, fix.source)) return { why: 'the fix does not fit there' }
      const mended = outcomes((await library.test(fix.tests)).report, bad, 'passed')
      if (!mended.length) { last = 'the fix does not fix it there'; continue }
      if (!at(`${sha}~1`)) { last = 'the test does not fit before it'; continue }
      const before = (await library.test(fix.tests)).report
      const passed = outcomes(before, mended, 'passed')
      if (!passed.length) return { why: 'the test already failed before it' }
      const [subject = '', date = ''] = library.git('show', '-s', '--format=%s%x02%cI', sha).trim().split('\x02')
      return { origin: { library: fix.library, fix: fix.sha, origin: sha, subject, date, kind: 'broke', witnesses: passed, setup, source, lines } }
    } catch (error) {
      if (!(error instanceof LeftOut)) throw error
      clue ??= error.message
    }
  }
  return { why: last, ...(clue && { clue }) }
}

if (import.meta.main) {
  onlyInActions()
  const [name = '', work = '', out = ''] = process.argv.slice(2)
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  const answers = new Map(read('./data/people.jsonl').trim().split('\n').map((l) => JSON.parse(l) as Answer).map((a) => [a.sha, a]))
  const fixes = (JSON.parse(read('./data/fixes.json')) as Fix[]).filter((f) => f.library === name && answers.get(f.sha)?.caught.length)
  mkdirSync(out, { recursive: true })
  const file = `${out}/${name.replace('/', '__')}`
  writeFileSync(`${file}.jsonl`, '')
  const library = new Checkout(name, work)
  const before = new Map(read('./data/origins.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Looked).map((l) => [l.fix, l]))
  const asked = new Set((JSON.parse(read('./data/cases.json')) as Case[]).map((c) => c.fix))
  const proved = new Set(fixes.flatMap((f) => before.get(f.sha)?.origin ?? []).filter((o) => o.kind === 'broke').map((o) => o.origin))
  for (const fix of fixes) {
    if (proved.size >= ENOUGH) break
    const old = before.get(fix.sha)
    // It had an origin that does not count any more, and nobody asked about it: it is looked at again.
    const first = old?.origin?.kind === 'arrived-broken' && !asked.has(fix.sha) ? undefined : old
    // In the second round, only the suspects that the first one could not judge.
    const pending = first && new Set(first.no?.filter((n) => n.why === NO_RUN).map((n) => n.suspect))
    if (first && (first.origin || first.round === 2 || !pending?.size)) continue
    console.log(`${fix.sha.slice(0, 9)} ${fix.subject}`)
    const witnesses = answers.get(fix.sha)!.caught.map((c) => c.name)
    const line: Looked = { library: name, fix: fix.sha, no: first?.no?.filter((n) => !pending!.has(n.suspect)) ?? [], round: first ? 2 : 1 }
    const who = pending ? [...pending] : suspects(library.path, fix.sha, fix.source, (sha) => tooBig(size(library, sha))).slice(0, MOST_SUSPECTS).map((s) => s.sha)
    for (const sha of who) {
      const attempt = await prove(library, fix, witnesses, sha, SETUPS[first ? 'then' : 'now'])
      if ('origin' in attempt) {
        console.log(`  ${attempt.origin.kind}: ${sha.slice(0, 9)} ${attempt.origin.subject}`)
        line.origin = attempt.origin
        proved.add(sha)
        break
      }
      console.log(`  ${sha.slice(0, 9)}: ${attempt.why}`)
      line.no!.push({ suspect: sha, why: attempt.why })
      if (attempt.clue) appendFileSync(`${file}.clues`, `=== ${fix.sha} ${sha}\n${attempt.clue}\n`)
    }
    if (!line.no!.length) delete line.no
    appendFileSync(`${file}.jsonl`, JSON.stringify(line) + '\n')
  }
}
