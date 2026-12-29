import { capture, replay, runLocal } from './runner.js'
import { mkdir, writeFile } from 'node:fs/promises'

try {
  const report = await runLocal(async browser => {
    const plan = await capture(browser)
    const results = {}
    for (const variant of ['broken', 'fixed', 'other']) {
      results[variant] = await replay(browser, plan, variant)
    }
    return { plan, results }
  })
  const json = JSON.stringify(report, null, 2)
  await mkdir('.local', { recursive: true })
  await writeFile('.local/report.json', json)
  console.log(json)
} catch {
  console.error('Local demo failed. Check Chrome and run npm test.')
  process.exitCode = 1
}
