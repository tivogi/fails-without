/**
 * Second step: which change brought each bug, proved by running the test of the fix on three versions.
 *
 *                         it broke something     it arrived broken
 *   before the suspect    passes                 fails in another way: what it tests did not exist
 *   the suspect           fails                  fails
 *   the suspect, fixed    passes                 passes
 *
 * If before the suspect the test fails in the same way, the bug is older and the suspect is innocent.
 *
 * It runs code of other people, so it only runs in GitHub Actions.
 *   node study/origins.ts honojs/hono work out
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { looksLikeTest, split } from '../src/check.ts'
import { changes } from '../src/git.ts'
import type { Report } from '../src/junit.ts'
import type { Fix } from './collect.ts'
import { Checkout, LeftOut, onlyInActions } from './checkout.ts'
import type { Answer } from './people.ts'
import { suspects } from './trace.ts'

export interface Origin {
  library: string
  fix: string
  origin: string
  subject: string
  date: string
  kind: 'broke' | 'arrived-broken'
  /** The tests that tell the three versions apart. */
  witnesses: string[]
  /** How the test of the fix got to the old version: only its new lines, or the whole file. */
  carried: 'lines' | 'file'
  source: string[]
  lines: number
}
type Attempt = { origin: Origin } | { why: string }

const MOST_SUSPECTS = 3
const MOST_FILES = 5
const MOST_LINES = 200
const CODE = /\.[cm]?[jt]sx?$|\.vue$/

/** Applies part of a commit to what is on disk. False when it does not fit. */
function apply(library: Checkout, sha: string, paths: string[]): boolean {
  if (!paths.length) return true
  const patch = library.git('diff', '--binary', '--no-renames', '--no-ext-diff', '--no-color', `${sha}~1`, sha, '--', ...paths)
  try {
    execFileSync('git', ['apply', '--3way', '--whitespace=nowarn', '-'], { cwd: library.path, input: patch, stdio: ['pipe', 'pipe', 'pipe'] })
    return true
  } catch { return false }
}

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

async function prove(library: Checkout, fix: Fix, witnesses: string[], sha: string): Promise<Attempt> {
  const { source, lines } = size(library, sha)
  if (!source.length) return { why: 'it changes no source code' }
  const testFiles = changes(library.path, `${fix.sha}~1`, fix.sha).filter((c) => looksLikeTest(c.path)).map((c) => c.path)
  const at = (version: string, how: Origin['carried']): boolean => {
    library.goTo(version)
    if (how === 'lines') return apply(library, fix.sha, testFiles)
    library.git('checkout', '-q', '-f', fix.sha, '--', ...fix.tests)
    return true
  }

  let last = 'the test does not fit in the old version'
  for (const carried of ['lines', 'file'] as const) {
    if (!at(sha, carried)) continue
    const then = (await library.test(fix.tests)).report
    const bad = outcomes(then, witnesses, 'failed')
    if (!bad.length) { last = 'the test does not fail there'; continue }
    if (!apply(library, fix.sha, fix.source)) { last = 'the fix does not fit there'; continue }
    const mended = outcomes((await library.test(fix.tests)).report, bad, 'passed')
    if (!mended.length) { last = 'the fix does not fix it there'; continue }
    if (!at(`${sha}~1`, carried)) continue
    const before = (await library.test(fix.tests)).report
    const passed = outcomes(before, mended, 'passed')
    const other = mended.filter((n) => before?.get(n)?.message !== then?.get(n)?.message)
    if (!passed.length && !other.length) { last = 'the test already failed before it, in the same way'; continue }
    const [subject = '', date = ''] = library.git('show', '-s', '--format=%s%x02%cI', sha).trim().split('\x02')
    const kind = passed.length ? 'broke' as const : 'arrived-broken' as const
    return { origin: { library: fix.library, fix: fix.sha, origin: sha, subject, date, kind, witnesses: passed.length ? passed : other, carried, source, lines } }
  }
  return { why: last }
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
  for (const fix of fixes) {
    console.log(`${fix.sha.slice(0, 9)} ${fix.subject}`)
    const witnesses = answers.get(fix.sha)!.caught.map((c) => c.name)
    const tried: string[] = []
    for (const { sha } of suspects(library.path, fix.sha, fix.source, (sha) => tooBig(size(library, sha))).slice(0, MOST_SUSPECTS)) {
      let attempt: Attempt
      try { attempt = await prove(library, fix, witnesses, sha) } catch (error) {
        if (!(error instanceof LeftOut)) throw error
        attempt = { why: error.message }
      }
      if ('origin' in attempt) {
        console.log(`  ${attempt.origin.kind}: ${sha.slice(0, 9)} ${attempt.origin.subject}`)
        appendFileSync(`${file}.jsonl`, JSON.stringify(attempt.origin) + '\n')
        tried.length = 0
        break
      }
      tried.push(`${sha.slice(0, 9)}: ${attempt.why}`)
    }
    if (tried.length) {
      console.log(`  no: ${tried.join('; ')}`)
      appendFileSync(`${file}.log`, `${fix.sha} ${tried.join('; ')}\n`)
    }
  }
}
