/** Pictures of the built page, to look at it: `node e2e/look.ts out`, after `npm run build`. */
import { mkdirSync } from 'node:fs'
import { open } from './open.ts'

const out = process.argv[2] ?? 'e2e/out'
mkdirSync(out, { recursive: true })
const { home, browser, close } = await open(5211)
for (const [name, width, height] of [['wide', 1366, 900], ['phone', 390, 844]] as const) {
  for (const language of ['en', 'es']) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.goto(`${home}?l=${language}`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `${out}/${name}-${language}.png` })
    if (language === 'es') {
      await page.click('.twice .main')
      await page.locator('.twice').screenshot({ path: `${out}/${name}-twice.png` })
      await page.locator('.rounds').screenshot({ path: `${out}/${name}-round.png` })
      await page.click('.opening .main')
      await page.click('.ask .main')
      await page.waitForTimeout(500)
      await page.screenshot({ path: `${out}/${name}-out.png`, fullPage: true })
    }
    await page.close()
  }
}
await close()
