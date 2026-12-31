/**
 * Every answer of the model goes to the end of a file as soon as it arrives, and nothing is ever rewritten.
 * If the computer turns off, the next run reads the file and continues where it was, without paying twice.
 */
import { appendFileSync, closeSync, existsSync, fsyncSync, openSync, readFileSync } from 'node:fs'

export class Journal<Entry extends { key: string }> {
  readonly #path: string
  readonly #entries = new Map<string, Entry>()

  constructor(path: string) {
    this.#path = path
    if (!existsSync(path)) return
    const text = readFileSync(path, 'utf8')
    for (const line of text.split('\n')) {
      if (!line) continue
      // The last line can be half written. It is as if that answer had never arrived.
      try { const entry = JSON.parse(line) as Entry; this.#entries.set(entry.key, entry) } catch { continue }
    }
    if (text && !text.endsWith('\n')) appendFileSync(path, '\n')
  }

  get(key: string): Entry | undefined { return this.#entries.get(key) }
  all(): Entry[] { return [...this.#entries.values()] }

  add(entry: Entry): void {
    if (this.#entries.has(entry.key)) throw new Error(`${entry.key} already has an answer`)
    const file = openSync(this.#path, 'a')
    try { appendFileSync(file, JSON.stringify(entry) + '\n'); fsyncSync(file) } finally { closeSync(file) }
    this.#entries.set(entry.key, entry)
  }
}
