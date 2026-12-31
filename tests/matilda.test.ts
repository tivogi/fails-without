import { describe, expect, it } from 'vitest'
import { NoService, read } from '../study/lib/matilda.ts'

describe('the answer of Matilda Code', () => {
  const start = { type: 'system', tools: ['structured_output'], model: 'matilda-code-1.0', matilda_code_version: '1.0.11' }
  const text = (...events: object[]) => JSON.stringify(events)
  it('is read with what it cost', () => {
    expect(read(text(start, { type: 'result', usage: { total_tokens: 16495 }, structured_result: { bug: true } }))).toEqual({ model: 'matilda-code-1.0 in Matilda Code 1.0.11', tokens: 16495, answer: { bug: true } })
  })
  it('counts as no answer when it worked and did not finish', () => {
    expect(read(text(start, { type: 'result', is_error: true, usage: { total_tokens: 900 }, error: { message: 'Run aborted: tool-call budget of 0 exceeded' } }))).toEqual({ model: expect.any(String), tokens: 900 })
  })
  it.each([
    ['no session', text({ type: 'result', is_error: true, usage: { total_tokens: 0 }, error: { message: 'Not signed in to Matilda.' } })],
    ['no quota', text(start, { type: 'result', is_error: true, usage: { total_tokens: 0 }, error: { message: 'Quota exhausted' } })],
    ['nothing', ''],
  ])('is not written down without a service: %s', (_, output) => expect(() => read(output)).toThrow(NoService))
  it('is not accepted from a session that could use tools', () => {
    expect(() => read(text({ ...start, tools: ['structured_output', 'web_search'] }, { type: 'result', structured_result: {} }))).toThrow('web_search')
  })
})
