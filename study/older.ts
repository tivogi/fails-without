/**
 * Was the bug already there before the change that is blamed for it? The same rule, one version earlier: if the test
 * fails before the suspect, and passes there with the fix on top, the bug is older and the suspect is innocent.
 *
 * Only for the origins where the test failed before the suspect too. In the others it passed, and that settles it.
 * It runs code of other people, so it only runs in GitHub Actions.
 *   node study/older.ts honojs/hono work out
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { looksLikeTest } from '../src/check.ts'
import { changes } from '../src/git.ts'
import { apply, Checkout, LeftOut, onlyInActions } from './checkout.ts'
import type { Fix } from './collect.ts'
import type { Looked, Origin } from './origins.ts'
import type { Answer } from './people.ts'

export interface Older {
  fix: string
  origin: string
  /**
   * older: some test fails before the suspect and passes there with the fix. The bug was there.
   * needs it: the fix fits there and mends nothing, so what the suspect brought was needed to have the bug.
   * not there: the fix does not fit, and none of the lines that it takes out existed.
   * cannot tell: the fix does not fit, and some of those lines existed.
   */
  says: 'older' | 'needs it' | 'not there' | 'cannot tell'
  /** The tests that show that it is older, or the lines that were already there. */
  because: string[]
}

/** Lines that mean something by themselves: a brace or a lone `return null` is in every file. */
const telling = (line: string) => line.replace(/\s+/g, ' ').trim().length >= 12
/** The lines that the fix takes out and that were already in the same file, wherever they were. */
export function alreadyThere(diff: string, before: string): string[] {
  const had = new Set(before.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()))
  return diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1).replace(/\s+/g, ' ').trim()).filter((l) => telling(l) && had.has(l))
}

async function look(library: Checkout, fix: Fix, origin: Origin, names: string[]): Promise<Omit<Older, 'fix' | 'origin'>> {
  const { setup } = origin
  const before = `${origin.origin}~1`
  const testFiles = changes(library.path, `${fix.sha}~1`, fix.sha).filter((c) => looksLikeTest(c.path)).map((c) => c.path)
  const place = () => {
    library.goTo(setup.tools === 'now' ? fix.sha : before)
    if (setup.tools === 'now') library.bringSource(before)
    return library.bringTests(fix.sha, testFiles, setup.tests === 'new lines' ? before : undefined)
  }
  const passed = async () => {
    const { report } = await library.test(fix.tests)
    return new Set(names.filter((n) => report?.get(n)?.outcome === 'passed'))
  }
  if (!place()) return { says: 'cannot tell', because: ['the test does not fit there'] }
  const without = await passed()
  place()
  if (!apply(library, fix.sha, fix.source)) {
    const was = fix.source.flatMap((path) => alreadyThere(library.git('diff', '-U0', '--no-renames', '--no-ext-diff', '--no-color', `${fix.sha}~1`, fix.sha, '--', path), library.show(before, path)))
    return was.length ? { says: 'cannot tell', because: was } : { says: 'not there', because: [] }
  }
  const mended = [...await passed()].filter((n) => !without.has(n))
  return mended.length ? { says: 'older', because: mended } : { says: 'needs it', because: [] }
}

if (import.meta.main) {
  onlyInActions()
  const [name = '', work = '', out = ''] = process.argv.slice(2)
  const read = (path: string) => readFileSync(new URL(`./data/${path}`, import.meta.url), 'utf8')
  const lines = <T>(path: string) => read(path).split('\n').filter(Boolean).map((l) => JSON.parse(l) as T)
  const fixes = new Map((JSON.parse(read('fixes.json')) as Fix[]).map((f) => [f.sha, f]))
  const caught = new Map(lines<Answer>('people.jsonl').map((a) => [a.sha, a.caught.map((c) => c.name)]))
  mkdirSync(out, { recursive: true })
  const file = `${out}/${name.replace('/', '__')}.jsonl`
  writeFileSync(file, '')
  const library = new Checkout(name, work)
  for (const origin of lines<Looked>('origins.jsonl').flatMap((l) => l.origin ?? [])) {
    if (origin.library !== name || origin.kind !== 'arrived-broken') continue
    try {
      const line: Older = { fix: origin.fix, origin: origin.origin, ...await look(library, fixes.get(origin.fix)!, origin, caught.get(origin.fix)!) }
      console.log(`${origin.fix.slice(0, 9)} ${origin.origin.slice(0, 9)} ${line.says}`)
      appendFileSync(file, JSON.stringify(line) + '\n')
    } catch (error) {
      if (!(error instanceof LeftOut)) throw error
      console.log(`${origin.fix.slice(0, 9)} ${error.message}`)
    }
  }
}
