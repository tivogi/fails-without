/**
 * A real bug on the table: the code with its fix, and the test that came with it. The fix is a piece that comes out.
 * The answer is the one that the test runner gave in the study, and nothing runs here.
 */
import type { Example } from './example.ts'
import type { Copy } from './copy.ts'
import { h } from './html.ts'

export interface Bench {
  element: HTMLElement
  /** Leaves the fix in its place, or takes it out. */
  set(fixed: boolean): void
  /** Says who wrote the test, if it was kept quiet. */
  sign(): void
}

/** `middle` goes between the code and the test, where the eye passes from one to the other. */
export function bench(example: Example, t: Copy, middle: HTMLElement, signed = true): Bench {
  const rows = example.code.map(([what, text]) =>
    h('span', { class: `row ${what === '+' ? 'fix' : what === '-' ? 'old' : 'kept'}` }, h('span', {}, text || ' ')))
  const code = h('pre', { class: 'code', tabindex: '0', 'aria-label': t.codeOf(example.file) }, ...rows)
  const author = h('figcaption', {}, h('b', {}, t.theTest))
  const sign = () => author.replaceChildren(h('b', {}, example.test.by === 'model' ? t.byModel : t.byPeople), ' ', h('span', {}, example.test.file))
  if (signed) sign()
  const result = h('p', { class: 'result', role: 'status' })
  const element = h('div', { class: 'bench' },
    h('figure', { class: 'sheet source' },
      h('figcaption', {}, h('b', {}, example.library), ' ', h('span', {}, example.file)),
      code),
    middle,
    h('figure', { class: 'sheet test' },
      author,
      result,
      h('pre', { class: 'code', tabindex: '0', 'aria-label': t.theTest }, example.test.code)))

  const set = (fixed: boolean): void => {
    element.dataset.fix = fixed ? 'in' : 'out'
    const passes = fixed || !example.said
    element.dataset.test = passes ? 'passes' : 'fails'
    result.replaceChildren(h('strong', {}, passes ? t.passes : t.fails), ' ', fixed ? t.withFix : passes ? t.withoutFixPasses : example.said)
  }
  set(true)
  return { element, set, sign }
}
