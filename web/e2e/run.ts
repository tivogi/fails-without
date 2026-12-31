/** The built page in a real browser. `npm run e2e`, after `npm run build`. CHROMIUM can point to the browser. */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { BrowserContextOptions, Page } from 'playwright-core'
import data from '../src/data.json' with { type: 'json' }
import { open } from './open.ts'

const { home, browser, close } = await open(5212)
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }

async function visit(language: 'en' | 'es', options: BrowserContextOptions = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', ...options })
  context.setDefaultTimeout(8000)
  const page = await context.newPage()
  const strange: string[] = []
  context.on('request', (r) => { if (r.method() !== 'GET' || !r.url().startsWith(home)) strange.push(`${r.method()} ${r.url()}`) })
  page.on('pageerror', (e) => strange.push(String(e)))
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) strange.push(m.text()) })
  await page.goto(`${home}?l=${language}`)
  await page.evaluate(() => document.fonts.ready)
  return { page, strange }
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const both = <T>(what: (language: 'en' | 'es') => Promise<T>) => Promise.all([what('en'), what('es')])

const checks: Record<string, () => Promise<unknown>> = {
  'the fix comes out and goes back, and the test answers what it answered in the study': () => both(async (language) => {
    const { page, strange } = await visit(language)
    const bench = page.locator('.bench').first()
    const shown = async () => ({ result: await bench.locator('.result').innerText(), fix: await bench.locator('.fix > span').first().evaluate((e) => e.getBoundingClientRect().height > 5) })
    const before = await shown()
    assert.ok(before.fix)
    await bench.locator('button').click()
    const out = await shown()
    assert.ok(!out.fix && out.result.includes(data.examples[0]!.said), out.result)
    await bench.locator('button').press('Enter')
    assert.deepEqual(await shown(), before)
    assert.deepEqual(strange, [])
  }),

  'the bug shows itself in both forms, once in each': () => both(async (language) => {
    const { page } = await visit(language)
    const dark = () => page.locator('.diff .line').evaluateAll((all) => all.filter((e) => getComputedStyle(e).color === 'rgb(255, 255, 255)').map((e) => e.textContent!.slice(1).trim()))
    assert.deepEqual(await dark(), [])
    await page.click('.twice .main')
    assert.deepEqual(await dark(), [data.twice.line, data.twice.line])
  }),

  'every bug of the exam tells what the model said, and the table adds up': () => both(async (language) => {
    const { page, strange } = await visit(language)
    const columns = page.locator('.both')
    assert.equal(await columns.count(), data.asked.length)
    const seen = new Set<string>()
    for (let i = 0; i < data.asked.length; i++) {
      await columns.nth(i).click()
      assert.equal(await page.locator('.both[aria-pressed=true]').count(), 1)
      seen.add(await page.locator('.detail .bug a').getAttribute('href') ?? '')
    }
    assert.deepEqual([...seen].sort(), data.asked.map((a) => a.fix).sort())
    const sums = await page.locator('.exam tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td')].map((c) => Number(c.textContent))).reduce((a, b) => a.map((x, i) => x + b[i]!)))
    assert.deepEqual(sums, [data.asked.length, data.asked.length, data.asked.filter((a) => 'clean' in a.forms).length])
    assert.deepEqual(strange, [])
  }),

  'somebody who always answers right ends with all of them, from the keyboard': () => both(async (language) => {
    const { page, strange } = await visit(language)
    const rounds = data.examples.slice(1)
    await page.locator('.ask button').first().focus()
    for (const { said, why } of rounds) {
      if (!said) await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      assert.ok((await page.locator('.verdict').innerText()).includes(why[language]))
      assert.equal(await page.locator('.rounds .bench').getAttribute('data-test'), said ? 'fails' : 'passes')
      await page.keyboard.press('Enter')
    }
    const total = String(rounds.length)
    assert.equal((await page.locator('.end h3').innerText()).split(total).length, 3)
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('.ask button').count(), 2)
    assert.deepEqual(strange, [])
  }),

  'every mark is a fix of the study': async () => {
    const { page } = await visit('en')
    const { decided, ...pool } = data.results.people.pool
    assert.equal(await page.locator('.field i').count(), decided)
    assert.equal(await page.locator('.field i.passed').count(), pool['passes-anyway'])
  },

  'the language changes everything, and stays in the address': async () => {
    const { page } = await visit('en')
    const english = await page.locator('h1').innerText()
    await page.click('.top .plain')
    assert.notEqual(await page.locator('h1').innerText(), english)
    assert.equal(await page.evaluate(() => document.documentElement.lang + location.search), 'es?l=es')
  },

  'nothing goes out of the screen, on any size': () => both((language) => Promise.all(
    [320, 390, 768, 1024, 1366, 1920].map(async (width) => {
      const { page } = await visit(language, { viewport: { width, height: 800 } })
      assert.equal(await sideways(page), 0, `${language} ${width}`)
    }))),

  'axe finds nothing, with the fix in and out': () => both(async (language) => {
    for (const options of [{}, PHONE]) {
      const { page } = await visit(language, { ...options, bypassCSP: true })
      await page.addScriptTag({ content: axe })
      for (let i = 0; i < 2; i++) {
        const found = await page.evaluate(async () => (await (window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run()).violations.map((v) => `${v.id}: ${v.nodes[0]!.html}`))
        assert.deepEqual(found, [])
        await page.locator('.bench button').first().click()
        await page.click('.twice .main')
        await page.locator('.ask button').first().click()
      }
    }
  }),
}

let failed = 0
await Promise.all(Object.entries(checks).map(async ([name, run]) => {
  try { await run(); console.log(`ok    ${name}`) } catch (error) { failed++; console.log(`FAIL  ${name}\n${String(error).slice(0, 900)}`) }
}))
await close()
process.exit(failed ? 1 : 0)
