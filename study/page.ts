/**
 * Prepares what the page shows: the numbers of results.json and a few real bugs, cut from the commits where they are.
 * No code on the page is typed by hand.
 *   node study/page.ts        writes web/src/data.json
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { git } from '../src/git.ts'
import type { Answered } from './ask.ts'
import type { Answer } from './people.ts'
import type { Proved } from './prove.ts'

interface Chosen {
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
export interface Example {
  id: string
  library: string
  url: string
  file: string
  /** Each line with what the fix did to it: kept it, took it out or added it. */
  code: ['=' | '-' | '+', string][]
  test: { by: 'people' | 'model'; file: string; code: string }
  /** What the test runner said without the fix. Nothing when the test passed anyway. */
  said: string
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

function example(chosen: Chosen, people: Map<string, Answer>, model: Map<string, Answered>, proofs: Map<string, Proved>): Example {
  const { id, library, fix, file, context, hunk = 0, test } = chosen
  const repo = history(library)
  const hunks = git(repo, 'diff', `-U${context}`, '--no-ext-diff', '--no-color', `${fix}~1`, fix, '--', file).split(/^@@.*\n/m).slice(1)
  const rows = hunks[hunk]!.trimEnd().split('\n').filter((l) => !l.startsWith('\\'))
  const plain = flush(rows.map((l) => l.slice(1)))
  const code = rows.map((l, i): Example['code'][number] => [l[0] === '+' ? '+' : l[0] === '-' ? '-' : '=', plain[i]!])
  const shown = { id, library, url: `https://github.com/${library}/commit/${fix}`, file, code }
  if ('key' in test) {
    const answered = model.get(test.key)!
    const proof = proofs.get(test.key)!
    return { ...shown, test: { by: 'model', file: answered.testPath, code: cut(answered.answer!.test, test.from, test.lines) }, said: proof.proof === 'does-not-fail' ? '' : proof.output.split('\n')[0]! }
  }
  const found = people.get(fix)!.caught.find((c) => c.name.includes(test.from))
  return { ...shown, test: { by: 'people', file: test.file, code: cut(git(repo, 'show', `${fix}:${test.file}`), test.from, test.lines) }, said: found?.message.split('\n')[0]!.replace(' // Object.is equality', '') ?? '' }
}

if (import.meta.main) {
  const people = new Map(lines<Answer>('people.jsonl').map((a) => [a.sha, a]))
  const model = new Map(lines<Answered>('journal.jsonl').map((a) => [a.key, a]))
  const proofs = new Map(lines<Proved>('proofs.jsonl').map((p) => [p.key, p]))
  const chosen = JSON.parse(readFileSync(at('./examples.json'), 'utf8')) as Chosen[]
  const results = JSON.parse(readFileSync(at('./results.json'), 'utf8')) as object
  writeFileSync(at('../web/src/data.json'), JSON.stringify({ results, examples: chosen.map((c) => example(c, people, model, proofs)) }, null, 1) + '\n')
}
