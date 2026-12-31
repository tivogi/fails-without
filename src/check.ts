/**
 * One question: does the test that came with a fix fail without the fix?
 *
 *   1. Split the change into tests and everything else.
 *   2. Run the tests with the fix. They must pass.
 *   3. Put everything else back as it was before, and run the same tests. They must fail.
 *   4. If they pass anyway, fill those files with nonsense and run once more. Tests that still pass
 *      never read them, which is a different problem from reading them and not noticing.
 *   5. Leave the files as they were found, whatever happened.
 */
import { existsSync, writeFileSync } from 'node:fs'
import { posix } from 'node:path'
import { changes, commit, dirty, git, GitError, restore, type Change } from './git.ts'
import type { Report } from './junit.ts'
import { run, type Run } from './run.ts'

export type Verdict =
  /** The test passes with the fix and fails without it. */
  | 'catches'
  /** The test passes either way: it would not have noticed the bug. */
  | 'passes-anyway'
  /** Without the fix the test cannot even start, so it says nothing about how the code behaves. */
  | 'does-not-load'
  /** The change has no test. */
  | 'no-test'
  /** It fails with the fix too, or it does not give the same answer twice. */
  | 'cannot-tell'

export interface Result {
  verdict: Verdict
  why: string
  /** The test files that ran. */
  tests: string[]
  /** The files that were put back as they were before the fix. */
  undone: string[]
  /** The tests that pass with the fix and fail without it, with the kind of failure. Needs a report. */
  caught: { name: string; type: string }[]
  /** The end of what the commands printed, when that is what explains the verdict. */
  output?: string
}

export interface Options {
  /** Any folder of the repository. The commands run here. */
  cwd: string
  test: string
  build?: string | undefined
  /** The commit without the fix. What is checked out now is the commit with it. */
  before: string
  /** Which files are tests, as globs of git. Without them, the usual names. */
  globs?: string[]
  runs?: number
  timeoutMs?: number
  onStep?: (step: string) => void
}

/** Something about how the tool was called, not about the test. */
export class Unusable extends Error {}

const TEST_FOLDER = /(^|\/)(tests?|__tests__|specs?|e2e|testdata|__snapshots__|__fixtures__)\//
const TEST_NAME = /[._-](test|tests|spec|specs|test-d)\.[^/]+$|(^|\/)test_[^/]+\.py$|(^|\/)(conftest\.py|[^/]+Tests?\.(java|kt|cs|swift))$/
const SUPPORT = /(^|\/)(__snapshots__|__fixtures__|fixtures?|testdata|helpers?|utils?)\/|\.(snap|json|txt|md|html|css|svg|png)$/
const NOT_A_FIX = /\.(md|mdx|rst|adoc|txt)$|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|uv\.lock|poetry\.lock|Cargo\.lock|go\.sum)$|^\.(github|changeset|vscode)\//

export const looksLikeTest = (path: string): boolean => TEST_FOLDER.test(path) || TEST_NAME.test(path)

/** Not valid in any language that this could meet. */
const NONSENSE = '}{ fails-without: this is not code )(\n'
export const NEVER_READ = 'The tests pass without the fix, and never read the files that it changed.'

export interface Split {
  /** Test files that a runner can be asked for by name. */
  tests: string[]
  /** What the fix changed, and will be undone. */
  fix: Change[]
}

export function split(all: Change[], isTest = looksLikeTest): Split {
  const tests = all.filter((c) => isTest(c.path) && c.kind !== 'deleted' && !SUPPORT.test(c.path)).map((c) => c.path)
  return { tests, fix: all.filter((c) => !isTest(c.path) && !NOT_A_FIX.test(c.path)) }
}

/** What the runs say, apart from how they were made. */
export function judge(withFix: Run[], without: Run[]): Pick<Result, 'verdict' | 'why' | 'caught'> {
  const none = { caught: [] }
  if (withFix.some((r) => !r.ok)) {
    const always = withFix.every((r) => !r.ok)
    return { verdict: 'cannot-tell', why: always ? 'The tests fail with the fix in place too.' : 'With the fix in place, the tests pass on some runs and fail on others.', ...none }
  }
  if (without.every((r) => r.ok)) return { verdict: 'passes-anyway', why: 'The tests pass without the fix.', ...none }
  if (without.some((r) => r.ok)) return { verdict: 'cannot-tell', why: 'Without the fix, the tests pass on some runs and fail on others.', ...none }
  if (without.every((r) => r.timedOut)) return { verdict: 'catches', why: 'Without the fix, the tests never end.', ...none }

  const reports = without.map((r) => r.report)
  if (reports.some((r) => !r) || withFix.some((r) => !r.report)) {
    return { verdict: 'catches', why: 'The tests fail without the fix. There was no report, so this could also be a test that does not load.', ...none }
  }
  const passes = (name: string) => withFix.every((r) => r.report!.get(name)?.outcome === 'passed')
  const fails = (report: Report | undefined, name: string) => report!.get(name)?.outcome === 'failed'
  const suspects = [...reports[0]!].filter(([name]) => passes(name))
  const caught = suspects.filter(([name]) => reports.every((r) => fails(r, name))).map(([name, { type }]) => ({ name, type }))
  if (caught.length) return { verdict: 'catches', why: 'The tests fail without the fix, and pass with it.', caught }
  if (suspects.some(([name]) => reports.some((r) => fails(r, name)))) {
    return { verdict: 'cannot-tell', why: 'Something fails without the fix, but not the same test every time.', ...none }
  }
  return { verdict: 'does-not-load', why: 'Without the fix, the test file does not load, so no test ran.', ...none }
}

export async function check(options: Options): Promise<Result> {
  const { cwd, test, build, runs = 2, timeoutMs = 600_000, onStep = () => {} } = options
  const root = git(cwd, 'rev-parse', '--show-toplevel').trim()
  const changed = dirty(root)
  if (changed.length) throw new Unusable(`Commit or stash your changes first: this puts files back as they were, and would lose them.\n  ${changed.slice(0, 5).join('\n  ')}`)
  const after = commit(root, 'HEAD')
  let before: string
  try { before = commit(root, options.before) } catch (error) {
    if (error instanceof GitError) throw new Unusable(`There is no commit called ${options.before} here. In a CI job, download the history first (fetch-depth: 0).`)
    throw error
  }

  const matched = options.globs?.length
    ? new Set(git(root, 'diff', '--name-only', '--no-renames', '-z', before, after, '--', ...options.globs.map((g) => `:(top,glob)${g}`)).split('\0'))
    : undefined
  const { tests, fix } = split(changes(root, before, after), matched && ((path) => matched.has(path)))
  const undone = fix.map((c) => c.path)
  if (!fix.length) throw new Unusable('This change only touches tests or documents: there is no fix to undo.')
  if (!tests.length) return { verdict: 'no-test', why: 'The change has no test.', tests, undone, caught: [] }

  const inTheWay = fix.find((c) => c.kind === 'deleted' && existsSync(`${root}/${c.path}`))
  if (inTheWay) throw new Unusable(`The fix deleted ${inTheWay.path}, and there is a file of yours with that name. Move it first.`)

  const here = git(cwd, 'rev-parse', '--show-prefix').trim()
  const names = tests.map((path) => posix.relative(here, path))
  const attempt = async (step: string, times = runs): Promise<{ built: boolean; done: Run[] }> => {
    if (build) {
      onStep(`${step}: building`)
      const built = await run(build, cwd, names, timeoutMs)
      if (!built.ok) return { built: false, done: [built] }
    }
    const done: Run[] = []
    for (let i = 1; i <= times; i++) {
      onStep(`${step}: run ${i} of ${times}`)
      done.push(await run(test, cwd, names, timeoutMs))
    }
    return { built: true, done }
  }

  const withFix = await attempt('With the fix')
  if (!withFix.built) return { verdict: 'cannot-tell', why: 'The build fails with the fix in place too.', tests, undone, caught: [], output: withFix.done[0]!.tail }
  // Without a test that passes there is nothing to undo.
  const broken = withFix.done.find((r) => !r.ok)
  if (broken) return { ...judge(withFix.done, []), tests, undone, output: broken.tail }

  const putBack = () => restore(root, after, undone)
  const interrupted = () => { putBack(); process.exit(130) }
  process.once('SIGINT', interrupted).once('SIGTERM', interrupted)
  try {
    restore(root, before, undone)
    const without = await attempt('Without the fix')
    if (!without.built) return { verdict: 'does-not-load', why: 'Without the fix, the tests do not build.', tests, undone, caught: [], output: without.done[0]!.tail }
    const said = judge(withFix.done, without.done)
    if (said.verdict === 'does-not-load') return { ...said, tests, undone, output: without.done[0]!.tail }
    if (said.verdict !== 'passes-anyway') return { ...said, tests, undone }

    for (const { path, kind } of fix) if (kind !== 'added') writeFileSync(`${root}/${path}`, NONSENSE)
    const nonsense = await attempt('With nonsense instead', 1)
    const read = !nonsense.built || nonsense.done.some((r) => !r.ok)
    return { ...said, why: read ? said.why : NEVER_READ, tests, undone }
  } finally {
    process.off('SIGINT', interrupted).off('SIGTERM', interrupted)
    putBack()
  }
}
