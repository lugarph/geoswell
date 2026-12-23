// Capture the same scenes used in the visual review.
import { chromium } from '@playwright/test'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', console.error)
  const capture = (name) => page.screenshot({ path: 'docs/' + name + '.jpg', quality: 92 })
  await page.goto(new URL('/?spot=cloud9', process.env.BASE_URL || 'http://localhost:5173').href)
  await page.getByRole('button', { name: 'Skip flyover' }).click()
  await page.waitForTimeout(3500)
  await capture('cloud9')
  await page.getByText('Explore').click()
  await page.waitForTimeout(740)
  await capture('explore')
  await page.getByText('Surf now').click()
  await page.keyboard.down('Space')
  await page
    .locator('.prompt')
    .getByText(/Stall into the barrel/)
    .waitFor()
  await page.keyboard.up('Space')
  await page.keyboard.down('s')
  await page.getByText(/In the barrel/).waitFor({ timeout: 12000 })
  await page.waitForTimeout(300)
  await page.keyboard.up('s')
  await page.keyboard.down('Space')
  await page.waitForTimeout(850)
  await capture('chase')
  await page.keyboard.up('Space')
  await page.getByTitle('Pause').click()
  await page.getByText('Back to Cloud 9').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(1100)
  await capture('portrait')
} finally {
  await browser.close()
}
