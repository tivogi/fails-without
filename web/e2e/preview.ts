/** The picture that other pages show when somebody links to this one: `node e2e/preview.ts`, after `npm run build`. */
import { fileURLToPath } from 'node:url'
import { open } from './open.ts'

const { home, browser, close } = await open(5212)
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true })
await page.goto(`${home}?l=en`)
await page.evaluate(() => document.fonts.ready)
await page.click('.opening .main')
await page.addStyleTag({ content: '.top button, .top a, .opening .main { display: none } .opening { padding-block: 2.5rem } main > :not(.opening), .words > p:not(.lead), footer { display: none }' })
await page.waitForTimeout(400)
await page.screenshot({ path: fileURLToPath(new URL('../public/preview.png', import.meta.url)) })
await close()
