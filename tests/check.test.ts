import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { check, judge, NEVER_READ, split, Unusable, type Options } from '../src/check.ts'
import { git } from '../src/git.ts'
import type { Run } from '../src/run.ts'
import { Repo, type Files } from './repo.ts'

const NODE = 'node --test --test-reporter=junit --test-reporter-destination={report} {tests}'
// At the end, and not after each one: they run at the same time.
const made: Repo[] = []
afterAll(() => made.forEach((r) => r.remove()))
const repo = (...commits: Files[]) => { const r = new Repo(...commits); made.push(r); return r }
const ask = (r: Repo, more: Partial<Options> = {}) => check({ cwd: r.path, before: 'HEAD~1', test: NODE, timeoutMs: 60_000, ...more })

const test = (body: string, imports = "import { add } from '../src/add.mjs'") =>
  `import { test } from 'node:test'\nimport assert from 'node:assert/strict'\n${imports}\n${body}\n`
const WRONG = 'export const add = (a, b) => a - b\n'
const RIGHT = 'export const add = (a, b) => a + b\n'
const GOOD = test("test('adds', () => assert.equal(add(2, 3), 5))")

describe.concurrent('what the test of a fix is worth', () => {
  it('catches the bug', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD })
    const result = await ask(r)
    expect(result).toMatchObject({ verdict: 'catches', tests: ['test/add.test.mjs'], undone: ['src/add.mjs'] })
    expect(result.caught.map((c) => c.name)).toEqual(['test > adds'])
  })

  it('passes anyway, because it asks about something that already worked', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': test("test('adds', () => assert.equal(add(2, 0), 2))") })
    expect(await ask(r)).toMatchObject({ verdict: 'passes-anyway', why: 'The tests pass without the fix.' })
    expect(git(r.path, 'status', '--porcelain')).toBe('')
  })

  it('cannot tell when the test never read what the fix changed', async () => {
    const r = repo({ 'src/add.mjs': WRONG, 'dist/add.mjs': RIGHT }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': test("test('adds', () => assert.equal(add(2, 3), 5))", "import { add } from '../dist/add.mjs'") })
    expect(await ask(r)).toMatchObject({ verdict: 'cannot-tell', why: NEVER_READ })
  })

  it('finds a test in a folder of utilities, and says which one git does not follow', async () => {
    const near = test("test('adds', () => assert.equal(add(2, 3), 5))", "import { add } from './add.mjs'")
    const r = repo({ 'src/utils/add.mjs': WRONG }, { 'src/utils/add.mjs': RIGHT })
    r.write({ 'src/utils/add.test.mjs': near })
    expect(await ask(r)).toMatchObject({ verdict: 'no-test', why: expect.stringContaining('src/utils/add.test.mjs') })
    r.commit({ 'src/utils/add.mjs': WRONG, 'src/utils/add.test.mjs': null })
    r.commit({ 'src/utils/add.mjs': RIGHT, 'src/utils/add.test.mjs': near })
    expect(await ask(r)).toMatchObject({ verdict: 'catches', tests: ['src/utils/add.test.mjs'] })
  })

  it('does not load, because it imports what the fix adds', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, {
      'src/add.mjs': RIGHT, 'src/sum.mjs': "export { add as sum } from './add.mjs'\n",
      'test/add.test.mjs': test("test('adds', () => assert.equal(sum(2, 3), 5))", "import { sum } from '../src/sum.mjs'"),
      'test/other.test.mjs': test("test('still loads', () => assert.equal(add(2, 0), 2))"),
    })
    expect((await ask(r)).verdict).toBe('does-not-load')
    expect(existsSync(join(r.path, 'src/sum.mjs')), 'a file that the fix added comes back').toBe(true)
  })

  it('cannot tell when the test changes its mind', async () => {
    const flips = test(`test('sometimes', () => {
      const n = existsSync('count') ? Number(readFileSync('count')) : 0
      writeFileSync('count', String(n + 1))
      assert.ok(n < 2 || n % 2)
    })`, "import { existsSync, readFileSync, writeFileSync } from 'node:fs'")
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': flips })
    expect(await ask(r)).toMatchObject({ verdict: 'cannot-tell', why: expect.stringContaining('some runs') })
  })

  it('cannot tell when the test fails with the fix too', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': test("test('adds', () => assert.equal(add(2, 3), 6))") })
    expect(await ask(r)).toMatchObject({ verdict: 'cannot-tell', why: 'The tests fail with the fix in place too.' })
  })

  it('is not confused by another test that is broken for its own reasons', async () => {
    const other = "\ntest('needs a browser', () => { throw new Error('no window') })"
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD + other })
    expect((await ask(r)).caught.map((c) => c.name)).toEqual(['test > adds'])
    r.commit({ 'src/add.mjs': WRONG })
    r.commit({ 'src/add.mjs': RIGHT, 'test/add.test.mjs': test("test('adds', () => assert.equal(add(2, 0), 2))") + other })
    expect(await ask(r)).toMatchObject({ verdict: 'cannot-tell', output: expect.stringContaining('needs a browser') })
  })

  it('says when there is no test', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT })
    expect((await ask(r)).verdict).toBe('no-test')
  })

  it('works in a language that it knows nothing about, with a build', async () => {
    const python = process.platform === 'win32' ? 'python' : 'python3'
    const suite = 'import unittest\nfrom add import add\nclass T(unittest.TestCase):\n    def test_adds(self): self.assertEqual(add(2, 3), 5)\n'
    const r = repo({ 'add.py': 'def add(a, b): return a - b\n' }, { 'add.py': 'def add(a, b): return a + b\n', 'test_add.py': suite })
    const commands = { build: `${python} -m py_compile add.py`, test: `${python} -B -m unittest -q test_add` }
    expect(await ask(r, commands)).toMatchObject({ verdict: 'catches', why: expect.stringContaining('no report') })
    r.commit({ 'add.py': 'def add(a, b) return\n' })
    r.commit({ 'add.py': 'def add(a, b): return a + b\n', 'test_add.py': `${suite}# again\n` })
    expect(await ask(r, commands)).toMatchObject({ verdict: 'does-not-load', why: 'Without the fix, the tests do not build.' })
  })

  it('counts a test that never ends without the fix', async () => {
    const r = repo({ 'src/add.mjs': 'export const add = () => { for (;;); }\n' }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD })
    expect(await ask(r, { timeoutMs: 4000, runs: 1 })).toMatchObject({ verdict: 'catches', why: 'Without the fix, the tests never end.' })
  })
})

describe.concurrent('the files of the person', () => {
  it('are left as they were found: changed, added, deleted and with strange names', async () => {
    const r = repo(
      { 'src/add.mjs': WRONG, 'src/old.mjs': 'export {}\n', "src/it's $(odd) &.mjs": '1\n' },
      { 'src/add.mjs': RIGHT, 'src/old.mjs': null, 'src/new/one.mjs': 'export {}\n', "src/it's $(odd) &.mjs": '2\n', 'test/add.test.mjs': GOOD },
    )
    r.write({ 'notes.txt': 'not followed by git' })
    const head = git(r.path, 'rev-parse', 'HEAD')
    expect((await ask(r)).verdict).toBe('catches')
    expect(git(r.path, 'status', '--porcelain')).toBe('?? notes.txt\n')
    expect(git(r.path, 'rev-parse', 'HEAD')).toBe(head)
    expect(existsSync(join(r.path, 'src/old.mjs'))).toBe(false)
    expect(readFileSync(join(r.path, "src/it's $(odd) &.mjs"), 'utf8')).toBe('2\n')
  })

  it('are not touched when something is not committed', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD })
    r.write({ 'src/add.mjs': '// half done\n' })
    await expect(ask(r)).rejects.toThrow(Unusable)
    expect(readFileSync(join(r.path, 'src/add.mjs'), 'utf8')).toBe('// half done\n')
  })

  it('are not touched when git was told not to look at them', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD })
    git(r.path, 'update-index', '--skip-worktree', 'src/add.mjs')
    r.write({ 'src/add.mjs': '// mine\n' })
    await expect(ask(r)).rejects.toThrow('src/add.mjs')
    expect(readFileSync(join(r.path, 'src/add.mjs'), 'utf8')).toBe('// mine\n')
  })

  it('keep their line endings, whatever git would write', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD })
    git(r.path, 'config', 'core.autocrlf', 'true')
    expect((await ask(r)).verdict).toBe('catches')
    expect(readFileSync(join(r.path, 'src/add.mjs'), 'utf8')).toBe(RIGHT)
    expect(git(r.path, 'status', '--porcelain')).toBe('')
    expect((await ask(r)).verdict).toBe('catches')
  })

  it('leave a build with the fix in it', async () => {
    const r = repo({ 'src/add.mjs': WRONG, '.gitignore': 'dist\n', 'build.mjs': "import { cpSync } from 'node:fs'\ncpSync('src', 'dist', { recursive: true })\n" }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': test("test('adds', () => assert.equal(add(2, 3), 5))", "import { add } from '../dist/add.mjs'") })
    expect((await ask(r, { build: 'node build.mjs' })).verdict).toBe('catches')
    expect(readFileSync(join(r.path, 'dist/add.mjs'), 'utf8')).toBe(RIGHT)
  })

  // Windows ends the process at once when another one sends this signal, so there it was tried by hand.
  it.skipIf(process.platform === 'win32')('come back when somebody stops it halfway', async () => {
    const slow = "import { readFileSync, writeFileSync } from 'node:fs'\nif (readFileSync('src/add.mjs', 'utf8').includes('-')) { writeFileSync('waiting', String(process.pid)); setTimeout(() => {}, 60_000) }\n"
    const r = repo({ 'src/add.mjs': WRONG, '.gitignore': 'waiting\n', 'slow.mjs': slow }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD })
    const tool = spawn(process.execPath, [fileURLToPath(new URL('../src/cli.ts', import.meta.url)), '--test', 'node slow.mjs'], { cwd: r.path })
    const ended = new Promise((done) => tool.on('close', done))
    while (!existsSync(join(r.path, 'waiting'))) await new Promise((next) => setTimeout(next, 50))
    expect(readFileSync(join(r.path, 'src/add.mjs'), 'utf8')).toBe(WRONG)
    tool.kill('SIGINT')
    expect(await ended).toBe(130)
    const pid = Number(readFileSync(join(r.path, 'waiting'), 'utf8'))
    await expect.poll(() => { try { return process.kill(pid, 0) } catch { return 'ended' } }, { timeout: 5_000 }).toBe('ended')
    expect(readFileSync(join(r.path, 'src/add.mjs'), 'utf8')).toBe(RIGHT)
    expect(git(r.path, 'status', '--porcelain')).toBe('')
  })

  it('can be brought back when the last run was killed', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'test/add.test.mjs': GOOD })
    r.write({ 'src/add.mjs': WRONG, '.git/fails-without-running': '' })
    await expect(ask(r)).rejects.toThrow('git restore --staged --worktree .')
    git(r.path, 'restore', '--staged', '--worktree', '.')
    expect((await ask(r)).verdict).toBe('catches')
    expect(existsSync(join(r.path, '.git/fails-without-running'))).toBe(false)
  })

  it('keep a file of theirs that has the name of one the fix deleted', async () => {
    const r = repo({ 'src/add.mjs': WRONG, 'old.mjs': '1\n' }, { 'src/add.mjs': RIGHT, 'old.mjs': null, 'test/add.test.mjs': GOOD })
    r.write({ 'old.mjs': 'mine' })
    await expect(ask(r)).rejects.toThrow('old.mjs')
    expect(readFileSync(join(r.path, 'old.mjs'), 'utf8')).toBe('mine')
  })

  it('can be in a folder of the repository', async () => {
    const r = repo({ 'one/src/add.mjs': WRONG }, { 'one/src/add.mjs': RIGHT, 'one/test/add.test.mjs': GOOD })
    expect((await ask(r, { cwd: join(r.path, 'one') })).verdict).toBe('catches')
  })
})

describe('what counts as a test', () => {
  const kind = (path: string) => { const { tests, fix } = split([{ path, kind: 'modified' }]); return tests.length ? 'test' : fix.length ? 'fix' : 'neither' }
  it.each([
    ['src/hono.test.ts', 'test'], ['src/array/chunk.spec.ts', 'test'], ['test/unit/marked.test.js', 'test'], ['tests/http_test.cpp', 'test'],
    ['ark/type/__tests__/narrow.test.ts', 'test'], ['tests/test_rules.py', 'test'], ['pkg/server_test.go', 'test'], ['src/UserTest.java', 'test'],
    ['src/latest.ts', 'fix'], ['src/contest/index.ts', 'fix'], ['package.json', 'fix'], ['src/testing.ts', 'fix'],
    ['README.md', 'neither'], ['.changeset/red-cats.md', 'neither'], ['pnpm-lock.yaml', 'neither'], ['src/__snapshots__/a.snap', 'neither'], ['test/fixtures/a.ts', 'neither'],
  ])('%s: %s', (path, expected) => expect(kind(path)).toBe(expected))

  it('can be said with globs', async () => {
    const r = repo({ 'src/add.mjs': WRONG }, { 'src/add.mjs': RIGHT, 'checks/add.mjs': GOOD })
    expect((await ask(r)).verdict).toBe('no-test')
    expect((await ask(r, { globs: ['checks/**'] })).verdict).toBe('catches')
  })
})

describe('the verdict, from the runs', () => {
  const one = (cases: Record<string, 'passed' | 'failed' | 'error'>): Run =>
    ({ ok: Object.values(cases).every((c) => c === 'passed'), timedOut: false, tail: '', report: new Map(Object.entries(cases).map(([n, outcome]) => [n, { outcome, type: '', message: '' }])) })
  it('is not "catches" when a different test fails each time', () => {
    const fine = one({ a: 'passed', b: 'passed' })
    expect(judge([fine, fine], [one({ a: 'failed', b: 'passed' }), one({ a: 'passed', b: 'failed' })]).verdict).toBe('cannot-tell')
  })
  it('is not "catches" when what fails did not exist with the fix', () => {
    expect(judge([one({ a: 'passed', b: 'passed' })], [one({ a: 'passed', 'b.test.ts': 'failed' })]).verdict).toBe('does-not-load')
  })
})
