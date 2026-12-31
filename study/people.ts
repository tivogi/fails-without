/**
 * First question of the study: when a person fixes a bug and adds a test, does the test fail without the fix?
 * It installs and runs code of other people, so it only runs in GitHub Actions (`.github/workflows/study.yml`),
 * in a machine that holds no secret and is thrown away.
 *   node study/people.ts honojs/hono work out      `work` is where the library goes, `out` where the answers go
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { transformSync } from 'esbuild'
import { check, Unusable, type Result } from '../src/check.ts'
import type { Fix } from './collect.ts'
import { Checkout, LeftOut, onlyInActions, TIMEOUT, VITEST } from './checkout.ts'

export interface Answer extends Pick<Fix, 'library' | 'sha'> {
  verdict: Result['verdict'] | 'left-out'
  why: string
  caught: Result['caught']
  seconds: number
}

/** Types and comments are gone when the code runs, so no test that runs can notice a change in them. */
export function sameWhenRun(path: string, before: string, after: string): boolean {
  const loader = /\.([cm]?[jt]s)(x?)$/.exec(path)
  if (!loader) return false
  const strip = (code: string) => transformSync(code, { loader: `${loader[1]!.endsWith('ts') ? 'ts' : 'js'}${loader[2]!}` as 'ts', minifyWhitespace: true, legalComments: 'none' }).code
  try { return strip(before) === strip(after) } catch { return false }
}

async function answer(fix: Fix, library: Checkout): Promise<{ said: Omit<Answer, 'library' | 'sha' | 'seconds'>; output?: string }> {
  try {
    if (fix.source.every((path) => sameWhenRun(path, library.show(`${fix.sha}~1`, path), library.show(fix.sha, path)))) throw new LeftOut('It only changes types or comments.')
    library.goTo(fix.sha)
    const { verdict, why, caught, output } = await check({ cwd: resolve(library.path, library.home(fix.tests)), before: 'HEAD~1', test: VITEST, timeoutMs: TIMEOUT, onStep: (s) => console.log(`  ${s}`) })
    return { said: { verdict, why, caught }, ...(output && { output }) }
  } catch (error) {
    if (error instanceof LeftOut || error instanceof Unusable) return { said: { verdict: 'left-out', why: error.message, caught: [] }, output: error instanceof LeftOut ? error.output : '' }
    throw error
  }
}

if (import.meta.main) {
  onlyInActions()
  const [name = '', work = '', out = ''] = process.argv.slice(2)
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  // What was already answered is not run again, so a library that ran out of time continues where it was.
  const answered = new Set(read('./data/people.jsonl').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as Answer).sha))
  const all = (JSON.parse(read('./data/fixes.json')) as Fix[]).filter((f) => f.library === name && !answered.has(f.sha))
  mkdirSync(out, { recursive: true })
  const file = `${out}/${name.replace('/', '__')}`
  writeFileSync(`${file}.jsonl`, '')
  const library = new Checkout(name, work)
  for (const fix of all) {
    console.log(`${fix.sha.slice(0, 9)} ${fix.subject}`)
    const start = Date.now()
    const { said, output } = await answer(fix, library)
    const line: Answer = { library: name, sha: fix.sha, ...said, seconds: Math.round((Date.now() - start) / 1000) }
    console.log(`  ${line.verdict}: ${line.why} (${line.seconds} s)`)
    appendFileSync(`${file}.jsonl`, JSON.stringify(line) + '\n')
    if (output) appendFileSync(`${file}.log`, `=== ${fix.sha} ${line.verdict}: ${line.why}\n${output}\n`)
  }
}
