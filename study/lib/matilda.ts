/** One question to Matilda Code: a new session, in an empty folder, without tools. It only reads what it is sent. */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface Said<Answer> { model: string; tokens: number; answer?: Answer }
/** The service did not answer: no connection, no quota, no session. It is not an answer, so it is not written down. */
export class NoService extends Error {}

/** Matilda Code looks for files even when it may not use them, and stops there. Without tools it has nothing to call. */
const TOOLS = ['tool_search', 'tool_call', 'task_stop', 'task_detach', 'send_message', 'skill', 'list_directory', 'read_file', 'grep_search', 'glob', 'todo_write', 'get_goal', 'update_goal', 'exit_plan_mode', 'enter_plan_mode', 'enter_worktree', 'exit_worktree', 'web_fetch', 'web_search', 'symbol_search', 'cron_create', 'cron_list', 'cron_delete', 'agent', 'run_shell_command', 'monitor', 'edit', 'write_file', 'notebook_edit']
const ONLY = 'structured_output'

interface Event {
  type: string
  tools?: string[]
  model?: string
  matilda_code_version?: string
  is_error?: boolean
  error?: { message: string }
  usage?: { total_tokens?: number }
  structured_result?: unknown
}

export function read<Answer>(output: string): Said<Answer> {
  let events: Event[]
  try { events = JSON.parse(output) as Event[] } catch { throw new NoService(output.slice(0, 300) || 'It printed nothing') }
  const start = events.find((e) => e.type === 'system')
  const end = events.findLast((e) => e.type === 'result')
  if (!start || !end) throw new NoService(end?.error?.message ?? 'It ended without a result')
  const extra = start.tools?.filter((tool) => tool !== ONLY) ?? []
  if (extra.length) throw new Error(`It has tools that it should not have: ${extra.join(', ')}`)
  const said = { model: `${start.model} in Matilda Code ${start.matilda_code_version}`, tokens: end.usage?.total_tokens ?? 0 }
  if (end.structured_result) return { ...said, answer: end.structured_result as Answer }
  // It worked and did not get to an answer: that counts. If it never got to work, it does not.
  if (said.tokens && /budget|max|turns|structured/i.test(end.error?.message ?? '')) return said
  throw new NoService(end.error?.message ?? 'It ended without an answer')
}

/** `MATILDA` is the path of cli-entry.js, in the package @maincode-ai/matilda-code. */
export async function ask<Answer>(prompt: string, schema: object): Promise<Said<Answer>> {
  const cli = process.env.MATILDA
  if (!cli) throw new Error('Set MATILDA to the path of cli-entry.js')
  const empty = mkdtempSync(join(tmpdir(), 'fails-without-ask-'))
  try {
    const child = spawn(process.execPath, [cli, '--fresh', '--exclude-tools', ...TOOLS, '--max-tool-calls', '0', '--max-session-turns', '3', '--max-wall-time', '10m', '--json-schema', JSON.stringify(schema), '--output-format', 'json'], { cwd: empty, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    child.stdin.end(prompt)
    let output = ''
    child.stdout.setEncoding('utf8').on('data', (piece: string) => { output += piece })
    await new Promise((done, failed) => child.on('close', done).on('error', failed))
    return read(output)
  } finally { rmSync(empty, { recursive: true, force: true, maxRetries: 5 }) }
}
