/**
 * Writes every bug that was asked, one by one, with what the model said about it.
 *   node study/table.ts        writes docs/RESULTS.md
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { answersOf } from './page.ts'
import type { Asked, Reply, Said } from '../web/src/example.ts'

const SAID: Record<Said, string> = {
  proved: 'Proved', 'fails-in-both': 'Fails in both', 'does-not-fail': 'Does not fail', 'does-not-load': 'Does not load',
  'changes-its-mind': 'Changes its mind', 'found nothing': 'Found nothing', 'no answer': 'No answer',
}
/** What the model wrote goes inside a table, so it cannot bring its own rows, links or tags. */
const plain = (text: string) => text.replace(/\s+/g, ' ').replace(/[\\|<>[\]*_`]/g, (c) => `\\${c}`)
const short = ({ said, tries }: Reply) => `${SAID[said]}${tries === 2 ? ' (2nd try)' : ''}`

const rows = (asked: Asked[]) => `| Bug, by its fix | As it arrived | Fix undone | Bug corrected |
|---|---|---|---|
${asked.map(({ library, title, origin, fix, forms: { natural, reversed, clean } }) =>
  `| ${library}: [${plain(title)}](${fix}) | [${short(natural)}](${origin}) | ${short(reversed)} | ${clean ? short(clean) : ''} |`).join('\n')}`

const words = (asked: Asked[], notes: Record<string, string>) => asked.flatMap(({ id, library, title, forms }) => {
  const said = (['natural', 'reversed', 'clean'] as const).flatMap((form) => {
    const reply = forms[form]
    const note = notes[`${id}|${form}`]
    const more = [reply?.later && 'Its test passes in the last version of the library: the project ended up changing that too.', note && `Read afterwards: ${note}`].filter(Boolean)
    return reply?.what ? [`- **${form}, ${short(reply).toLowerCase()}.** ${plain(reply.what)}${more.map((m) => ` *${m}*`).join('')}`] : []
  })
  return said.length ? [`### ${library}: ${plain(title)}\n\n\`${id}\`\n\n${said.join('\n')}`] : []
}).join('\n\n')

export const table = (exam: Asked[], apart: Asked[], notes: Record<string, string>): string => `# Every bug, one by one

This page is written by \`study/table.ts\`. What each word means is in [the method](METHOD.md). The whole answers, with their tests, are in \`study/data/journal.jsonl\`, and what the tests printed is in \`study/data/proofs.jsonl\`. What says *read afterwards* was written by an AI that looked at the code.

To repeat one: \`node study/ask.ts exam\` asks again the ones that are missing from the journal, and the *prove* step of \`.github/workflows/study.yml\` runs their tests.

## The exam

${rows(exam)}

## Out of the exam

These were asked first and do not count. Nothing proves that the change in the second column brought the bug: in at least six of them it was there before. [What happened](METHOD.md#the-review-and-a-second-list-of-bugs).

${rows(apart)}

## What the model said in the exam

${words(exam, notes)}

## What it said in the others

${words(apart, notes)}
`

export const written = (): string => table(answersOf('exam'), answersOf('apart'), JSON.parse(readFileSync(new URL('./data/notes.json', import.meta.url), 'utf8')) as Record<string, string>)

if (import.meta.main) writeFileSync(new URL('../docs/RESULTS.md', import.meta.url), written())
