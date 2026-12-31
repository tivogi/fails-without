/** A copy of a library that can be taken to any of its commits, installed there and tested. Only for GitHub Actions. */
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, statfsSync } from 'node:fs'
import { dirname, posix, resolve } from 'node:path'
import { looksLikeTest } from '../src/check.ts'
import { git, restore } from '../src/git.ts'
import { run, type Run } from '../src/run.ts'
import { LIBRARIES, type Library } from './libraries.ts'

export const VITEST = 'npx --no-install vitest run --reporter=junit --outputFile={report} {tests}'
export const TIMEOUT = 180_000
/** 10 GB, in bytes. */
const ROOM = 10 * 2 ** 30

const INSTALL: [lock: string, command: string][] = [
  ['pnpm-lock.yaml', 'corepack pnpm install --frozen-lockfile --ignore-scripts --prefer-offline'],
  ['yarn.lock', 'corepack yarn install --immutable --mode=skip-build'],
  ['package-lock.json', 'npm ci --ignore-scripts --no-audit --no-fund --prefer-offline'],
]

/** Why something could not be measured. It is written down and is not a failure of the program. */
export class LeftOut extends Error {
  readonly output: string
  constructor(why: string, output = '') { super(why); this.output = output }
}

export function onlyInActions(): void {
  if (!process.env.GITHUB_ACTIONS) throw new Error('This runs the code of other people. It belongs in GitHub Actions, not in your computer.')
}

export class Checkout {
  readonly path: string
  readonly #library: Library
  #installed = ''
  constructor(repo: string, path: string) {
    this.#library = LIBRARIES.find((l) => l.repo === repo)!
    this.path = path
    git('.', 'clone', '-q', '--no-checkout', `https://github.com/${repo}.git`, path)
  }

  git(...args: string[]): string { return git(this.path, ...args) }
  show(sha: string, path: string): string { try { return this.git('show', `${sha}:${path}`) } catch { return '' } }

  /** Leaves the files exactly as in that commit, with what it needs to run installed. */
  goTo(sha: string): void {
    this.git('checkout', '-q', '-f', sha)
    this.git('clean', '-q', '-ffdx', '-e', 'node_modules')
    const found = INSTALL.find(([lock]) => existsSync(`${this.path}/${lock}`))
    if (!found) throw new LeftOut('It has no lock file that says what to install.')
    const [lock, command] = found
    // The same lock file and the same manifests install the same things.
    const wanted = this.git('ls-tree', '-r', sha).split('\n').filter((row) => row.endsWith(`\t${lock}`) || /[\t/]package\.json$|pnpm-workspace\.yaml$/.test(row)).join('\n')
    if (wanted !== this.#installed) {
      this.#installed = ''
      // Two versions installed one over the other leave a mix that neither of them can run.
      this.git('clean', '-q', '-ffdx')
      const { bavail, bsize } = statfsSync(this.path)
      // Each old version downloads its own packages, and some libraries fill the disk of the machine with them.
      if (bavail * bsize < ROOM) this.#shell('corepack pnpm store prune; corepack yarn cache clean; npm cache clean --force; true', 'The disk is full.')
      this.#shell(this.#library.install ?? command, 'It could not be installed.')
      this.#installed = wanted
    }
    if (this.#library.build) this.#shell(this.#library.build, 'It could not be built.')
    this.git('checkout', '-q', '-f', sha)
  }

  /** The source code as it was in `sha`, with everything around it as it is now: the tools, the settings and what the tests use. */
  bringSource(sha: string): void {
    const names = (args: string[]) => this.git(...args).split('\0').filter((path) => this.#library.source.test(path) && !looksLikeTest(path))
    restore(this.path, sha, [...new Set([...names(['ls-tree', '-r', '--name-only', '-z', sha]), ...names(['ls-files', '-z'])])])
  }

  /** Puts some test files there: as they are in the fix, or as they were in `base` with only the new lines on top. */
  bringTests(fix: string, tests: string[], base?: string): boolean {
    if (base) {
      const old = new Set(this.git('ls-tree', '-r', '--name-only', '-z', base).split('\0'))
      if (!tests.every((path) => old.has(path))) return false
      this.git('checkout', '-q', '-f', base, '--', ...tests)
      return apply(this, fix, tests)
    }
    const now = new Set(this.git('ls-tree', '-r', '--name-only', '-z', fix).split('\0'))
    this.git('checkout', '-q', '-f', fix, '--', ...tests.filter((path) => now.has(path)))
    return true
  }

  #shell(command: string, otherwise: string): void {
    try { execSync(command, { cwd: this.path, stdio: 'pipe', timeout: 600_000, env: { ...process.env, CI: '1' } }) } catch (error) {
      const { stdout, stderr } = error as { stdout?: Buffer; stderr?: Buffer }
      throw new LeftOut(otherwise, `${stdout}${stderr}`.slice(-2000))
    }
  }

  /** The closest folder above the tests that has its own settings for vitest. */
  home(tests: string[]): string {
    if (this.#library.fromRoot) return '.'
    const homes = new Set(tests.map((test) => {
      for (let folder = dirname(test); folder !== '.'; folder = dirname(folder)) {
        if (['vitest.config', 'vite.config'].some((name) => ['ts', 'mts', 'js', 'mjs'].some((ext) => existsSync(`${this.path}/${folder}/${name}.${ext}`)))) return folder
      }
      return '.'
    }))
    if (homes.size > 1) throw new LeftOut('Its tests belong to several packages.')
    return [...homes][0]!
  }

  test(tests: string[]): Promise<Run> {
    const home = this.home(tests)
    return run(VITEST, resolve(this.path, home), tests.map((t) => posix.relative(home, t)), TIMEOUT)
  }
}

/** Applies part of a commit to what is on disk. False when it does not fit. */
export function apply(library: Checkout, sha: string, paths: string[]): boolean {
  if (!paths.length) return true
  const patch = library.git('diff', '--binary', '--no-renames', '--no-ext-diff', '--no-color', `${sha}~1`, sha, '--', ...paths)
  try {
    execFileSync('git', ['apply', '--3way', '--whitespace=nowarn', '-'], { cwd: library.path, input: patch, stdio: ['pipe', 'pipe', 'pipe'] })
    return true
  } catch { return false }
}
