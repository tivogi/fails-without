/** One bug as it arrived and as exams make it. The same line is in both, and the reader can look for it first. */
import type { Copy, Language } from './copy.ts'
import type { Rows, Twice } from './example.ts'
import { h } from './html.ts'

export function twice(bug: Twice, comments: { fixes: number; withComment: number; read: number; says: number }, t: Copy, language: Language, n: (value: number) => string): HTMLElement {
  const when = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString(language === 'es' ? 'es-AR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })
  const sheet = (form: 'natural' | 'reversed', title: string, note: string): HTMLElement => {
    const { rows, url, date }: { rows: Rows; url: string; date: string } = bug[form]
    return h('figure', { class: `sheet diff ${form}` },
      h('figcaption', {}, h('b', {}, title), ' ', h('a', { href: url }, `${bug.library}, ${when(date)}`), h('span', { class: 'note' }, note)),
      h('pre', { class: 'code', tabindex: '0', 'aria-label': title }, ...rows.map(([what, text]) =>
        h('span', { class: `line ${what === '+' ? 'added' : what === '-' ? 'gone' : 'same'}${what === '+' && text.trim() === bug.line ? ' culprit' : ''}` }, `${what === '=' ? ' ' : what} ${text}\n`))))
  }
  const section = h('section', { class: 'twice', 'data-shown': 'no' })
  const button = h('button', { class: 'main', type: 'button', 'aria-pressed': 'false', click: () => {
    const shown = section.dataset.shown === 'no'
    section.dataset.shown = shown ? 'yes' : 'no'
    button.setAttribute('aria-pressed', String(shown))
    button.textContent = shown ? t.hideBug : t.showBug
  } }, t.showBug)
  const lines = (rows: Rows) => n(rows.filter(([what]) => what !== '=').length)
  section.append(
    h('div', { class: 'words' }, h('h2', {}, t.twiceTitle), h('p', { class: 'measure' }, t.twice), button),
    h('div', { class: 'pair' },
      sheet('natural', t.natural, t.naturalNote(lines(bug.natural.rows))),
      h('div', { class: 'made' },
        sheet('reversed', t.reversed, t.reversedNote(lines(bug.reversed.rows))),
        h('h3', {}, t.commentsTitle(n(comments.withComment), n(comments.fixes))),
        h('p', {}, t.comments(n(comments.says), n(comments.read))))))
  return section
}
