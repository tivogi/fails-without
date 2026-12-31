/**
 * Chooses the bugs of part 3 from the ones whose origin was proved, and closes the list.
 *   node study/cases.ts        writes study/data/cases.json, once
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Fix } from './collect.ts'
import type { Looked, Origin, Setup } from './origins.ts'

/** The same bug as it really arrived, as some exams make it, and already corrected. */
export type Form = 'natural' | 'reversed' | 'clean'

export interface Case {
  id: string
  library: string
  fix: string
  origin: string
  kind: Origin['kind']
  setup: Setup
  /** A pilot case only sets the prompt and the limits. It never counts. */
  pilot: boolean
  /** Also asked in its corrected form, to count false alarms. */
  clean: boolean
  originSource: string[]
  fixSource: string[]
  /** The test file that noticed the bug. The model writes its own next to it. */
  example: string
}

const PILOT = 10
const EXAM = 30
const CLEAN = 10
const MOST_PER_LIBRARY = 5

/** The order depends only on the identifiers, and no library takes more than its part. */
export function choose(origins: Origin[], fixes: Map<string, Fix>): Case[] {
  const perLibrary = new Map<string, number>()
  const used = new Set<string>()
  const kept: Origin[] = []
  for (const o of [...origins].sort((a, b) => (a.fix < b.fix ? -1 : 1))) {
    const n = perLibrary.get(o.library) ?? 0
    // One change that brought two bugs is one thing to review.
    if (n >= MOST_PER_LIBRARY || used.has(o.origin)) continue
    perLibrary.set(o.library, n + 1)
    used.add(o.origin)
    kept.push(o)
  }
  return kept.slice(0, PILOT + EXAM).map((o, i) => {
    const fix = fixes.get(o.fix)!
    // Reports name files from the folder of their package.
    const noticed = o.witnesses[0]?.split(' > ')[0]
    return {
      id: `${o.library.split('/')[1]!.toLowerCase()}-${o.fix.slice(0, 7)}`, library: o.library, fix: o.fix, origin: o.origin, kind: o.kind, setup: o.setup,
      pilot: i < PILOT, clean: i >= PILOT && i < PILOT + CLEAN, originSource: o.source, fixSource: fix.source, example: fix.tests.find((path) => noticed && path.endsWith(noticed)) ?? fix.tests[0]!,
    }
  })
}

/** The files of the change with the bug already corrected. No commit has them, so git makes them without touching the disk. */
export function corrected(repo: string, one: Pick<Case, 'fix' | 'origin' | 'fixSource'>): string {
  const folder = mkdtempSync(join(tmpdir(), 'fails-without-'))
  const git = (args: string[], input = '') => execFileSync('git', args, { cwd: repo, encoding: 'utf8', input, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, GIT_INDEX_FILE: join(folder, 'index') } })
  try {
    git(['read-tree', one.origin])
    git(['apply', '--cached', '--3way', '--whitespace=nowarn', '-'], git(['diff', '--binary', '--no-renames', '--no-ext-diff', '--no-color', `${one.fix}~1`, one.fix, '--', ...one.fixSource]))
    return git(['write-tree']).trim()
  } finally { rmSync(folder, { recursive: true, force: true }) }
}

if (import.meta.main) {
  const out = new URL('./data/cases.json', import.meta.url)
  if (existsSync(out)) throw new Error('The list of cases is closed.')
  const read = (name: string) => readFileSync(new URL(`./data/${name}`, import.meta.url), 'utf8')
  const fixes = new Map((JSON.parse(read('fixes.json')) as Fix[]).map((f) => [f.sha, f]))
  const cases = choose(read('origins.jsonl').trim().split('\n').flatMap((l) => (JSON.parse(l) as Looked).origin ?? []), fixes)
  writeFileSync(out, JSON.stringify(cases, null, 1) + '\n')
  console.log(`${cases.length} cases, ${cases.filter((c) => !c.pilot).length} of them for the exam`)
}
