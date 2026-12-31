import '@fontsource-variable/red-hat-display/wght.css'
import '@fontsource-variable/red-hat-text/wght.css'
import '@fontsource-variable/red-hat-mono/wght.css'
import './styles.css'
import type { Asked, Example, Twice } from './example.ts'
import { bench } from './bench.ts'
import { COPY, type Language } from './copy.ts'
import data from './data.json'
import { exam } from './exam.ts'
import { h } from './html.ts'
import { rounds } from './rounds.ts'
import { people, use } from './sections.ts'
import { twice } from './twice.ts'

const REPO = 'https://github.com/tivogi/fails-without'
const asked = new URLSearchParams(location.search).get('l')
let language: Language = asked === 'es' || asked === 'en' ? asked : navigator.language.startsWith('es') ? 'es' : 'en'
const examples = data.examples as Example[]
/** The exam is shown when there are results. */
const bugs = data.asked as Asked[]

function render(): void {
  const t = COPY[language]
  const n = (value: number) => value.toLocaleString(language === 'es' ? 'es-AR' : 'en-US')
  document.documentElement.lang = language
  document.title = `fails-without. ${t.title}`

  const button = h('button', { class: 'main', type: 'button', click: () => {
    const out = first.element.dataset.fix === 'in'
    first.set(!out)
    button.textContent = out ? t.putBack : t.takeOut
  } }, t.takeOut)
  const first = bench(examples[0]!, t, button)

  document.querySelector('#page')!.replaceChildren(
    h('header', { class: 'top' },
      h('span', { class: 'name' }, 'fails-without'),
      h('a', { href: REPO }, t.source),
      h('button', { type: 'button', class: 'plain', lang: language === 'es' ? 'en' : 'es', click: () => { language = language === 'es' ? 'en' : 'es'; history.replaceState(null, '', `?l=${language}`); render() } }, t.other)),
    h('main', {},
      h('section', { class: 'opening' },
        h('div', { class: 'words' },
          h('h1', {}, t.title),
          h('p', { class: 'lead' }, t.lead(n(data.results.people.pool.fixes), 17)),
          h('p', {}, t.hero)),
        first.element),
      twice(data.twice as Twice, data.results.people.comments, t, language, n),
      bugs.length > 0 && exam(bugs, data.results.exam, t, n),
      people(data.results.people.pool, t, n),
      rounds(examples.slice(1), t, language, n),
      use(t)),
    h('footer', {}, t.foot))
}
render()
