import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
})
const errors = []
async function check(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1440, height: 850 },
    hasTouch: mobile,
  })
  page.setDefaultTimeout(18000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && e.text().includes('GL')) errors.push(e.text())
  })
  const click = async (name) => page.getByRole('button', { name, exact: true }).click()
  const wait = (n) => page.waitForTimeout(n)
  const metrics = async () =>
    page.evaluate(async () => {
      const times = []
      const start = performance.now()
      while (performance.now() - start < 2400) {
        await new Promise(requestAnimationFrame)
        times.push(performance.now())
      }
      return [
        Math.round((times.length * 1000) / (times.at(-1) - start)),
        document.querySelector('canvas').width,
        document.querySelector('.credit')?.innerText,
      ]
    })
  await page.goto(new URL('/?spot=cloud9', process.env.BASE_URL || 'http://localhost:5173').href)
  await page.getByRole('button', { name: 'Skip flyover' }).click()
  await wait(2300)
  console.log(mobile ? 'touch' : 'desktop', await metrics())
  if (mobile) {
    await page.getByText('Surf now').tap()
    const cdp = await page.context().newCDPSession(page)
    const p = await page.locator('.paddle').boundingBox()
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: p.x + 35, y: p.y + 35 }],
    })
    await page.getByText('Pump', { exact: true }).waitFor()
    await wait(850)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    console.log('touch ride', await page.locator('.stats').innerText())
    await click('Pause')
    await click('Continue')
    await page.setViewportSize({ width: 390, height: 844 })
    await click('Pause')
    await click('Back to Cloud 9')
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
    await page.close()
    return
  }
  await click('Explore')
  await wait(500)
  await page.mouse.click(742, 425)
  await page.getByText('Starting point set').waitFor()
  await click('Share')
  const url = await page.locator('.link').inputValue()
  assert.notEqual(new URL(url).searchParams.get('x'), '0')
  await page.goto(url)
  await page.getByText('Shared conditions').waitFor()
  await click('Free Surf')
  await page.locator('input[type=range]').first().fill('3.3')
  await click('Apply conditions')
  await click('Surf now')
  await page.keyboard.down('Space')
  await page
    .locator('.prompt')
    .getByText(/Stall into the barrel/)
    .waitFor()
  await page.keyboard.up('Space')
  await page.keyboard.down('s')
  await page.getByText(/In the barrel/).waitFor()
  await page.waitForTimeout(300)
  await page.keyboard.up('s')
  await page.keyboard.down('d')
  await page.keyboard.down('Space')
  await page.waitForTimeout(330)
  await page.keyboard.up('Space')
  await page.keyboard.up('d')
  await page.keyboard.down('a')
  await page.getByText(/^(Driving|Climb again →)$/).waitFor()
  await page.keyboard.up('a')
  console.log('ride', await metrics(), await page.locator('.stats').innerText())
  await page.keyboard.down('d')
  await page.getByRole('heading', { name: 'Wipeout' }).waitFor()
  await page.keyboard.up('d')
  await click('Surf again')
  await click('Pause')
  await click('Graphics & camera')
  await click('Medium')
  await click('Chase')
  await click('Close')
  await click('Continue')
  await page.keyboard.press('c')
  await page.keyboard.press('c')
  await page.keyboard.press('r')
  await page.keyboard.down('Space')
  await page.locator('.barrel-cue').waitFor()
  await page.keyboard.up('Space')
  await wait(620)
  // Keep pumping to the end of the reef.
  const finished = page.locator('article h1')
  for (let i = 0; i < 50 && !(await finished.isVisible()); i++) {
    await page.keyboard.down('d')
    await page.keyboard.down('Space')
    await wait(340)
    await page.keyboard.up('Space')
    await page.keyboard.up('d')
    await page.keyboard.down('a')
    await wait(340)
    await page.keyboard.up('a')
  }
  await page.getByRole('heading', { name: 'Ride complete' }).waitFor()
  await page.keyboard.up('Space')
  console.log('ride complete', await page.locator('article').innerText())
  await click('Back to Cloud 9')
  await click('Daily')
  await click('Select daily wave')
  await click('Share')
  assert.equal(new URL(await page.locator('.link').inputValue()).searchParams.get('mode'), 'Daily')
  await page.close()
}
try {
  await check(false)
  await check(true)
  const offline = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await offline.route('https://*.open-meteo.com/**', (route) => route.abort())
  await offline.goto(new URL('/?spot=cloud9', process.env.BASE_URL || 'http://localhost:5173').href)
  await offline.getByRole('button', { name: 'Skip flyover' }).click()
  await offline.getByText('Demo conditions').waitFor()
  await offline.getByText('Surf now').click()
  await offline.keyboard.down('Space')
  await offline
    .locator('.prompt')
    .getByText(/Stall into the barrel/)
    .waitFor()
  await offline.keyboard.up('Space')
  await offline.keyboard.down('s')
  await offline.getByText(/In the barrel/).waitFor({ timeout: 8000 })
  await offline.close()
  console.log('Fallback ride passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
