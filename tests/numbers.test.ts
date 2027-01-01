import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { build } from '../study/report.ts'
import { written } from '../study/table.ts'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const results = JSON.parse(read('study/results.json')) as ReturnType<typeof build>

it('the results come from the answers, and building them again changes nothing', () => {
  expect(JSON.parse(JSON.stringify(build()))).toEqual(results)
})

it('the page shows the last results', () => {
  expect(JSON.parse(read('web/src/data.json')).results).toEqual(results)
})

it('the README says the numbers of the results', () => {
  const { people: { pool, comments }, exam } = results
  const { natural, reversed } = exam.all as Record<'natural' | 'reversed', Record<string, number>>
  const sum = (form: Record<string, number>, ...said: string[]) => said.reduce((all, one) => all + (form[one] ?? 0), 0)
  const row = (...said: string[]) => `${sum(natural, ...said)} | ${sum(reversed, ...said)} |`
  const readme = read('README.md').replace(/\s+/g, ' ')
  const n = (x: number | undefined) => x!.toLocaleString('en')
  for (const sentence of [
    `Of ${n(pool.fixes)} fixes, ${n(pool.decided)} gave a clear answer, and in ${n((pool as Record<string, unknown>).catches as number)} the test fails without the fix.`,
    `That happens in ${n(comments.withComment)} of ${n(comments.fixes)}.`,
    `We read ${n(comments.read)} of them, drawn at random: ${n(comments.says)} say`,
    `to ${n(pool.fixes)} fixes of 17 well-known libraries`,
    `proved ${natural.proved} of ${exam.all.bugs} real bugs as they arrived, and ${reversed.proved} of the same ${exam.all.bugs} when`,
    `| Proved the bug | **${natural.proved}** | **${reversed.proved}** |`,
    `| Its test fails in the corrected version too | ${row('fails-in-both')}`,
    `| Its test does not fail, or does not start | ${row('does-not-fail', 'does-not-load')}`,
    `| Found nothing | ${row('found nothing')}`,
    `and ${exam.all.onlyReversed} were proved only with the fix undone. At the first try it was ${exam.first.natural} and ${exam.first.reversed}.`,
    `It is also shorter: ${exam.lines.reversed} lines in the middle one, against ${exam.lines.natural}.`,
    `in the ${exam.alike.bugs} bugs where the real change is at most twice as long, it proved ${sum(exam.alike.natural, 'proved')} and ${sum(exam.alike.reversed, 'proved')}.`,
    `${exam.somethingElse.natural!.ran + exam.somethingElse.clean!.ran} tests complain about something that was not in our list.`,
    `it still named one in ${exam.saidBug.clean} of ${Object.values(exam.clean).reduce((a, b) => a + b)} changes.`,
    `That took out ${exam.apart.bugs} of the 30, where the result was ${sum(exam.apart.natural, 'proved')} and ${sum(exam.apart.reversed, 'proved')}`,
    `${exam.withoutComment.bugs} of the ${exam.all.bugs} bugs have no comment like that, and there it proved ${sum(exam.withoutComment.natural, 'proved')} as they arrived and ${sum(exam.withoutComment.reversed, 'proved')} undone.`,
  ]) expect(readme).toContain(sentence)
})

it('the exam adds up: no bug is missing and none was proved only as it arrived', () => {
  const { all } = results.exam
  for (const form of [all.natural, all.reversed]) expect(Object.values(form).reduce((a, b) => a + b)).toBe(all.bugs)
  expect(all.onlyNatural).toBe(0)
  expect(results.exam.somethingElse.natural!.passes + results.exam.somethingElse.clean!.passes, 'the README says two').toBe(2)
})

it('the list of bugs is up to date', () => {
  expect(read('docs/RESULTS.md')).toBe(written())
})
