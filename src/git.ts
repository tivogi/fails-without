/** The few questions this tool asks git. Every call passes its arguments as a list: no shell reads them. */
import { execFileSync } from 'node:child_process'

export class GitError extends Error {}

export const git = (repo: string, ...args: string[]): string => ask(repo, args, '')

export function ask(repo: string, args: string[], input: string): string {
  try {
    return execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 28, input, stdio: ['pipe', 'pipe', 'pipe'] })
  } catch (error) {
    const said = String((error as { stderr?: string }).stderr ?? error).trim()
    throw new GitError(`git ${args[0]}: ${said}`)
  }
}

export interface Change {
  path: string
  /** A file that the fix added does not exist without it, and one that it deleted comes back. */
  kind: 'added' | 'deleted' | 'modified'
}

/** A renamed file counts as one deleted and one added, so undoing it needs no special case. */
export function changes(repo: string, before: string, after: string): Change[] {
  const parts = git(repo, 'diff', '--name-status', '--no-renames', '-z', before, after).split('\0')
  const found: Change[] = []
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const letter = parts[i]!
    found.push({ path: parts[i + 1]!, kind: letter === 'A' ? 'added' : letter === 'D' ? 'deleted' : 'modified' })
  }
  return found
}

export const commit = (repo: string, name: string): string => git(repo, 'rev-parse', '--verify', '--end-of-options', `${name}^{commit}`).trim()

/** Files that git follows and that differ from the last commit. New files that it does not follow are left alone. */
export const dirty = (repo: string): string[] =>
  git(repo, 'status', '--porcelain', '--untracked-files=no', '-z').split('\0').filter(Boolean).map((line) => line.slice(3))

export const untracked = (repo: string): string[] => git(repo, 'ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean)

/** The ones whose changes git was told not to look at: it would not say that they differ. */
export const hidden = (repo: string, paths: string[]): string[] =>
  git(repo, '--literal-pathspecs', 'ls-files', '-v', '-z', '--', ...paths).split('\0').filter((row) => /^[a-zS] /.test(row)).map((row) => row.slice(2))

/** Leaves these files as they are in `source`: brings back the ones it has, and removes the ones it does not. */
export function restore(repo: string, source: string, paths: string[]): void {
  ask(repo, ['--literal-pathspecs', 'restore', `--source=${source}`, '--staged', '--worktree', '--pathspec-from-file=-', '--pathspec-file-nul'], paths.join('\0'))
}

/** Makes git look again at files that were written by hand. Git remembers their size, and it changes with the line endings. */
export function look(repo: string, paths: string[]): void {
  ask(repo, ['--literal-pathspecs', '-c', 'core.safecrlf=false', 'add', '--pathspec-from-file=-', '--pathspec-file-nul'], paths.join('\0'))
}
