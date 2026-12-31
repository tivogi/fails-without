import { expect, it } from 'vitest'
import { readReport } from '../src/junit.ts'
import { quote } from '../src/run.ts'

it('reads passed, failed, error and skipped, and is not fooled by text', () => {
  const xml = `<?xml version="1.0"?><testsuites><testsuite name="x">
    <testcase classname="a.test.ts" name="says &quot;hi&quot; &gt; &#x41;" time="0.1"/>
    <testcase classname="a.test.ts" name="breaks > here"><failure message="expected 1 > 2" type="AssertionError"><![CDATA[</testcase><testcase name="fake"/>]]></failure></testcase>
    <testcase name='does not load'><error type="SyntaxError"/></testcase>
    <testcase name="later"><skipped/></testcase>
    <testcase name="table"><failure/></testcase><testcase name="table"/>
  </testsuite></testsuites>`
  expect([...readReport(xml)]).toEqual([
    ['a.test.ts > says "hi" > A', { outcome: 'passed', type: '', message: '' }],
    ['a.test.ts > breaks > here', { outcome: 'failed', type: 'AssertionError', message: 'expected 1 > 2' }],
    ['does not load', { outcome: 'error', type: 'SyntaxError', message: '' }],
    ['later', { outcome: 'skipped', type: '', message: '' }],
    ['table', { outcome: 'failed', type: '', message: '' }],
  ])
})

it('quotes the name of a file for each shell', () => {
  expect(quote("it's $(x).ts", false)).toBe("'it'\\''s $(x).ts'")
  expect(quote('a b%PATH%.ts', true)).toBe('"a bPATH.ts"')
})
