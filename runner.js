import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { install } from './recorder.js'

const html = readFileSync(new URL('./checkout.html', import.meta.url), 'utf8')

export async function runLocal(task) {
  const browser = await chromium.launch({ channel: 'chrome', timeout: 10000 })
  try {
    return await task(browser)
  } finally {
    await browser.close()
  }
}

export async function checkout(browser, variant, task) {
  if (!['broken', 'fixed', 'other'].includes(variant)) throw Error('Unsupported fixture')
  const context = await browser.newContext({ offline: true, serviceWorkers: 'block' })
  context.setDefaultTimeout(2000)
  const timer = setTimeout(() => context.close().catch(() => {}), 10000)
  try {
    await context.route('**/*', route => route.abort())
    const page = await context.newPage()
    await page.setContent(html)
    await page.evaluate(value => { window.variant = value }, variant)
    await page.evaluate(install)
    return await task(page)
  } finally {
    clearTimeout(timer)
    await context.close()
  }
}

export function capture(browser) {
  return checkout(browser, 'broken', async page => {
    await page.evaluate(() => capture.consent(true))
    await page.getByRole('button', { name: 'Add product' }).click()
    await page.getByLabel('Email').fill('private@example.invalid')
    await page.getByLabel('Secret').fill('fake-secret-123')
    await page.getByRole('button', { name: 'Place order' }).click()
    return page.evaluate(() => capture.snapshot())
  })
}

export async function replay(browser, plan, variant) {
  // Accept exactly the supported JSON contract before opening any page.
  if (plan?.version !== 1 || Object.keys(plan).length !== 3 ||
      plan.failure !== 'CART_EMPTY' || !Array.isArray(plan.steps) ||
      plan.steps.length !== 3 || plan.steps[0] !== 'add' ||
      plan.steps[1] !== 'email' || plan.steps[2] !== 'submit') return 'BLOCKED'
  const steps = [...plan.steps]
  return checkout(browser, variant, async page => {
    await page.evaluate(() => capture.consent(true))
    for (const id of steps) {
      const target = page.getByTestId(id)
      if (id === 'email') await target.fill('synthetic@example.invalid')
      else await target.click()
    }
    const observed = await page.evaluate(() => capture.snapshot())
    if (observed.steps.join() !== steps.join()) return 'INCONCLUSIVE'
    if (observed.failure === 'UNKNOWN') return 'DIFFERENT_FAILURE'
    const confirmed = await page.locator('output').textContent() === 'Confirmed'
    if (observed.failure === 'CART_EMPTY' && !confirmed) return 'REPRODUCED'
    return confirmed && !observed.failure ? 'NOT_REPRODUCED' : 'INCONCLUSIVE'
  })
}
