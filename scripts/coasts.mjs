import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { spots } from '../src/locations/cloud9.ts'
import { coasts } from '../src/locations/coasts.ts'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const base = process.env.BASE_URL || 'http://localhost:5173'
const errors = []
const list = spots.filter((s) =>
  process.argv.length > 2 ? process.argv.includes(s.id) : s.code !== 'AU',
)
const capture = !!process.env.COVERS
async function check({ id }, mobile) {
  const page = await b.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1024, height: 576 },
    hasTouch: mobile,
  })
  page.on('pageerror', (e) => errors.push(id + ': ' + e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && /shader|WebGL|GL_INVALID/.test(e.text()))
      errors.push(id + ' ' + e.text().slice(0, 800))
  })
  page.setDefaultTimeout(15000)
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => (mobile ? btn(name).tap() : btn(name).click())
  await page.goto(base + '/?spot=' + id + '&view=coast&mode=Free+Surf', {
    waitUntil: 'domcontentloaded',
  })
  await page.locator('.scene[aria-busy="false"]').waitFor()
  await btn('Lineup').waitFor()
  await page.getByText(coasts[id].title, { exact: true }).waitFor()
  await page.waitForTimeout(1100)
  if (capture || process.env.SHOTS)
    await page.screenshot({ path: '/tmp/site-' + id + (mobile ? '-m' : '') + '.jpg', quality: 94 })
  if (capture) {
    await page.keyboard.press('h')
    await page.waitForTimeout(175)
    await page
      .locator('canvas')
      .screenshot({ path: 'public/' + id + '.jpg', quality: 92, style: '.restore{visibility:hidden}' })
  } else {
    await click('Lineup')
    await page.getByText('Start here').waitFor()
    await click(coasts[id].button)
    await page.locator('.scene[aria-busy="false"]').waitFor()
    await btn('Lineup').waitFor()
    assert.equal(new URL(page.url()).searchParams.get('view'), 'coast')
    await click('Surf now')
    assert.ok(!new URL(page.url()).searchParams.has('view'))
    if (mobile) {
      const cdp = await page.context().newCDPSession(page)
      const rect = await page.locator('.paddle').boundingBox()
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }],
      })
      await btn('Pump').waitFor()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else await page.keyboard.down('Space')
    await page.waitForFunction(
      () => parseInt(document.querySelector('.stats span:nth-of-type(2)')?.textContent) > 9,
    )
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/play-' + id + '.jpg', quality: 90 })
  }
  console.log(id, mobile ? 'touch' : 'desktop', capture ? 'cover' : 'ride')
  await page.close()
}
try {
  for (let i = 0; i < list.length; i += 2) {
    await Promise.all(
      list
        .slice(i, i + 2)
        .map((s, j) =>
          check(s, !capture && (process.env.MOBILE === '1' || (!process.env.DESKTOP && j === 1))),
        ),
    )
    assert.deepEqual(errors, [])
  }
} finally {
  await b.close()
}
