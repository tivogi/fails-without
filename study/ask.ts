import type { Form } from './cases.ts'

export interface Answered {
  /** `case|form|attempt` */
  key: string
  case: string
  form: Form
  attempt: 1 | 2
  testPath: string
  tokens: number
  /** Missing when it did not answer in the shape that was asked for. */
  answer?: { bug: boolean; where: string; what: string; test: string }
}
