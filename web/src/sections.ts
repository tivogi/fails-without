import type { Copy } from './copy.ts'
import { h } from './html.ts'

type Numbers = (value: number) => string

/** One mark for each fix. The few that did not go as expected are at the end, where they can be seen. */
export function people(pool: { decided: number; catches: number; 'passes-anyway': number; 'does-not-load': number }, t: Copy, n: Numbers): HTMLElement {
  const kinds = [['noticed', pool.catches], ['passed', pool['passes-anyway']], ['broken', pool['does-not-load']]] as const
  return h('section', { class: 'people' },
    h('h2', {}, t.peopleTitle(n(pool.catches), n(pool.decided))),
    h('p', { class: 'measure' }, t.people(n(pool.decided))),
    h('div', { class: 'field', 'aria-hidden': 'true' }, ...kinds.flatMap(([kind, count]) => Array.from({ length: count }, () => h('i', { class: kind })))),
    h('ul', { class: 'key' }, ...kinds.map(([kind, count]) => h('li', {}, h('i', { class: kind, 'aria-hidden': 'true' }), h('span', {}, t[kind](n(count)))))))
}

const ACTION = `- uses: actions/checkout@v7
  with: { fetch-depth: 0 }
- run: npm ci
- uses: tivogi/fails-without@v1
  with:
    test: npx vitest run --reporter=junit --outputFile={report} {tests}`

export const use = (t: Copy): HTMLElement =>
  h('section', { class: 'use' },
    h('div', { class: 'words' }, h('h2', {}, t.useTitle), h('p', {}, t.use)),
    h('div', { class: 'commands' },
      h('pre', { class: 'sheet code', tabindex: '0', 'aria-label': t.useTitle }, 'npx github:tivogi/fails-without --test "npm test"'),
      h('p', {}, t.useAction),
      h('pre', { class: 'sheet code', tabindex: '0', 'aria-label': t.useAction }, ACTION)))
