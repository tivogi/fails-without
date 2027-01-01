/** Every bug of the exam is a column: above, how it arrived; below, its fix undone. Touch one and read what the model said. */
import type { Copy } from './copy.ts'
import type { Asked, Form, Reply, Said } from './example.ts'
import { h } from './html.ts'

const ORDER: Said[] = ['proved', 'fails-in-both', 'changes-its-mind', 'does-not-fail', 'does-not-load', 'no answer', 'found nothing']
/** The four things that a reader has to tell apart. The rest is in the words. */
const LOOK: Record<Said, string> = { proved: 'proved', 'fails-in-both': 'other', 'changes-its-mind': 'other', 'does-not-fail': 'failed', 'does-not-load': 'failed', 'no answer': 'none', 'found nothing': 'none' }

const count = (all: Asked[], form: Form, said: Said) => all.filter((a) => a.forms[form]?.said === said).length
const rank = ({ forms: { natural, reversed } }: Asked): number =>
  (natural.said === 'proved' ? 0 : 200) + (reversed.said === 'proved' ? 0 : 100) + ORDER.indexOf(natural.said) * 10 + ORDER.indexOf(reversed.said)

export interface Totals { lines: { natural: number; reversed: number }; alike: { bugs: number; natural: Partial<Record<Said, number>>; reversed: Partial<Record<Said, number>> } }

export function exam(all: Asked[], { lines, alike }: Totals, t: Copy, n: (value: number) => string): HTMLElement {
  const sorted = [...all].sort((a, b) => rank(a) - rank(b))
  const total = n(all.length)
  const mark = (said: Said) => h('i', { class: LOOK[said], 'aria-hidden': 'true' })

  const reply = (title: string, url: string, { said, what, tries, later }: Reply) => h('div', {},
    h('h3', { class: 'kind' }, mark(said), title), h('p', {}, h('strong', {}, t.said[said]), tries === 2 && ` ${t.second}`, ' ', h('a', { href: url }, t.seeChange)), what && h('blockquote', { lang: 'en' }, ...what.split('`').map((piece, i) => (i % 2 ? h('code', {}, piece) : piece))), later && h('p', {}, t.later))
  const detail = h('div', { class: 'detail', 'aria-live': 'polite' })
  const buttons = sorted.map((one) => h('button', {
    type: 'button', class: 'both', 'aria-pressed': 'false', title: `${one.library}: ${one.title}`,
    'aria-label': `${one.library}: ${one.title}. ${t.natural}: ${t.said[one.forms.natural.said]} ${t.reversed}: ${t.said[one.forms.reversed.said]}`,
    click: () => show(one),
  }, mark(one.forms.natural.said), mark(one.forms.reversed.said)))
  const show = (one: Asked): void => {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(sorted[i] === one)))
    detail.replaceChildren(
      h('p', { class: 'bug' }, h('strong', {}, one.library), ' ', h('span', { lang: 'en' }, one.title), ' ', h('a', { href: one.fix }, t.seeFix)),
      h('div', { class: 'pair' }, reply(t.natural, one.origin, one.forms.natural), reply(t.reversed, one.fix, one.forms.reversed)))
  }

  const clean = all.filter((a) => a.forms.clean)
  const others = all.flatMap(({ forms }) => [forms.natural, forms.clean]).filter((reply) => reply?.said === 'fails-in-both').map((reply) => reply!)
  const kinds = ORDER.filter((said) => count(all, 'natural', said) || count(all, 'reversed', said) || count(all, 'clean', said))
  const row = (said: Said) => h('tr', {}, h('th', { scope: 'row' }, h('span', { class: 'kind' }, mark(said), t.said[said])), ...(['natural', 'reversed', 'clean'] as const).map((form) => h('td', {}, n(count(all, form, said)))))
  const section = h('section', { class: 'exam' },
    h('div', { class: 'words' },
      h('h2', {}, t.examTitle(n(count(all, 'natural', 'proved')), n(count(all, 'reversed', 'proved')), total)),
      h('p', { class: 'measure' }, t.exam(total))),
    h('p', { class: 'sides' }, h('span', {}, t.above), h('span', {}, t.below)),
    h('div', { class: 'columns' }, ...buttons),
    detail,
    h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': t.table },
      h('table', {},
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t.table), h('th', { scope: 'col' }, t.natural), h('th', { scope: 'col' }, t.undone), h('th', { scope: 'col' }, t.clean(n(clean.length))))),
        h('tbody', {}, ...kinds.map(row)))),
    h('div', { class: 'words' },
      h('p', { class: 'measure' }, t.size(n(lines.natural), n(lines.reversed), n(alike.bugs), n(alike.natural.proved ?? 0), n(alike.reversed.proved ?? 0))),
      h('p', { class: 'measure' }, t.others(n(others.length), n(others.filter((reply) => reply.later).length))),
      h('p', { class: 'measure' }, t.examLimits)))
  // It starts with one where the model saw something that the project changed later.
  show(sorted.find((a) => a.forms.natural.later) ?? sorted[0]!)
  return section
}
