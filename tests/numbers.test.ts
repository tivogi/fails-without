import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { build } from '../study/report.ts'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const results = JSON.parse(read('study/results.json')) as ReturnType<typeof build>

it('the results come from the answers, and building them again changes nothing', () => {
  expect(JSON.parse(JSON.stringify(build()))).toEqual(results)
})

it('the page shows the last results', () => {
  expect(JSON.parse(read('web/src/data.json')).results).toEqual(results)
})

it('the README says the numbers of the results', () => {
  const { pool, comments } = results.people
  const readme = read('README.md').replace(/\s+/g, ' ')
  const n = (x: number | undefined) => x!.toLocaleString('en')
  for (const sentence of [
    `Of ${n(pool.fixes)} fixes, ${n(pool.decided)} gave a clear answer, and in ${n((pool as Record<string, unknown>).catches as number)} the test fails without the fix.`,
    `That happens in ${n(comments.withComment)} of ${n(comments.fixes)}.`,
    `We read ${n(comments.read)} of them, drawn at random: ${n(comments.says)} say`,
    `to ${n(pool.fixes)} fixes of 17 well-known libraries`,
  ]) expect(readme).toContain(sentence)
})
