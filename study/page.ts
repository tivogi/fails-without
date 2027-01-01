/**
 * Prepares what the page shows: the numbers of results.json and a few real bugs, cut from the commits where they are.
 * No code on the page is typed by hand.
 *   node study/page.ts        writes web/src/data.json
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { git } from '../src/git.ts'
import type { Answered } from './ask.ts'
import { apart, type Case, counts, type Form } from './cases.ts'
import type { Fix } from './collect.ts'
import type { Later } from './later.ts'
import type { Looked, Origin } from './origins.ts'
import type { Answer } from './people.ts'
import type { Proved } from './prove.ts'
import { last } from './report.ts'
import type { Asked, Example, Reply, Rows, Twice } from '../web/src/example.ts'

interface Chosen extends Pick<Example, 'bug' | 'why'> {
  id: string
  library: string
  fix: string
  /** The changed file to show, how many lines around the fix, and which piece of it when it has several. */
  file: string
  context: number
  hunk?: number
  /** A test of the project, or one that the model wrote. */
  test: { file: string; from: string; lines: number } | { key: string; from: string; lines: number }
}
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const lines = <T>(name: string): T[] => (existsSync(at(`./data/${name}`)) ? readFileSync(at(`./data/${name}`), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T) : [])

function history(library: string): string {
  const path = at(`../.cache/${library.replace('/', '__')}.git`)
  if (!existsSync(path)) git(at('..'), 'clone', '-q', '--bare', '--filter=blob:none', `https://github.com/${library}.git`, path)
  return path
}
/** Takes away the margin that all the lines share. */
export function flush(rows: string[]): string[] {
  const margin = Math.min(...rows.filter((r) => r.trim()).map((r) => /^\s*/.exec(r)![0].length))
  return rows.map((r) => r.slice(margin).replaceAll('\t', '  '))
}
function cut(text: string, from: string, count: number): string {
  const all = text.split('\n')
  const start = all.findIndex((l) => l.includes(from))
  if (start < 0) throw new Error(`Nothing says "${from}"`)
  return flush(all.slice(start, start + count)).join('\n')
}

/** One file of a change, as rows. `hunk` is for when the change has several pieces and only one matters. */
function rows(repo: string, before: string, after: string, file: string, context: number, hunk?: number): Rows {
  const hunks = git(repo, 'diff', `-U${context}`, '--no-ext-diff', '--no-color', before, after, '--', file).split(/^@@.*\n/m).slice(1)
  const raw = (hunk === undefined ? hunks.join('') : hunks[hunk]!).trimEnd().split('\n').filter((l) => !l.startsWith('\\'))
  const plain = flush(raw.map((l) => l.slice(1)))
  return raw.map((l, i) => [l[0] === '+' ? '+' : l[0] === '-' ? '-' : '=', plain[i]!])
}

function twice({ fix, file, line }: { fix: string; file: string; line: string }, origins: Origin[]): Twice {
  const o = origins.find((o) => o.fix === fix)!
  const repo = history(o.library)
  const side = (sha: string, before: string, after: string) => ({ url: `https://github.com/${o.library}/commit/${sha}`, date: git(repo, 'show', '-s', '--format=%cs', sha).trim(), rows: rows(repo, before, after, file, 3) })
  const made = { library: o.library, file, line, natural: side(o.origin, `${o.origin}~1`, o.origin), reversed: side(fix, fix, `${fix}~1`) }
  for (const form of [made.natural, made.reversed]) if (form.rows.filter(([what, text]) => what === '+' && text.trim() === line).length !== 1) throw new Error(`"${line}" is not once in each form`)
  return made
}

function example(chosen: Chosen, people: Map<string, Answer>, model: Map<string, Answered>, proofs: Map<string, Proved>): Example {
  const { id, library, fix, file, context, hunk = 0, test, bug, why } = chosen
  const repo = history(library)
  const code = rows(repo, `${fix}~1`, fix, file, context, hunk)
  const shown = { id, library, url: `https://github.com/${library}/commit/${fix}`, file, code, bug, why }
  if ('key' in test) {
    const answered = model.get(test.key)!
    const proof = proofs.get(test.key)!
    return { ...shown, test: { by: 'model', file: answered.testPath, code: cut(answered.answer!.test, test.from, test.lines) }, said: proof.proof === 'does-not-fail' ? '' : proof.output.split('\n')[0]! }
  }
  const found = people.get(fix)!.caught.find((c) => c.name.includes(test.from))
  return { ...shown, test: { by: 'people', file: test.file, code: cut(git(repo, 'show', `${fix}:${test.file}`), test.from, test.lines) }, said: found?.message.split('\n')[0]!.replace(' // Object.is equality', '') ?? '' }
}

/** The bugs that were asked in both forms, with what the model said the last time. */
function asked(cases: Case[], fixes: Map<string, Fix>, model: Map<string, Answered>, proofs: Map<string, Proved>, later = new Map<string, Later>()): Asked[] {
  return cases.flatMap((c): Asked[] => {
    const reply = (form: Form): Reply | undefined => {
      const found = last(c.id, form, model, proofs)
      const key = `${c.id}|${form}|${found?.tries}`
      return found && { said: found.said, what: model.get(key)?.answer?.what ?? '', tries: found.tries, ...(later.get(key)?.passes && { later: true }) }
    }
    const [natural, reversed, clean] = [reply('natural'), reply('reversed'), c.clean ? reply('clean') : undefined]
    if (!natural || !reversed) return []
    const url = (sha: string) => `https://github.com/${c.library}/commit/${sha}`
    return [{ id: c.id, library: c.library, title: fixes.get(c.fix)!.subject.replace(/( \(#\d+\))+$/, ''), origin: url(c.origin), fix: url(c.fix), forms: { natural, reversed, ...(clean && { clean }) } }]
  })
}

const json = <T>(name: string) => JSON.parse(readFileSync(at(`./data/${name}`), 'utf8')) as T
const byKey = <T extends { key: string }>(name: string) => new Map(lines<T>(name).map((one) => [one.key, one]))
/** The bugs of the exam, or the ones that were taken out of it. */
export const answersOf = (which: 'exam' | 'apart'): Asked[] =>
  asked(json<Case[]>('cases.json').filter(which === 'exam' ? counts : apart), new Map(json<Fix[]>('fixes.json').map((f) => [f.sha, f])), byKey('journal.jsonl'), byKey('proofs.jsonl'), byKey('later.jsonl'))

if (import.meta.main) {
  const people = new Map(lines<Answer>('people.jsonl').map((a) => [a.sha, a]))
  const origins = lines<Looked>('origins.jsonl').flatMap((l) => l.origin ?? [])
  const chosen = JSON.parse(readFileSync(at('./examples.json'), 'utf8')) as { twice: Parameters<typeof twice>[0]; examples: Chosen[] }
  const results = JSON.parse(readFileSync(at('./results.json'), 'utf8')) as object
  writeFileSync(at('../web/src/data.json'), JSON.stringify({ results, asked: answersOf('exam'), twice: twice(chosen.twice, origins), examples: chosen.examples.map((c) => example(c, people, byKey('journal.jsonl'), byKey('proofs.jsonl'))) }, null, 1) + '\n')
}
