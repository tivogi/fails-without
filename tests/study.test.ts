import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { sameWhenRun } from '../study/people.ts'
import { Budget } from '../study/lib/budget.ts'
import { Journal } from '../study/lib/journal.ts'
import { explains } from '../study/collect.ts'
import { imported, prompt, view } from '../study/view.ts'
import { Repo } from './repo.ts'

const folder = mkdtempSync(join(tmpdir(), 'fails-without-journal-'))
afterAll(() => rmSync(folder, { recursive: true, force: true }))

describe('the journal', () => {
  it('continues after the power goes out in the middle of a line', () => {
    const path = join(folder, 'a.jsonl')
    const first = new Journal<{ key: string; n: number }>(path)
    first.add({ key: 'one', n: 1 })
    first.add({ key: 'two', n: 2 })
    writeFileSync(path, readFileSync(path, 'utf8').slice(0, -6))
    const second = new Journal<{ key: string; n: number }>(path)
    expect([second.get('one')?.n, second.get('two')]).toEqual([1, undefined])
    second.add({ key: 'two', n: 3 })
    expect(new Journal<{ key: string; n: number }>(path).all().map((e) => e.n)).toEqual([1, 3])
  })
  it('never answers the same question twice', () => {
    const journal = new Journal<{ key: string }>(join(folder, 'b.jsonl'))
    journal.add({ key: 'one' })
    expect(() => journal.add({ key: 'one' })).toThrow('already')
  })
})

it('the budget closes before the limit, and not after', () => {
  const budget = new Budget(200, 80)
  budget.spend(80)
  expect(budget.closed).toBe(false)
  budget.spend(60)
  expect([budget.spent, budget.closed]).toEqual([140, true])
  expect(() => budget.spend(NaN)).toThrow()
})

describe('a change that no test can notice', () => {
  it.each([
    ['types', 'export const a = (x: number) => x', 'export const a = (x: string): string => x', true],
    ['comments', 'let a = 1 // one', '/* two */\nlet a = 1', true],
    ['code', 'export const a = 1', 'export const a = 2', false],
  ])('%s', (_, before, after, same) => expect(sameWhenRun('a.ts', before, after)).toBe(same))
  it('is not decided for a language that it cannot read', () => expect(sameWhenRun('a.vue', 'a', 'a')).toBe(false))
})

describe('what the model sees', () => {
  const repo = new Repo(
    { 'src/a.ts': "import { b } from './b.js'\nexport const a = () => b\n", 'src/b.ts': 'export const b = 1\n', 'src/c.ts': 'secret\n', 'src/a.test.ts': "the test of that day\n" },
    { 'src/a.ts': "import { b } from './b.js'\nexport const a = () => -b // ~~~~\n", 'src/a.test.ts': 'a later test\n' },
  )
  afterAll(() => repo.remove())
  const seen = () => view({ repo: repo.path, before: 'HEAD~1', after: 'HEAD', source: ['src/a.ts'], example: 'src/a.test.ts', exampleAt: 'HEAD~1' })

  it('is the change, the changed file, what it imports, and a test as an example', () => {
    expect(seen().files.map((f) => [f.path, f.why])).toEqual([['src/a.test.ts', 'test'], ['src/a.ts', 'changed'], ['src/b.ts', 'imported']])
    expect(seen().testPath).toBe('src/fails-without.test.ts')
    expect(prompt(seen())).toContain('+export const a = () => -b')
    expect(prompt(seen())).not.toContain('secret')
    expect(prompt(seen())).toContain('the test of that day')
    expect(prompt(seen())).not.toContain('a later test')
  })
  it('is only the part around the change when the file does not fit', () => {
    const long = (n: number, middle: string) => [...Array.from({ length: n }, (_, i) => `line ${i} ${'x'.repeat(60)}`), middle, ...Array.from({ length: n }, (_, i) => `after ${i} ${'x'.repeat(60)}`)].join('\n')
    const big = new Repo({ 'big.ts': long(900, 'old'), 'z.ts': 'one\n', 'b.spec.ts': 'another test\n', 'helper.ts': 'no test\n' }, { 'big.ts': long(900, 'new'), 'z.ts': 'two\n' })
    try {
      const { files } = view({ repo: big.path, before: 'HEAD~1', after: 'HEAD', source: ['big.ts', 'z.ts'], example: 'c.spec.ts', exampleAt: 'HEAD~1' })
      // The test of the fix did not exist yet, so the example is its neighbour.
      expect(files.map((f) => [f.path, f.why])).toEqual([['b.spec.ts', 'test'], ['z.ts', 'changed'], ['big.ts', 'part']])
      const { text } = files[2]!
      expect(text).toContain('\nnew\n')
      expect(text).toContain('line 800 ')
      expect(text).not.toContain('line 799 ')
      expect(text).toMatch(/^\/\/ … 800 lines\n/)
      expect(text).toMatch(/\n\/\/ … 800 lines$/)
    } finally { big.remove() }
  })
  it('cannot close the marks around it', () => expect(prompt(seen())).toContain('\n~~~~~\n'))
  it('follows the ways of importing a file', () => {
    const has = (p: string) => ['src/x.ts', 'src/y/index.ts', 'z.js'].includes(p)
    expect(imported('src/a.ts', "import './x'; export * from './y'; const z = require('../z.js'); import q from 'q'", has)).toEqual(['src/x.ts', 'src/y/index.ts', 'z.js'])
  })
})

it.each([
  ['  // a plain check drops `width:100%;` when it is inside another', true],
  [' * Each copy is made from the previous one', true],
  ['  // eslint-disable-next-line no-unsafe-regex -- it is a false positive', false],
  [' * @param max - The maximum number of items to keep', false],
  ['  // TODO', false],
  ['  const a = 1 // and why it is one and not two', false],
])('a comment that explains: %s', (line, yes) => expect(explains(line)).toBe(yes))
