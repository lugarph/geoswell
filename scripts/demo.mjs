import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const errors = []
async function check(width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch })
  page.setDefaultTimeout(18000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    if (errors.length < 3) console.log(e.message)
  })
  page.on('console', (e) => {
    if (e.type() === 'error' && e.text().includes('GL')) errors.push(e.text())
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => (touch ? button(name).tap() : button(name).click())
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/' + width + name + '.jpg', quality: 90 })
  }
  const wait = (ms) => page.waitForTimeout(ms)
  const heading = (title) => page.getByRole('heading', { name: title, exact: true }).waitFor()
  const cdp = touch ? await page.context().newCDPSession(page) : null
  let held = ''
  async function down(key) {
    held = key
    if (!touch) return page.keyboard.down(key)
    const action = key === 'Space'
    const rect = await page.locator(action ? '.paddle' : '.stick').boundingBox()
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    if (!action)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: x + (key === 'a' ? -27 : key === 's' ? 0 : 27), y: y + (key === 's' ? 27 : 0) },
        ],
      })
  }
  async function release() {
    if (!touch) return page.keyboard.up(held)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const base = process.env.BASE_URL || 'http://localhost:5173'
  const url = new URL(base)
  if (process.env.SPOT_ID) url.searchParams.set(width === 390 ? 'spot' : 'map', process.env.SPOT_ID)
  if (width === 390) url.searchParams.set('tutorial', '1')
  await page.goto(url.href)
  if (width !== 390) await click('How to play')
  await heading('Paddle toward the wave')
  await wait(700)
  await shot('paddle')
  await down('d')
  await wait(450)
  await release()
  await heading('Paddle toward the wave')
  assert.equal(await page.locator('.chapters').getAttribute('aria-valuenow'), '0')
  assert.equal(await page.locator('.chapters button').count(), 0)
  await click('Pause lesson')
  await heading('Lesson paused')
  await click('Resume lesson')
  await down('Space')
  await heading('Stand up')
  await wait(450)
  await heading('Stand up')
  await release()
  await heading('Carve down')
  await down('d')
  await wait(350)
  await release()
  await heading('Carve down')
  await shot('carve')
  await down('a')
  await page
    .getByText(touch ? /Let go of the stick/ : /Release A to finish/)
    .filter({ visible: true })
    .waitFor()
  await release()
  await heading('Turn back up')
  await down('d')
  await page
    .getByText(touch ? /Let go of the stick/ : /Release D to finish/)
    .filter({ visible: true })
    .waitFor()
  await release()
  await heading('Stall into the barrel')
  await down('s')
  await heading('Pump out of the barrel')
  await release()
  const stick = await page.locator('.stick').boundingBox()
  const pump = await page.locator('.paddle').boundingBox()
  for (let stroke = 0; stroke < 5; stroke++) {
    await page
      .getByText(/to climb/)
      .filter({ visible: true })
      .waitFor()
    if (touch) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [
          { x: stick.x + stick.width / 2 + 27, y: stick.y + stick.height / 2, id: 1 },
          { x: pump.x + pump.width / 2, y: pump.y + pump.height / 2, id: 2 },
        ],
      })
    } else {
      await page.keyboard.down('d')
      await page.keyboard.down('Space')
    }
    await page
      .getByText(/to drive down/)
      .filter({ visible: true })
      .waitFor()
    if (stroke === 1) await shot('barrel')
    if (touch) await release()
    else {
      await page.keyboard.up('Space')
      await page.keyboard.up('d')
    }
    await down('a')
    await page
      .getByText(stroke === 4 ? /Center the stick|Release A to trim/ : /to climb/)
      .filter({ visible: true })
      .waitFor()
    await release()
  }
  await page.locator('.lesson').waitFor({ state: 'hidden' })
  await wait(1050)
  await shot('celebrate')
  await heading('Lesson complete')
  await shot('done')
  assert.equal(await page.locator('.chapters').getAttribute('aria-valuenow'), '6')
  if (width === 844) {
    await click('Restart lesson')
    await heading('Paddle toward the wave')
    await click('Exit demo')
    await button('How to play').waitFor()
  } else {
    await click('Surf now')
    await page.locator('.stats').waitFor()
    await down('Space')
    if (touch) await button('Pump').waitFor()
    else
      await page
        .locator('.prompt')
        .filter({ hasText: /Stall into the barrel|Climb/ })
        .waitFor()
    await release()
  }
  await page.close()
  console.log(width, 'passed')
}
try {
  await Promise.all([check(1280, 760, false), check(390, 844, true), check(844, 390, true)])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
