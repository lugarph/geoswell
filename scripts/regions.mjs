import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { philippines } from '../src/ui/geo.ts'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const errors = []
async function check(width, height) {
  const mobile = width < 900
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => (mobile ? btn(name).tap() : btn(name).click())
  page.setDefaultTimeout(6500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && /WebGL|shader/.test(e.text())) errors.push(e.text())
  })
  await page.goto(process.env.BASE_URL || 'http://localhost:5173', { waitUntil: 'domcontentloaded' })
  const shot = async (name) => {
    await page.waitForTimeout(1080)
    if (process.env.SHOTS)
      await page.screenshot({ path: '/tmp/region' + width + name + '.jpg', quality: 94 })
  }
  await shot('world')
  await click('Zoom to Philippines')
  await shot('ph')
  assert.equal(await page.locator('.surf-pin').count(), 6)
  for (const { id, name } of philippines) {
    await click('Select ' + name)
    await btn('Enter ' + name).waitFor()
    assert.equal(new URL(page.url()).searchParams.get('map'), id)
  }
  await click('All spots')
  await btn('Zoom to Philippines').waitFor()
  if (mobile) await click('Browse surf spots')
  await click('Countries')
  await click('Philippines')
  await btn('Select Guiuan').waitFor()
  const input = page.getByLabel('Search surf spots')
  await input.fill('Australia')
  await input.press('Enter')
  await shot('au')
  await click('Select Bondi Beach')
  await click('Select Esperance')
  if (width === 1366 || width === 390) {
    const spot = mobile ? 'Esperance' : 'Bondi Beach'
    await click('Select ' + spot)
    await click('Enter ' + spot)
    await click('Skip flyover')
    await btn('Surf now').waitFor()
    await click('Surf now')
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
      () => parseInt(document.querySelector('.stats span:nth-of-type(2)')?.textContent) > 10,
    )
    if (!mobile) await page.keyboard.up('Space')
    console.log(spot, await page.locator('.stats').innerText())
    await click('Pause')
    await click('Change location')
    await btn('All spots').waitFor()
    assert.equal(new URL(page.url()).searchParams.get('country'), 'AU')
  }
  await click('Show all spots')
  await btn('Zoom to Philippines').waitFor()
  await input.fill('Philippines')
  await input.press('Enter')
  await click('Select Sabang Beach')
  await btn('Enter Sabang Beach').waitFor()
  await page.reload()
  await btn('Select Sabang Beach').waitFor()
  console.log(width, 'country zoom and pin checks passed')
  await page.close()
}
try {
  await Promise.all([check(1366, 820), check(390, 844), check(844, 390), check(320, 568)])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
