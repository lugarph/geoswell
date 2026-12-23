import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { spots } from '../src/locations/cloud9.ts'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const base = process.env.BASE_URL || 'http://localhost:5173'
const errors = []
async function check(width, height, rides) {
  const mobile = width < 900
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile })
  page.setDefaultTimeout(13000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.url().startsWith(base) && r.status() >= 400) errors.push(r.url())
  })
  page.on('console', (e) => {
    if (e.type() === 'error' && /WebGL|shader/i.test(e.text())) errors.push(e.text())
  })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => (mobile ? btn(name).tap() : btn(name).click())
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await btn('Zoom to Philippines').waitFor()
  async function pin(name, code) {
    if (!new URL(page.url()).searchParams.has('view')) {
      const focused = new URL(page.url()).searchParams.get('country')
      if (focused && code !== focused) await click('All spots')
      if (code === 'PH' && focused !== 'PH') await click('Zoom to Philippines')
    }
    await click('Select ' + name)
  }
  for (const mode of ['Globe', 'Google Maps']) {
    if (mode === 'Google Maps') await click(mode)
    if (process.env.SHOTS) {
      await page.waitForTimeout(1700)
      await page.screenshot({ path: '/tmp/atlas' + width + mode.split(' ')[0] + '.jpg', quality: 92 })
    }
    for (const { name, id, code } of spots) {
      await pin(name, code)
      await btn('Enter ' + name).waitFor()
      assert.equal(new URL(page.url()).searchParams.get('map'), id)
    }
  }
  await click('Globe')
  for (const [term, result] of [
    ['Guian', 'guiuan'],
    ['Nazaré', 'nazare'],
    ['Half Moon Bay', 'mavericks'],
    ["Teahupo'o", 'teahupoo'],
    ['Baler', 'sabang'],
    ['La Union', 'sanjuan'],
    ['San Vicente', 'longbeach'],
    ['Duli', 'elnido'],
  ]) {
    const search = page.getByLabel('Search surf spots')
    await search.fill(term)
    await search.press('Enter')
    assert.equal(new URL(page.url()).searchParams.get('map'), result)
  }
  console.log(width, 'pins and search passed')
  for (const { name, id, code } of rides) {
    await pin(name, code)
    await click('Enter ' + name)
    await click('Skip flyover')
    await btn('Surf now').waitFor()
    assert.equal(new URL(page.url()).searchParams.get('spot'), id)
    await page.waitForTimeout(620)
    await click('Surf now')
    const cdp = mobile ? await page.context().newCDPSession(page) : null
    if (mobile) {
      const rect = await page.locator('.paddle').boundingBox()
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }],
      })
    } else await page.keyboard.down('Space')
    await page.waitForFunction(
      () => parseInt(document.querySelector('.stats span:nth-of-type(2)')?.textContent) > 12,
    )
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/ride-' + id + '.jpg', quality: 91 })
    console.log(width, id, (await page.locator('.stats').innerText()).replaceAll('\n', ' '))
    if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await page.keyboard.up('Space')
    await click('Pause')
    await click('Change location')
    await btn('Enter ' + name).waitFor()
  }
  await page.close()
}
try {
  await Promise.all([
    check(
      1366,
      820,
      spots.filter((_, i) => i % 2 === 0),
    ),
    check(
      390,
      844,
      spots.filter((_, i) => i % 2),
    ),
    check(844, 390, []),
    check(320, 568, []),
  ])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
