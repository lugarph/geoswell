import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://localhost:5173'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const errors = []
async function check(width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch })
  page.setDefaultTimeout(18000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && /shader|webgl/i.test(e.text())) errors.push(e.text())
  })
  await page.route('https://*.open-meteo.com/**', (route) => route.abort())
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => (touch ? button(name).tap() : button(name).click())
  const snap = async (stage) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: '/tmp/film' + width + stage + '.jpg', quality: 91 })
  }
  await page.goto(base + '/?map=nazare', { waitUntil: 'domcontentloaded' })
  await click('Enter Nazaré')
  await button('Skip flyover').waitFor()
  assert.equal(await page.locator('.film-caption h1').innerText(), 'Nazaré')
  assert.equal(await button('Surf now').count(), 0)
  const progress = (n) =>
    page.waitForFunction(
      (t) => Number(document.querySelector('.film')?.style.getPropertyValue('--progress')) > t,
      n,
    )
  await progress(0.13)
  await snap('wide')
  await progress(0.46)
  await snap('fort')
  await progress(0.73)
  await snap('wave')
  await button('Surf now').waitFor()
  assert.match(await page.locator('.metric strong').first().innerText(), /18\.0/)
  await snap('home')
  await click('Flyover')
  await button('Skip flyover').waitFor()
  if (touch) await click('Skip flyover')
  else await page.keyboard.press('Space')
  await button('Surf now').waitFor()
  if (!touch) {
    await click('Surf now')
    await page.keyboard.down('Space')
    await page.waitForFunction(
      () => parseInt(document.querySelector('.stats span:nth-of-type(2)')?.textContent) > 28,
    )
    await snap('surf')
    await page.keyboard.up('Space')
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(base + '/?spot=cloud9')
  await page.locator('.scene[aria-busy="false"]').waitFor()
  assert.equal(await page.locator('.film').count(), 0)
  await click('Flyover')
  await button('Skip flyover').waitFor()
  await page.keyboard.press('Escape')
  await button('Surf now').waitFor()
  console.log(width, 'flyover, replay, skip and reduced motion passed')
  await page.close()
}
try {
  await Promise.all([check(1366, 768, false), check(390, 844, true)])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
