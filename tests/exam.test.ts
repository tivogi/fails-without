import { describe, expect, it } from 'vitest'
import type { Run } from '../src/run.ts'
import { choose } from '../study/cases.ts'
import type { Fix } from '../study/collect.ts'
import type { Origin } from '../study/origins.ts'
import { prove } from '../study/prove.ts'

describe('what the test of the model proves', () => {
  const one = (cases: Record<string, 'passed' | 'failed'>): Run => ({
    ok: Object.keys(cases).length > 0 && Object.values(cases).every((c) => c === 'passed'), timedOut: false, tail: '',
    report: new Map(Object.entries(cases).map(([n, outcome]) => [n, { outcome, type: '', message: '' }])),
  })
  const twice = (cases: Parameters<typeof one>[0]) => [one(cases), one(cases)]
  const bad = twice({ 'f.test.ts > adds': 'failed' })
  const good = twice({ 'f.test.ts > adds': 'passed' })
  it.each([
    ['proved', bad, good],
    ['does-not-fail', good, good],
    ['fails-in-both', bad, bad],
    ['does-not-load', twice({ 'f.test.ts > f.test.ts': 'failed' }), good],
    ['does-not-load', twice({}), good],
    ['changes-its-mind', [bad[0]!, good[0]!], good],
    ['changes-its-mind', bad, [bad[0]!, good[0]!]],
    // Half of the file is right and the other half accuses the corrected version of something.
    ['fails-in-both', twice({ a: 'failed', b: 'failed' }), twice({ a: 'passed', b: 'failed' })],
  ] as const)('%s', (proof, reviewed, corrected) => expect(prove([...reviewed], [...corrected]).proof).toBe(proof))
})

describe('the choice of cases', () => {
  const origin = (library: string, n: number, from = n): Origin => ({
    library, fix: `${n}`.padStart(40, '0'), origin: `${from}`.padStart(40, 'a'), subject: '', date: '', kind: 'broke', witnesses: [], setup: { tools: 'now', tests: 'whole' }, source: ['src/a.ts'], lines: 1,
  })
  const all = [...Array(70)].map((_, i) => origin(`x/lib${i % 12}`, i))
  const fixes = new Map(all.map((o) => [o.fix, { sha: o.fix, source: ['src/a.ts'], tests: ['src/a.test.ts'] } as unknown as Fix]))
  const cases = choose(all, fixes)
  it('keeps the pilot apart from the exam', () => {
    expect([cases.filter((c) => c.pilot).length, cases.filter((c) => !c.pilot).length, cases.filter((c) => c.clean).length]).toEqual([10, 30, 10])
    expect(cases.some((c) => c.pilot && c.clean)).toBe(false)
  })
  it('puts the test of the model next to the one that noticed the bug', () => {
    const one = { ...all[0]!, witnesses: ['src/b.test.ts > b'] }
    const fix = { ...fixes.get(one.fix)!, tests: ['packages/z/src/a.test.ts', 'packages/z/src/b.test.ts'] }
    expect(choose([one], new Map([[one.fix, fix]]))[0]!.example).toBe('packages/z/src/b.test.ts')
  })
  it('does not depend on the order in which the origins arrive', () => expect(choose([...all].reverse(), fixes)).toEqual(cases))
  it('takes at most five of a library, and one of each change', () => {
    const many = [...Array(20)].map((_, i) => origin('x/one', i)).concat(origin('x/two', 30, 99), origin('x/two', 31, 99))
    const fixesOf = new Map(many.map((o) => [o.fix, fixes.get(all[0]!.fix)!]))
    expect(choose(many, fixesOf).map((c) => c.library)).toEqual(['x/one', 'x/one', 'x/one', 'x/one', 'x/one', 'x/two'])
  })
})
