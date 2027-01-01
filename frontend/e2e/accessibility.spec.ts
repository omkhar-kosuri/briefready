import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { visitEveryState } from './states'

// axe finds common problems such as missing names and weak contrast. It cannot tell whether
// the page is easy to understand, so people still need to try it.
test('every state passes the automatic checks, at a small size too', async ({ page }, info) => {
  test.setTimeout(90_000)
  // 320 px is what WCAG asks for. It is also a 1280 px screen at 400% zoom.
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 640 })
  const problems: string[] = []
  await visitEveryState(page, async (state) => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    for (const { id, nodes } of violations) problems.push(`${state}: ${id} at ${nodes[0]!.target}`)
    const layout = await page.evaluate(() => {
      const found = []
      const root = document.documentElement
      if (root.scrollWidth > root.clientWidth) found.push('scrolls sideways')
      for (const element of document.querySelectorAll('button, input, select, textarea, summary')) {
        const { width, height } = (element.closest('label') ?? element).getBoundingClientRect()
        if (width && (width < 43 || height < 43)) found.push(`too small to tap: ${element.textContent}`)
      }
      return found
    })
    problems.push(...layout.map((problem) => `${state}: ${problem}`))
  })
  expect(problems).toEqual([])
})
