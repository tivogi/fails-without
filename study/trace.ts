/**
 * Which change brought a bug? The lines that the fix replaced were written by somebody, and git remembers in which
 * commit. That only gives suspects: `origins.ts` runs the test before and after each one, and that decides.
 */
import { git } from '../src/git.ts'

export interface Suspect {
  sha: string
  /** How many of the lines that the fix replaced it wrote. */
  lines: number
}

/** Lines of the old file that the fix removed, or that surround what it added. */
export function touched(diff: string): { path: string; from: number; to: number; near: boolean }[] {
  const found: { path: string; from: number; to: number; near: boolean }[] = []
  let path = ''
  for (const line of diff.split('\n')) {
    if (line.startsWith('--- ')) path = line === '--- /dev/null' ? '' : line.slice('--- a/'.length)
    const hunk = /^@@ -(\d+)(?:,(\d+))? \+/.exec(line)
    if (!hunk || !path) continue
    const [start, count] = [Number(hunk[1]), Number(hunk[2] ?? 1)]
    // With no line removed, git gives the line after which the new ones go.
    found.push(count ? { path, from: start, to: start + count - 1, near: false } : { path, from: Math.max(1, start), to: start + 1, near: true })
  }
  return found
}

/** Suspects for a fix, the one with the most lines first. Lines next to an addition count less than replaced lines. */
export function suspects(repo: string, fix: string, source: string[]): Suspect[] {
  const diff = git(repo, 'diff', '-U0', '--no-renames', '--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/', `${fix}~1`, fix, '--', ...source)
  const votes = new Map<string, number>()
  for (const { path, from, to, near } of touched(diff)) {
    let last = to
    if (near) last = Math.min(to, git(repo, 'show', `${fix}~1:${path}`).split('\n').length - 1)
    if (last < from) continue
    // -w -M: a line that was only moved or indented belongs to whoever wrote it.
    const blame = git(repo, 'blame', '-w', '-M', '--porcelain', '-L', `${from},${last}`, `${fix}~1`, '--', path)
    for (const row of blame.split('\n')) {
      const sha = /^([0-9a-f]{40}) \d+ \d+/.exec(row)?.[1]
      if (sha) votes.set(sha, (votes.get(sha) ?? 0) + (near ? 0.5 : 1))
    }
  }
  return [...votes].map(([sha, lines]) => ({ sha, lines })).sort((a, b) => b.lines - a.lines || (a.sha < b.sha ? -1 : 1))
}
