/** A real bug as the page shows it. `study/page.ts` cuts it from the commit. */
/** What a change did to each line: kept it, took it out or added it. */
export type Rows = ['=' | '-' | '+', string][]
type Words = Record<'en' | 'es', string>
export interface Example {
  id: string
  library: string
  url: string
  file: string
  code: Rows
  test: { by: 'people' | 'model'; file: string; code: string }
  /** What the test runner said without the fix. Nothing when the test passed anyway. */
  said: string
  /** What went wrong for the people who used the library, and why the test notices it or not. */
  bug: Words
  why: Words
}

export type Said = 'proved' | 'fails-in-both' | 'does-not-fail' | 'does-not-load' | 'changes-its-mind' | 'found nothing' | 'no answer'
export type Form = 'natural' | 'reversed' | 'clean'
/** What the model said about one change, and what running its test said. `later`: that test passes in the last version of the library. */
export interface Reply { said: Said; what: string; tries: number; later?: true }
/** One bug of the exam. `clean` is only asked for some. */
export interface Asked { id: string; library: string; title: string; origin: string; fix: string; forms: { natural: Reply; reversed: Reply; clean?: Reply } }

/** One bug in its two forms: the change that brought it, and its fix undone. */
export interface Twice {
  library: string
  file: string
  natural: { url: string; date: string; rows: Rows }
  reversed: { url: string; date: string; rows: Rows }
  /** The line with the bug, which is in both. */
  line: string
}
