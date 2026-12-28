import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { collect } from '../api/gameplay.js'
import { summarize } from './gameplay-report.mjs'

// Serve the production build entirely from disk through Playwright.
// No requests reach the production site or storage.
import { join } from 'node:path'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(18000)
  const errors = []
  const batches = []
  page.on('pageerror', (e) => errors.push(e.message))
  const origin = 'https://geoswell.vercel.app'
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin || url.pathname.startsWith('/_vercel/')) return route.abort()
    if (url.pathname === '/api/gameplay') {
      const response = await collect(
        new Request(req.url(), {
          method: req.method(),
          headers: await req.allHeaders(),
          body: req.postData(),
        }),
        (_, body) => batches.push(JSON.parse(body)),
      )
      if (response.status !== 204) errors.push('Gameplay returned ' + response.status)
      return route.fulfill({ status: response.status })
    }
    return route.fulfill({ path: join('dist', url.pathname === '/' ? 'index.html' : url.pathname) })
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { value: false })
    localStorage.setItem('geoswell.firstSurfDay', '2020-01-01')
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const checkpoint = async () => {
    const posted = page.waitForResponse((r) => r.url() === origin + '/api/gameplay')
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
    assert.equal((await posted).status(), 204)
  }
  await page.goto(origin + '/?spot=cloud9&mode=Free+Surf')
  await click('Surf now')
  await page.keyboard.down('Space')
  await page.locator('.barrel-cue').waitFor()
  await page.keyboard.up('Space')
  await click('Pause')
  await checkpoint()
  await click('Continue')
  await page.keyboard.press('r')
  await click('Pause')
  await click('Back to Cloud 9')
  await click('How to play')
  await page.getByRole('heading', { name: 'Paddle toward the wave' }).waitFor()
  await checkpoint()
  const report = summarize(batches)
  assert.equal(report.surf.sessions, 1)
  assert.equal(report.surf.attempts, 2)
  assert.equal(report.surf.takeoffs, 1)
  assert.equal(report.surf.retries, 1)
  assert.equal(report.modes['Free Surf'].attempts, 2)
  assert.equal(report.lessons.starts, 1)
  assert.equal(report.returningSessions, 1)
  assert.deepEqual(errors, [])
  console.log('Gameplay collection passed in Chrome', report.surf)
} finally {
  await browser.close()
}
