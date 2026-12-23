import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const errors = []
async function check(width, height) {
  const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 900 })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(0, 400))
  })
  p.setDefaultTimeout(9000)
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const click = (name) => (width < 900 ? btn(name).tap() : btn(name).click())
  const shot = async (name) => {
    if (process.env.SHOTS)
      await p.screenshot({ path: '/tmp/world' + width + name + '.jpg', quality: 93 })
  }
  await p.goto(process.env.BASE_URL || 'http://localhost:5173')
  await p.waitForTimeout(1600)
  await shot('start')
  await click('Select Seminyak')
  await btn('Enter Seminyak').waitFor()
  await click('Zoom to Philippines')
  await click('Select Cloud 9')
  await click('All spots')
  await btn('Enter Cloud 9').waitFor()
  if (width > 900) {
    await click('Collapse panel')
    await p.waitForTimeout(300)
    await shot('wide')
    await click('Discover')
    await click('Countries')
    await click('Indonesia')
    await btn('Enter Seminyak').waitFor()
    await click('All spots')
  } else {
    await click('Browse surf spots')
    await p.locator('.spot-choice').nth(1).tap()
    await btn('Enter Seminyak').waitFor()
  }
  await click('Zoom in')
  await click('Zoom out')
  await click('Show all spots')
  await click('Google Maps')
  await p.frameLocator('iframe').locator('canvas,img').first().waitFor({ state: 'attached' })
  await p.waitForTimeout(2500)
  await shot('map')
  await click('Select Seminyak')
  await btn('Enter Seminyak').waitFor()
  await click('Zoom to Seminyak')
  await p.waitForTimeout(850)
  await click('All spots')
  await click('Select Cloud 9')
  await click('Globe')
  await click('Select Seminyak')
  await click('Enter Seminyak')
  await click('Skip flyover')
  await p.getByText('Bali, Indonesia').waitFor()
  console.log(width, 'passed')
  await p.close()
}
try {
  await Promise.all([check(1366, 820), check(390, 844), check(844, 390)])
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
