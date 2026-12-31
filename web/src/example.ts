/** A real bug as the page shows it. `study/page.ts` cuts it from the commit. */
type Words = Record<'en' | 'es', string>
export interface Example {
  id: string
  library: string
  url: string
  file: string
  /** Each line with what the fix did to it: kept it, took it out or added it. */
  code: ['=' | '-' | '+', string][]
  test: { by: 'people' | 'model'; file: string; code: string }
  /** What the test runner said without the fix. Nothing when the test passed anyway. */
  said: string
  /** What went wrong for the people who used the library, and why the test notices it or not. */
  bug: Words
  why: Words
}
