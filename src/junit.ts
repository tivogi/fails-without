/**
 * JUnit XML is the one report that almost every test runner can write: vitest, jest, pytest, ctest, gotestsum.
 * Only four facts are read from it, so this looks for test cases and never builds a tree.
 */
export type Outcome = 'passed' | 'failed' | 'error' | 'skipped'
export interface Case {
  outcome: Outcome
  /** What the runner says it was: `AssertionError`, `TypeError`… Empty when it does not say. */
  type: string
  message: string
}
export type Report = Map<string, Case>

const NAMED: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }
const plain = (text: string): string =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex?: string, dec?: string, name?: string) =>
    name ? (NAMED[name] ?? all) : String.fromCodePoint(parseInt(hex ?? dec!, hex ? 16 : 10)))

const attribute = (tag: string, name: string): string => {
  const found = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag)
  return plain(found?.[1] ?? found?.[2] ?? '')
}

/** Text inside CDATA can hold anything, also something that looks like a tag. */
const withoutText = (xml: string): string => xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->/g, '')

export function readReport(xml: string): Report {
  const report: Report = new Map()
  const cases = withoutText(xml).matchAll(/<testcase\b((?:[^>"']|"[^"]*"|'[^']*')*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)
  for (const [, tag = '', inside = ''] of cases) {
    const bad = /<(failure|error|skipped)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/.exec(inside)
    const outcome: Outcome = !bad ? 'passed' : bad[1] === 'failure' ? 'failed' : (bad[1] as 'error' | 'skipped')
    const name = [attribute(tag, 'classname'), attribute(tag, 'name')].filter(Boolean).join(' > ')
    const before = report.get(name)
    // The same name twice, as in a table of cases: one that fails is enough.
    if (!before || before.outcome === 'passed' || before.outcome === 'skipped') report.set(name, { outcome, type: attribute(bad?.[2] ?? '', 'type'), message: attribute(bad?.[2] ?? '', 'message') })
  }
  return report
}
