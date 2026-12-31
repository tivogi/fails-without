#!/usr/bin/env node
import { appendFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import manifest from '../package.json' with { type: 'json' }
import { check, Unusable, type Result, type Verdict } from './check.ts'
import { git, GitError } from './git.ts'

const HELP = `fails-without ${manifest.version}
${manifest.description}

  fails-without --test "npx vitest run --reporter=junit --outputFile={report} {tests}"

It undoes the fix, keeps the test, and runs the test again. Then it leaves your files as they were.

  --test <command>    how to run the tests. {tests} becomes the test files of the change, and
                      {report} a file for a JUnit report. Without it, a test that does not load
                      looks the same as one that catches the bug
  --build <command>   what to run before the tests, in languages that compile
  --before <commit>   the code without the fix. By default, where your branch left the main one,
                      or the previous commit if you are on the main one
  --tests <glob>      which files are tests, if their names are unusual. It can be repeated
  --runs <n>          times to run each side, to notice tests that change their mind (2)
  --timeout <min>     minutes for each run (10)
  --json              the result as JSON

It ends with 0 if the test catches the bug, 1 if it does not, and 2 if it could not find out.`

const EXIT: Record<Verdict, number> = { catches: 0, 'passes-anyway': 1, 'does-not-load': 1, 'no-test': 1, 'cannot-tell': 2 }
const HEADLINE: Record<Verdict, string> = {
  catches: 'The test catches the bug.',
  'passes-anyway': 'The test does not catch the bug.',
  'does-not-load': 'The test proves nothing.',
  'no-test': 'This fix has no test.',
  'cannot-tell': 'It is not possible to tell.',
}
const NEXT: Partial<Record<Verdict, string>> = {
  'passes-anyway': 'Undo the fix by hand and change the test until it fails. Then bring the fix back.',
  'does-not-load': 'It probably imports something that the fix adds. Test the behaviour through something that existed before.',
}

function whereItStarted(cwd: string): string {
  try {
    const main = git(cwd, 'rev-parse', '--abbrev-ref', 'origin/HEAD').trim()
    const base = git(cwd, 'merge-base', main, 'HEAD').trim()
    if (base !== git(cwd, 'rev-parse', 'HEAD').trim()) return base
  } catch { /* there is no remote, or it has no main branch */ }
  return 'HEAD~1'
}

const some = (list: string[], most: number) => (list.length > most ? [...list.slice(0, most), `and ${list.length - most} more`] : list)

/** Without a report, all that is known is that the command ended badly. */
const headline = (r: Result) => (r.verdict === 'catches' && !r.caught.length ? 'The tests fail without the fix, as they should.' : HEADLINE[r.verdict])

function words(r: Result): string {
  const part = (title: string, list: string[]) => (list.length ? ['', title, ...some(list, 15).map((l) => `  ${l}`)] : [])
  return [
    headline(r), r.why,
    ...part('Fails without the fix:', r.caught.map((c) => c.name)),
    ...part('Tests that ran:', r.tests),
    ...part('Undone to find out:', r.undone),
    ...part('What it printed:', r.output?.trim().split('\n').slice(-15) ?? []),
    ...(NEXT[r.verdict] ? ['', NEXT[r.verdict]!] : []),
  ].join('\n')
}

async function main(): Promise<number> {
  const { values: o } = parseArgs({
    options: {
      test: { type: 'string' }, build: { type: 'string' }, before: { type: 'string' }, tests: { type: 'string', multiple: true },
      runs: { type: 'string', default: '2' }, timeout: { type: 'string', default: '10' },
      json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean' },
    },
  })
  if (o.version) return console.log(manifest.version), 0
  if (o.help) return console.log(HELP), 0
  if (!o.test) throw new Unusable('Say how to run the tests: --test "npm test". See --help.')
  const [runs, timeout] = [Number(o.runs), Number(o.timeout)]
  if (!Number.isInteger(runs) || runs < 1) throw new Unusable('--runs takes a whole number, 1 or more.')
  if (!(timeout > 0)) throw new Unusable('--timeout takes minutes, more than 0.')

  const cwd = process.cwd()
  const result = await check({
    cwd, test: o.test, build: o.build || undefined, before: o.before || whereItStarted(cwd), globs: o.tests?.filter(Boolean) ?? [],
    runs, timeoutMs: timeout * 60_000, onStep: (step) => console.error(step),
  })
  console.log(o.json ? JSON.stringify(result, null, 2) : `\n${words(result)}`)
  // A page of GitHub Actions, where file names are shown as text and never as markup.
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${headline(result)}\n\n\`\`\`\n${words(result).replaceAll('```', "'''")}\n\`\`\`\n`)
  return EXIT[result.verdict]
}

try {
  process.exitCode = await main()
} catch (error) {
  const known = error instanceof Unusable || error instanceof GitError || (error as { code?: string }).code?.startsWith('ERR_PARSE_ARGS')
  console.error(known ? (error as Error).message : error)
  process.exitCode = 2
}
