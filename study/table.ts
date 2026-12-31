/**
 * Writes every bug of the exam, one by one, with what the model said about it.
 *   node study/table.ts        writes docs/RESULTS.md, from the same data as the page
 */
import { readFileSync, writeFileSync } from 'node:fs'
import type { Asked, Reply, Said } from '../web/src/example.ts'

const SAID: Record<Said, string> = {
  proved: 'Proved', 'fails-in-both': 'Fails in both', 'does-not-fail': 'Does not fail', 'does-not-load': 'Does not load',
  'changes-its-mind': 'Changes its mind', 'found nothing': 'Found nothing', 'no answer': 'No answer',
}
/** What the model wrote goes inside a table, so it cannot bring its own rows, links or tags. */
const plain = (text: string) => text.replace(/\s+/g, ' ').replace(/[\\|<>[\]*_`]/g, (c) => `\\${c}`)
const short = ({ said, tries }: Reply) => `${SAID[said]}${tries === 2 ? ' (2nd try)' : ''}`

export function table(asked: Asked[], notes: Record<string, string>): string {
  const rows = asked.map(({ library, title, origin, fix, forms: { natural, reversed, clean } }) =>
    `| ${library}: [${plain(title)}](${fix}) | [${short(natural)}](${origin}) | ${short(reversed)} | ${clean ? short(clean) : ''} |`)
  const words = asked.flatMap(({ id, library, title, forms }) => {
    const said = (['natural', 'reversed', 'clean'] as const).flatMap((form) => {
      const reply = forms[form]
      const note = notes[`${id}|${form}`]
      return reply?.what ? [`- **${form}, ${short(reply).toLowerCase()}.** ${plain(reply.what)}${reply.later ? ' *Its test passes in the last version of the library: the project ended up changing that too.*' : ''}${note ? ` *Read afterwards: ${note}*` : ''}`] : []
    })
    return said.length ? [`### ${library}: ${plain(title)}\n\n\`${id}\`\n\n${said.join('\n')}`] : []
  })
  return `# Every bug of the exam

This page is written by \`study/table.ts\`. What each word means is in [the method](METHOD.md). The whole answers, with their tests, are in \`study/data/journal.jsonl\`, and what the tests printed is in \`study/data/proofs.jsonl\`.

To repeat one: \`node study/ask.ts exam\` asks again the ones that are missing from the journal, and the *prove* step of \`.github/workflows/study.yml\` runs their tests.

| Bug, by its fix | As it arrived | Fix undone | Bug corrected |
|---|---|---|---|
${rows.join('\n')}

## What the model said

${words.join('\n\n')}
`
}

if (import.meta.main) {
  const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
  writeFileSync(new URL('../docs/RESULTS.md', import.meta.url), table((json('../web/src/data.json') as { asked: Asked[] }).asked, json('./data/notes.json') as Record<string, string>))
}
