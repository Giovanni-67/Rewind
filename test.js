import test from 'node:test'
import assert from 'node:assert/strict'
import { capture, checkout, replay, runLocal } from './runner.js'

const expected = { version: 1, steps: ['add', 'email', 'submit'], failure: 'CART_EMPTY' }

test('real checkout omits secret, email and error text before export', () =>
  runLocal(async browser => {
    console.log('Chrome', browser.version())
    assert.deepEqual(await capture(browser), expected)
  }))

test('consent, private elements, changed input types, duplicate nodes and bounds', () =>
  runLocal(browser => checkout(browser, 'broken', async page => {
    const add = page.getByText('Add product')
    const snapshot = () => page.evaluate(() => capture.snapshot())
    await add.click()
    assert.deepEqual((await snapshot()).steps, [])
    await page.evaluate(() => capture.consent(true))
    await page.evaluate(() => {
      document.querySelector('input').type = 'password'
      document.querySelector('button').dataset.private = ''
      const clone = document.querySelector('button').cloneNode(true)
      delete clone.dataset.private
      clone.textContent = 'Clone'
      document.body.append(clone)
    })
    await page.getByLabel('Email').fill('fake-password')
    await page.getByText('Clone').click()
    await add.click()
    assert.deepEqual((await snapshot()).steps, [])
    await add.evaluate(el => delete el.dataset.private)
    for (let i = 0; i < 22; i++) await add.click()
    assert.deepEqual((await snapshot()).steps, Array(20).fill('add'))
    await page.evaluate(() => capture.consent(false))
    await add.click()
    assert.deepEqual(await snapshot(), { version: 1, steps: [], failure: null })
  })))

test('rejects unsupported data before touching browser', async () => {
  for (const edit of [{ version: 2 }, { url: 'invalid' }, { failure: 'UNKNOWN' },
    { steps: ['add', 'email', 'navigate'] }, { steps: ['email', 'add', 'submit'] }]) {
    assert.equal(await replay(null, { ...expected, ...edit }, 'broken'), 'BLOCKED')
  }
})

test('fresh contexts distinguish matching and unrelated exceptions with identical message templates', () =>
  runLocal(async browser => {
    const plan = await capture(browser)
    for (const [variant, verdict] of [
      ['broken', 'REPRODUCED'], ['other', 'DIFFERENT_FAILURE'],
      ['fixed', 'NOT_REPRODUCED'], ['broken', 'REPRODUCED']
    ]) assert.equal(await replay(browser, plan, variant), verdict)
  }))
