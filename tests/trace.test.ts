import { afterAll, expect, it } from 'vitest'
import { git } from '../src/git.ts'
import { suspects, touched } from '../study/trace.ts'
import { Repo } from './repo.ts'

const text = (...lines: string[]) => lines.join('\n') + '\n'
const repo = new Repo(
  { 'a.ts': text('one', 'two', 'three', 'four') },
  { 'a.ts': text('one', 'TWO', 'three', 'four') },
  { 'a.ts': text('one', 'TWO', 'three', 'FOUR') },
  { 'a.ts': text('one', '  TWO', 'three', 'FOUR') },
  { 'a.ts': text('one', '  2', 'three', 'FOUR') },
  { 'a.ts': text('one', '  2', 'three', 'FOUR', 'five') },
)
afterAll(() => repo.remove())
const at = (back: number) => git(repo.path, 'rev-parse', `HEAD~${back}`).trim()

it('blames whoever wrote the line, and not whoever indented it', () => {
  expect(suspects(repo.path, at(1), ['a.ts'])).toEqual([{ sha: at(4), lines: 1 }])
})
it('looks at the neighbours when the fix only adds lines, also at the end of a file', () => {
  expect(suspects(repo.path, at(0), ['a.ts'])).toEqual([{ sha: at(3), lines: 0.5 }])
})
it('looks through a commit that is skipped', () => {
  // The line 'FOUR' was written on top of 'four', which comes from the first commit.
  expect(suspects(repo.path, at(0), ['a.ts'], (sha) => sha === at(3))).toEqual([{ sha: at(5), lines: 0.5 }])
})
it('has no suspect for a file that did not exist', () => {
  expect(touched('--- /dev/null\n+++ b/a.ts\n@@ -0,0 +1,2 @@\n+a\n+b\n')).toEqual([])
})
