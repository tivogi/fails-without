/**
 * A test that fails in the corrected version too may be wrong, or may have found another bug. This runs it once more,
 * against the last version of the library in the study. If it passes there, the project ended up changing that as well.
 * It runs code of other people and of a model, so it only runs in GitHub Actions.
 *   node study/later.ts honojs/hono work out
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Answered } from './ask.ts'
import { type Case, counts } from './cases.ts'
import { Checkout, LeftOut, onlyInActions } from './checkout.ts'
import { Journal } from './lib/journal.ts'
import { LIBRARIES } from './libraries.ts'
import { passes, printed, type Proved } from './prove.ts'

export interface Later { key: string; passes: boolean; output: string }

if (import.meta.main) {
  onlyInActions()
  const [name = '', work = '', out = ''] = process.argv.slice(2)
  const at = (file: string) => new URL(`./data/${file}`, import.meta.url)
  const cases = new Set((JSON.parse(readFileSync(at('cases.json'), 'utf8')) as Case[]).filter((c) => c.library === name && counts(c)).map((c) => c.id))
  const proofs = new Journal<Proved>(at('proofs.jsonl').pathname)
  const done = new Journal<Later>(at('later.jsonl').pathname)
  const model = new Journal<Answered>(at('journal.jsonl').pathname)
  // Only the answer that counts: the second try, when there was one.
  const pending = model.all().filter((a) => cases.has(a.case) && proofs.get(a.key)?.proof === 'fails-in-both' && !(a.attempt === 1 && model.get(`${a.case}|${a.form}|2`)) && !done.get(a.key))
  mkdirSync(out, { recursive: true })
  const file = `${out}/${name.replace('/', '__')}.jsonl`
  writeFileSync(file, '')
  const library = new Checkout(name, work)
  for (const { key, testPath, answer } of pending) {
    try {
      library.goTo(LIBRARIES.find((l) => l.repo === name)!.head)
      mkdirSync(dirname(`${library.path}/${testPath}`), { recursive: true })
      writeFileSync(`${library.path}/${testPath}`, answer!.test)
      const runs = [await library.test([testPath]), await library.test([testPath])]
      const line: Later = { key, passes: runs.every(passes), output: printed(runs[0]!) }
      console.log(`${key} ${line.passes ? 'passes' : 'fails'} in the last version`)
      appendFileSync(file, JSON.stringify(line) + '\n')
    } catch (error) {
      if (!(error instanceof LeftOut)) throw error
      console.log(`${key} ${error.message}`)
    }
  }
}
