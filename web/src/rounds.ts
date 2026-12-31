/** The reader says what each test will do, and then the fix comes out and shows it. */
import { bench } from './bench.ts'
import type { Copy, Language } from './copy.ts'
import type { Example } from './example.ts'
import { h } from './html.ts'

export function rounds(examples: Example[], t: Copy, language: Language, n: (value: number) => string): HTMLElement {
  const total = examples.length
  const table = h('div', { class: 'table' })
  let right = 0

  const show = (i: number, focus: boolean): void => {
    const example = examples[i]!
    const middle = h('div', { class: 'ask' })
    const { element, set, sign } = bench(example, t, middle, false)
    const answer = (passes: boolean) => (): void => {
      const correct = passes === !example.said
      if (correct) right++
      set(false)
      sign()
      const last = i === total - 1
      const next = h('button', { class: 'main', type: 'button', click: () => (last ? end() : show(i + 1, true)) }, last ? t.finish : t.next)
      middle.replaceChildren(h('p', { class: 'verdict', role: 'status' }, h('strong', {}, correct ? t.right : t.wrong), ' ', example.why[language], ' ', h('a', { href: example.url }, t.seeFix)), next)
      next.focus({ preventScroll: true })
    }
    const fails = h('button', { class: 'main', type: 'button', click: answer(false) }, t.itFails)
    middle.append(fails, h('button', { class: 'main', type: 'button', click: answer(true) }, t.itPasses))
    table.replaceChildren(h('p', { class: 'bug' }, h('strong', {}, t.round(n(i + 1), n(total))), ' ', example.bug[language]), element)
    if (focus) fails.focus({ preventScroll: true })
  }
  const end = (): void => {
    const again = h('button', { class: 'main', type: 'button', click: () => { right = 0; show(0, true) } }, t.startAgain)
    table.replaceChildren(h('div', { class: 'end' }, h('h3', {}, t.score(n(right), n(total))), h('p', { class: 'measure' }, t.scoreMore), again))
    again.focus({ preventScroll: true })
  }
  show(0, false)
  return h('section', { class: 'rounds' }, h('h2', {}, t.roundsTitle), h('p', { class: 'measure' }, t.rounds(n(total))), table)
}
