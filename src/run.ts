/** Runs one command of the person who uses this tool, in their shell, and gives back what is needed to judge it. */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readReport, type Report } from './junit.ts'

export interface Run {
  ok: boolean
  timedOut: boolean
  /** Only when the command wrote one. */
  report?: Report
  /** The end of what it printed. */
  tail: string
}

const TAIL = 4000

/** A file name comes from somebody else's change, so it never reaches the shell unquoted. */
export const quote = (path: string, windows = process.platform === 'win32'): string =>
  windows ? `"${path.replace(/["%]/g, '')}"` : `'${path.replaceAll("'", `'\\''`)}'`

function stop(pid: number): void {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/t', '/f'])
  else try { process.kill(-pid, 'SIGKILL') } catch { /* it ended by itself */ }
}

const running = new Set<number>()
/** Each command has a group of its own, so it does not hear when somebody stops this tool. */
export const stopAll = (): void => running.forEach(stop)

/** `{tests}` becomes the test files, and `{report}` a file where the command can leave its JUnit report. */
export async function run(command: string, cwd: string, tests: string[], timeoutMs: number): Promise<Run> {
  const folder = mkdtempSync(join(tmpdir(), 'fails-without-'))
  const reportFile = join(folder, 'report.xml')
  // Functions, because a file name may hold `$&`, which replaceAll would expand.
  const line = command.replaceAll('{tests}', () => tests.map((t) => quote(t)).join(' ')).replaceAll('{report}', () => quote(reportFile))
  try {
    return await new Promise<Run>((done, fail) => {
      const child = spawn(line, { cwd, shell: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] })
      if (child.pid) running.add(child.pid)
      let tail = ''
      let timedOut = false
      const keep = (text: Buffer) => { tail = (tail + text.toString()).slice(-TAIL) }
      child.stdout.on('data', keep)
      child.stderr.on('data', keep)
      const clock = setTimeout(() => { timedOut = true; stop(child.pid!) }, timeoutMs)
      child.on('error', fail)
      child.on('close', (code) => {
        clearTimeout(clock)
        running.delete(child.pid!)
        let report: Report | undefined
        try { report = readReport(readFileSync(reportFile, 'utf8')) } catch { /* the command wrote none */ }
        done({ ok: code === 0 && !timedOut, timedOut, tail, ...(report && { report }) })
      })
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
