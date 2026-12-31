/** A small repository with one change in it, made for each test and thrown away. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { git } from '../src/git.ts'

export type Files = Record<string, string | null>

export class Repo {
  readonly path = mkdtempSync(join(tmpdir(), 'fails-without-test-'))
  constructor(...commits: Files[]) {
    git(this.path, 'init', '-q', '-b', 'main')
    git(this.path, 'config', 'user.name', 'Test')
    git(this.path, 'config', 'user.email', 'test@example.com')
    git(this.path, 'config', 'core.autocrlf', 'false')
    commits.forEach((files, i) => this.commit(files, `commit ${i}`))
  }
  write(files: Files): void {
    for (const [name, text] of Object.entries(files)) {
      const path = join(this.path, name)
      if (text === null) rmSync(path)
      else { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text) }
    }
  }
  commit(files: Files, message = 'change'): void {
    this.write(files)
    git(this.path, 'add', '-A')
    git(this.path, 'commit', '-q', '-m', message)
  }
  remove(): void { rmSync(this.path, { recursive: true, force: true, maxRetries: 5 }) }
}
