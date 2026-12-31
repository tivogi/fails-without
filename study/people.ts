/**
 * First question of the study: when a person fixes a bug and adds a test, does the test fail without the fix?
 * It installs and runs code of other people, so it only runs in GitHub Actions (`.github/workflows/study.yml`),
 * in a machine that holds no secret and is thrown away.
 *   node study/people.ts honojs/hono work out      `work` is where the library goes, `out` where the answers go
 */
import { execSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { transformSync } from 'esbuild'
import { check, Unusable, type Result } from '../src/check.ts'
import { git, GitError } from '../src/git.ts'
import type { Fix } from './collect.ts'

export interface Answer extends Pick<Fix, 'library' | 'sha'> {
  verdict: Result['verdict'] | 'left-out'
  why: string
  caught: Result['caught']
  seconds: number
}

const VITEST = 'npx --no-install vitest run --reporter=junit --outputFile={report} {tests}'

/** Types and comments are gone when the code runs, so no test that runs can notice a change in them. */
export function sameWhenRun(path: string, before: string, after: string): boolean {
  const loader = /\.([cm]?[jt]s)(x?)$/.exec(path)
  if (!loader) return false
  const strip = (code: string) => transformSync(code, { loader: `${loader[1]!.endsWith('ts') ? 'ts' : 'js'}${loader[2]!}` as 'ts', minifyWhitespace: true, legalComments: 'none' }).code
  try { return strip(before) === strip(after) } catch { return false }
}

const show = (repo: string, sha: string, path: string): string => { try { return git(repo, 'show', `${sha}:${path}`) } catch { return '' } }

/** The closest folder above a test that has its own settings for vitest. */
function home(repo: string, test: string): string {
  for (let folder = dirname(test); folder !== '.'; folder = dirname(folder)) {
    if (['vitest.config', 'vite.config'].some((name) => ['ts', 'mts', 'js', 'mjs'].some((ext) => existsSync(`${repo}/${folder}/${name}.${ext}`)))) return folder
  }
  return '.'
}

const INSTALL: [lock: string, command: string][] = [
  ['pnpm-lock.yaml', 'corepack pnpm install --frozen-lockfile --ignore-scripts --prefer-offline'],
  ['yarn.lock', 'corepack yarn install --immutable --mode=skip-build'],
  ['package-lock.json', 'npm ci --ignore-scripts --no-audit --no-fund --prefer-offline'],
]

async function answer(fix: Fix, repo: string): Promise<{ said: Omit<Answer, 'library' | 'sha' | 'seconds'>; output?: string }> {
  const out = (why: string, output = '') => ({ said: { verdict: 'left-out' as const, why, caught: [] }, output })
  if (fix.source.every((path) => sameWhenRun(path, show(repo, `${fix.sha}~1`, path), show(repo, fix.sha, path)))) return out('It only changes types or comments.')

  git(repo, 'checkout', '-q', '-f', fix.sha)
  git(repo, 'clean', '-q', '-ffdx', '-e', 'node_modules')
  const homes = new Set(fix.tests.map((t) => home(repo, t)))
  if (homes.size > 1) return out('Its tests belong to several packages.')
  const install = INSTALL.find(([lock]) => existsSync(`${repo}/${lock}`))
  if (!install) return out('It has no lock file that says what to install.')
  try { execSync(install[1], { cwd: repo, stdio: 'pipe', timeout: 600_000, env: { ...process.env, CI: '1' } }) } catch (error) {
    const { stdout, stderr } = error as { stdout?: Buffer; stderr?: Buffer }
    return out('It could not be installed.', `${stdout}${stderr}`.slice(-2000))
  }
  git(repo, 'checkout', '-q', '-f', fix.sha)

  try {
    const { verdict, why, caught, output } = await check({ cwd: resolve(repo, [...homes][0]!), before: 'HEAD~1', test: VITEST, timeoutMs: 180_000, onStep: (s) => console.log(`  ${s}`) })
    return { said: { verdict, why, caught }, ...(output && { output }) }
  } catch (error) {
    if (error instanceof Unusable || error instanceof GitError) return out(error.message)
    throw error
  }
}

if (import.meta.main) {
  const [name = '', work = '', out = ''] = process.argv.slice(2)
  if (!process.env.GITHUB_ACTIONS) throw new Error('This runs the code of other people. It belongs in GitHub Actions, not in your computer.')
  const all = (JSON.parse(readFileSync(new URL('./data/fixes.json', import.meta.url), 'utf8')) as Fix[]).filter((f) => f.library === name)
  mkdirSync(out, { recursive: true })
  const file = `${out}/${name.replace('/', '__')}`
  writeFileSync(`${file}.jsonl`, '')
  git('.', 'clone', '-q', '--no-checkout', `https://github.com/${name}.git`, work)
  for (const fix of all) {
    console.log(`${fix.sha.slice(0, 9)} ${fix.subject}`)
    const start = Date.now()
    const { said, output } = await answer(fix, work)
    const line: Answer = { library: name, sha: fix.sha, ...said, seconds: Math.round((Date.now() - start) / 1000) }
    console.log(`  ${line.verdict}: ${line.why} (${line.seconds} s)`)
    appendFileSync(`${file}.jsonl`, JSON.stringify(line) + '\n')
    if (output) appendFileSync(`${file}.log`, `=== ${fix.sha} ${line.verdict}: ${line.why}\n${output}\n`)
  }
}
