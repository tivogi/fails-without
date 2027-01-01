/**
 * One question: does the test that came with a fix fail without the fix?
 *
 *   1. Split the change into tests and everything else.
 *   2. Run the tests with the fix. They must pass.
 *   3. Put everything else back as it was before, and run the same tests. They must fail.
 *   4. If they pass anyway, fill those files with nonsense and run once more. Tests that still pass
 *      never read them, so nothing can be said about them.
 *   5. Leave the files as they were found, whatever happened.
 */
import { existsSync, lstatSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import { changes, commit, dirty, git, GitError, hidden, look, restore, untracked, type Change } from './git.ts'
import { run, stopAll, type Run } from './run.ts'

export type Verdict =
  /** The test passes with the fix and fails without it. */
  | 'catches'
  /** The test passes either way: it would not have noticed the bug. */
  | 'passes-anyway'
  /** Without the fix the test cannot even start, so it says nothing about how the code behaves. */
  | 'does-not-load'
  /** The change has no test. */
  | 'no-test'
  /** It fails with the fix too, it does not give the same answer twice, or it never reads what the fix changed. */
  | 'cannot-tell'

export interface Result {
  verdict: Verdict
  why: string
  /** The test files that ran. */
  tests: string[]
  /** The files that were put back as they were before the fix. */
  undone: string[]
  /** The tests that pass with the fix and fail without it, and what they say when they fail. Needs a report. */
  caught: { name: string; type: string; message: string }[]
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
/** What tests use, and is not a test: data, and code in a folder for sharing it. */
const DATA = /(^|\/)__snapshots__\/|\.(snap|json|txt|md|html|css|svg|png)$/
export const SHARED = /(^|\/)(__fixtures__|fixtures?|testdata|helpers?|utils?)\//
const NOT_A_FIX = /\.(md|mdx|rst|adoc|txt)$|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|uv\.lock|poetry\.lock|Cargo\.lock|go\.sum)$|^\.(github|changeset|vscode)\//

export const looksLikeTest = (path: string): boolean => TEST_FOLDER.test(path) || TEST_NAME.test(path)

/** Not valid in any language that this could meet. */
const NONSENSE = '}{ fails-without: this is not code )(\n'
export const NEVER_READ = 'The tests pass without the fix, and never read the files that it changed. They may be testing a compiled copy: say how to make it with --build.'

export interface Split {
  /** Test files that a runner can be asked for by name. */
  tests: string[]
  /** What the fix changed, and will be undone. */
  fix: Change[]
}

/** `chosen` is what the person says that is a test. Without it, the usual names decide, and `utils/add.test.js` is one. */
export function split(all: Change[], chosen?: (path: string) => boolean): Split {
  const isTest = chosen ?? looksLikeTest
  const runs = (path: string) => isTest(path) && !DATA.test(path) && (!!chosen || TEST_NAME.test(path) || !SHARED.test(path))
  const tests = all.filter((c) => c.kind !== 'deleted' && runs(c.path)).map((c) => c.path)
  return { tests, fix: all.filter((c) => !isTest(c.path) && !NOT_A_FIX.test(c.path)) }
}

const said = (run: Run, name: string) => run.report?.get(name)?.outcome
/** Tests that passed every time. Without a report there are no names, only a command that ended well or not. */
const steady = (runs: Run[]): string[] => [...(runs[0]?.report?.keys() ?? [])].filter((name) => runs.every((r) => said(r, name) === 'passed'))

/** What the runs say, apart from how they were made. */
export function judge(withFix: Run[], without: Run[]): Pick<Result, 'verdict' | 'why' | 'caught'> {
  const answer = (verdict: Verdict, why: string, caught: Result['caught'] = []) => ({ verdict, why, caught })
  const fine = withFix.every((r) => r.ok)
  const good = steady(withFix)
  if (!fine && !good.length) {
    return answer('cannot-tell', withFix.some((r) => r.ok) ? 'With the fix in place, the tests pass on some runs and fail on others.' : 'The tests fail with the fix in place too.')
  }

  // A test that passes with the fix and fails without it is proof, even next to others that fail for reasons of their own.
  const caught = good.filter((name) => without.every((r) => said(r, name) === 'failed'))
  if (caught.length) return answer('catches', 'The tests fail without the fix, and pass with it.', caught.map((name) => {
    const { type, message } = without[0]!.report!.get(name)!
    return { name, type, message: message.slice(0, 300) }
  }))
  if (!fine) return answer('cannot-tell', 'Some tests fail with the fix in place too, and the others pass without it.')
  if (without.every((r) => r.timedOut)) return answer('catches', 'Without the fix, the tests never end.')
  if (without.every((r) => r.ok)) return answer('passes-anyway', 'The tests pass without the fix.')
  if (without.some((r) => r.ok)) return answer('cannot-tell', 'Without the fix, the tests pass on some runs and fail on others.')
  if (!good.length || without.some((r) => !r.report)) return answer('catches', 'The tests fail without the fix. There was no report, so this could also be a test that does not load.')
  if (good.some((name) => without.some((r) => said(r, name) === 'failed'))) return answer('cannot-tell', 'Something fails without the fix, but not the same test every time.')
  return answer('does-not-load', 'Without the fix, the test file does not load, so no test ran.')
}

/** The tests that failed, when there is a report, and then what the command printed. */
export const explain = (run: Run): string => [...[...(run.report ?? [])].filter(([, c]) => c.outcome === 'failed' || c.outcome === 'error').slice(0, 5).map(([name, c]) => `${name}${c.message && `: ${c.message}`}`), run.tail].join('\n')

/** Written while the files are without the fix. If it is still there at the start, somebody killed the last run. */
const CUT = 'fails-without-running'
const BACK = 'git restore --staged --worktree .'

export async function check(options: Options): Promise<Result> {
  let tidy = () => {}
  const interrupted = () => { stopAll(); tidy(); process.exit(130) }
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const
  signals.forEach((signal) => process.once(signal, interrupted))
  try {
    return await examine(options, (todo) => { tidy = todo })
  } finally {
    signals.forEach((signal) => process.off(signal, interrupted))
  }
}

async function examine(options: Options, ifStopped: (todo: () => void) => void): Promise<Result> {
  const { cwd, test, build, runs = 2, timeoutMs = 600_000, onStep = () => {} } = options
  const root = git(cwd, 'rev-parse', '--show-toplevel').trim()
  const mark = resolve(root, git(root, 'rev-parse', '--git-path', CUT).trim())
  const changed = dirty(root)
  if (existsSync(mark)) {
    if (changed.length) throw new Unusable(`The last run was cut, and your files are still without the fix. Do not commit them. This brings them back, from ${root}:\n  ${BACK}`)
    rmSync(mark)
  }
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
  if (!tests.length) {
    const [loose] = split(untracked(root).map((path) => ({ path, kind: 'added' as const }))).tests
    return { verdict: 'no-test', why: loose ? `The change has no test. Git does not follow ${loose}: commit it first.` : 'The change has no test.', tests, undone, caught: [] }
  }
  const [unseen] = hidden(root, undone)
  if (unseen) throw new Unusable(`Git was told to ignore your changes in ${unseen}, and they would be lost. Undo that first: git update-index --no-skip-worktree --no-assume-unchanged`)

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
  if (broken && !steady(withFix.done).length) return { ...judge(withFix.done, []), tests, undone, output: explain(broken) }

  // Git may write other line endings than the ones that were there, so the files come back byte by byte.
  const isFile = (path: string) => existsSync(path) && lstatSync(path).isFile()
  const found = new Map(undone.filter((path) => isFile(`${root}/${path}`)).map((path) => [path, readFileSync(`${root}/${path}`)]))
  const putBack = () => {
    try {
      try { restore(root, after, undone) } catch { restore(root, after, undone) }
    } catch (error) {
      throw new Unusable(`Your files are still without the fix, because git could not bring them back. Do not commit them. Try this, from ${root}:\n  ${BACK}\n${(error as Error).message}`)
    }
    const other = [...found].filter(([path, bytes]) => !readFileSync(`${root}/${path}`).equals(bytes))
    for (const [path, bytes] of other) writeFileSync(`${root}/${path}`, bytes)
    rmSync(mark, { force: true })
    // The files are right already. Without this, git would show them as changed, with nothing in the diff.
    try { if (other.length) look(root, other.map(([path]) => path)) } catch {}
  }
  let built = false
  ifStopped(() => {
    putBack()
    if (built) console.error('Your files are back. Build again: the last build was without the fix.')
  })
  try {
    writeFileSync(mark, `${after}\n`)
    restore(root, before, undone)
    built = !!build
    const without = await attempt('Without the fix')
    if (!without.built) return { verdict: 'does-not-load', why: 'Without the fix, the tests do not build.', tests, undone, caught: [], output: without.done[0]!.tail }
    const answer = judge(withFix.done, without.done)
    if (answer.verdict === 'does-not-load') return { ...answer, tests, undone, output: explain(without.done[0]!) }
    if (answer.verdict === 'cannot-tell' && broken) return { ...answer, tests, undone, output: explain(broken) }
    if (answer.verdict !== 'passes-anyway') return { ...answer, tests, undone }

    for (const { path, kind } of fix) if (kind !== 'added') writeFileSync(`${root}/${path}`, NONSENSE)
    const nonsense = await attempt('With nonsense instead', 1)
    const read = !nonsense.built || nonsense.done.some((r) => !r.ok)
    return { ...answer, ...(!read && { verdict: 'cannot-tell' as const, why: NEVER_READ }), tests, undone }
  } finally {
    putBack()
    // Otherwise the person keeps, without knowing it, a build that has the bug.
    if (build && built) {
      onStep('Building again, with the fix')
      await run(build, cwd, names, timeoutMs)
    }
  }
}
