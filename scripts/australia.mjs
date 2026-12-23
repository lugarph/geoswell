import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const errors = []
async function check(id, width, height) {
  const mobile = width < 900
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && /WebGL|shader|GL_INVALID/.test(e.text()))
      errors.push(e.text().slice(0, 800))
  })
  page.setDefaultTimeout(12000)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const shot = async (name) => {
    await page.waitForTimeout(1050)
    if (process.env.SHOTS)
      await page.screenshot({ path: '/tmp/' + id + width + name + '.jpg', quality: 94 })
  }
  await page.goto(
    (process.env.BASE_URL || 'http://localhost:5173') + '/?spot=' + id + '&mode=Free+Surf',
  )
  await page.getByText('Surf now').waitFor()
  await shot('home')
  await click('Explore')
  await shot('coast')
  await click(id === 'bondi' ? 'Icebergs' : 'Shallows')
  await shot('vista')
  assert.equal(new URL(page.url()).searchParams.get('view'), 'coast')
  if (width === 1260) {
    await page.reload()
    await page.getByText(id === 'bondi' ? 'Bondi Icebergs' : 'West Beach shallows').waitFor()
  }
  await click('Lineup')
  assert.equal(new URL(page.url()).searchParams.get('view'), null)
  await page.getByText('Start here').waitFor()
  await click('Surf now')
  if (mobile) {
    const cdp = await page.context().newCDPSession(page)
    const rect = await page.locator('.paddle').boundingBox()
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }],
    })
    await page.getByRole('button', { name: 'Pump', exact: true }).waitFor()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else await page.keyboard.down('Space')
  await page.waitForFunction(
    () => parseInt(document.querySelector('.stats span:nth-of-type(2)')?.textContent) > 8,
  )
  await shot('ride')
  console.log(id, width, (await page.locator('.stats').innerText()).replaceAll('\n', ' '))
  await page.close()
}
try {
  for (const [w, h] of process.env.DESKTOP
    ? [[1260, 750]]
    : [
        [1260, 750],
        [390, 844],
        [844, 390],
      ]) {
    await Promise.all(['bondi', 'esperance'].map((id) => check(id, w, h)))
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
