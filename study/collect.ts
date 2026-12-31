/**
 * Finds the fixes to look at. It only reads the history of each library: nothing of theirs runs here.
 *   node study/collect.ts          writes study/data/fixes.json
 *   node study/collect.ts --count  only says how many each library has
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { SHARED, split } from '../src/check.ts'
import { ask, git, type Change } from '../src/git.ts'
import { LIBRARIES, WINDOW, type Library } from './libraries.ts'

export interface Fix {
  library: string
  sha: string
  date: string
  subject: string
  tests: string[]
  source: string[]
  /** Lines added and removed outside the tests. */
  lines: number
  /** One of the most recent of its library, which are the sample of part 1. The rest only feed part 2. */
  sample: boolean
  /** The commit says that an AI helped to write it. Many others may not say it. */
  ai: boolean
  /** The fix adds a comment to the code that it changes. Whoever undoes the fix leaves it in sight, as a deleted line. */
  comment: boolean
}

const CACHE = fileURLToPath(new URL('../.cache/', import.meta.url))
const OUT = fileURLToPath(new URL('./data/fixes.json', import.meta.url))
/** A library with many fixes must not decide the result alone. */
const SAMPLE = 20
const MOST_PER_LIBRARY = 100
const MOST_FILES = 5
const MOST_LINES = 200

const FIX = /^(fix|bugfix)(\([^)]*\))?!?:|^fix(es|ed)?\b/i
/** Fixes of something that is not the behaviour of the library. */
const OTHER = /^\w+\((docs?|ci|test|tests|deps|deps-dev|types?|build|release|examples?|www|website|lint|jsr|bench(marks?)?|playground)\)|\b(typos?|lint(er|ing)?|flaky|changelog|readme|jsdoc|types? only|type error|typings?|typecheck)\b/i
const CODE = /\.[cm]?[jt]sx?$|\.vue$/
const TOOLS = 'claude|copilot|cursor|codex|gemini|devin'
const AI = new RegExp(`^\\s*(co-authored-by|assisted-by):.*\\b(${TOOLS})\\b|generated (with|by) .*\\b(${TOOLS})\\b`, 'im')

function history(library: Library): string {
  const folder = `${CACHE}${library.repo.replace('/', '__')}.git`
  // Without the contents of the files, which are downloaded only if somebody asks for them.
  if (!existsSync(folder)) {
    mkdirSync(CACHE, { recursive: true })
    execFileSync('git', ['clone', '-q', '--bare', '--filter=blob:none', `https://github.com/${library.repo}.git`, folder], { stdio: 'inherit' })
  }
  return folder
}

/** `git log --raw` names the files of every commit without reading them, so this takes one call and not hundreds. */
export function candidates(library: Library): Fix[] {
  const folder = history(library)
  const log = git(folder, 'log', library.head, '--first-parent', '--no-merges', '--no-renames', '--raw', '-z', `--since=${WINDOW.from}T00:00:00Z`, `--until=${WINDOW.to}T23:59:59Z`, '--format=%x01%H%x02%cI%x02%s%x02%b')
  const found: Fix[] = []
  for (const entry of log.split('\x01').slice(1)) {
    const end = entry.search(/\0/)
    const [sha = '', date = '', subject = '', body = ''] = (end < 0 ? entry : entry.slice(0, end)).split('\x02')
    if (!FIX.test(subject) || OTHER.test(subject)) continue
    const parts = end < 0 ? [] : entry.slice(end + 1).split('\0').map((p) => p.replace(/^\n/, '')).filter(Boolean)
    const files: Change[] = []
    for (let i = 0; i + 1 < parts.length; i += 2) {
      const letter = parts[i]!.at(-1)
      files.push({ path: parts[i + 1]!, kind: letter === 'A' ? 'added' : letter === 'D' ? 'deleted' : 'modified' })
    }
    const { tests, fix } = split(files)
    const source = fix.filter((c) => CODE.test(c.path) && library.source.test(c.path)).map((c) => c.path)
    // Until 31 December the tool took no test from these folders, whatever its name. The study stays as it was collected.
    const ours = tests.filter((t) => CODE.test(t) && library.tests.test(t) && !SHARED.test(t))
    if (ours.length && source.length && source.length <= MOST_FILES) found.push({ library: library.repo, sha, date, subject, tests: ours, source, lines: 0, sample: false, ai: AI.test(body), comment: false })
  }
  return found
}

/** Downloads in one request the files that are about to be compared. Git would ask for them one by one. */
function download(folder: string, fixes: Fix[]): void {
  const files = fixes.flatMap((f) => git(folder, 'diff', '--raw', '--no-abbrev', '--no-renames', `${f.sha}~1`, f.sha, '--', ...f.source).trim().split('\n'))
  const wanted = new Set(files.flatMap((row) => row.split(' ').slice(2, 4)).filter((id) => !/^0+$/.test(id)))
  ask(folder, ['-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head', '--filter=blob:none', '--stdin'], [...wanted].join('\n') + '\n')
}

/** A line that is only a comment, with some words. Notes for tools and the list of parameters explain nothing. */
export function explains(added: string): boolean {
  const comment = /^\s*(\/\/|\/\*|\*(?!\/)|<!--)(?!\s*@)(.*)$/.exec(added)?.[2]
  return !!comment && !/eslint|oxlint|prettier|biome|istanbul|v8 ignore|@ts-|#(end)?region/i.test(comment) && (comment.match(/[a-z]{2,}/gi)?.length ?? 0) >= 4
}

function withSize(fix: Fix, folder: string): Fix {
  const added = git(folder, 'diff', '-U0', '--no-renames', '--no-ext-diff', '--no-color', `${fix.sha}~1`, fix.sha, '--', ...fix.source).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++'))
  const rows = git(folder, 'diff', '--numstat', '--no-renames', `${fix.sha}~1`, fix.sha, '--', ...fix.source).trim().split('\n')
  return { ...fix, comment: added.some((l) => explains(l.slice(1))), lines: rows.reduce((sum, row) => sum + row.split('\t').slice(0, 2).reduce((a, n) => a + (Number(n) || 0), 0), 0) }
}

/** Always the same order for the same commits, and an order that has nothing to do with date or library. */
export const shuffled = <T extends { sha: string }>(all: T[]): T[] => [...all].sort((a, b) => (a.sha < b.sha ? -1 : 1))

if (import.meta.main) {
  const all: Fix[] = []
  for (const library of LIBRARIES) {
    const found = candidates(library)
    if (process.argv.includes('--count')) { console.log(`${String(found.length).padStart(4)}  ${library.repo}`); all.push(...found); continue }
    const folder = history(library)
    const kept: Fix[] = []
    download(folder, found.slice(0, MOST_PER_LIBRARY + 20))
    for (const fix of found) {
      if (kept.length === MOST_PER_LIBRARY) break
      const sized = withSize(fix, folder)
      if (sized.lines <= MOST_LINES) kept.push({ ...sized, sample: kept.length < SAMPLE })
    }
    console.log(`${String(kept.length).padStart(4)} of ${found.length}  ${library.repo}`)
    all.push(...kept)
  }
  console.log(`${all.length} fixes`)
  if (!process.argv.includes('--count')) {
    mkdirSync(fileURLToPath(new URL('./data/', import.meta.url)), { recursive: true })
    writeFileSync(OUT, JSON.stringify(shuffled(all), null, 1) + '\n')
  }
}
