import { expect, test } from '@playwright/test'
import { show } from './helpers'

test('when AI is busy, our rules still find the points', async ({ page }) => {
  await page.route('**/api/health', (route) =>
    route.fulfill({ json: { status: 'ok', ai_configured: true, ai_name: 'Test AI', ai_warning: '' } }),
  )
  await page.route('**/api/analyse', (route) => route.fulfill({ status: 503, json: { detail: 'AI is busy.' } }))
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Analyse with BriefGuard' }).click()
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear4 Missing')
  await expect(page.getByRole('alert')).toContainText('AI is busy. Our rules looked for points instead.')
})

test('New brief opens an empty form, and keeps the last brief until a new one starts', async ({ page }) => {
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Analyse without AI' }).click()
  await expect(page.getByText('Our rules found these points without AI.')).toBeVisible()
  await page.goto('/developer/mine')
  await page.getByRole('link', { name: 'New brief' }).click()
  await expect(page.getByText('Your last brief is still saved.')).toBeVisible()
  await expect(page.getByLabel('Client’s request')).toHaveValue('')
  await page.getByRole('button', { name: '2 Review' }).click()
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear')

  await page.goto('/brief?new')
  await page.getByLabel('Client’s request').fill('Build a modern website quickly')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Analyse without AI' }).click()
  await expect(page.locator('.counts')).toContainText('0 Confirmed2 Unclear')
  await page.reload()
  await expect(page.getByText('Your saved brief is open again.')).toBeVisible()
})

test('the gym request without AI: values, deliverables and every unused sentence', async ({ page }) => {
  await page.goto('/brief')
  await page.getByLabel('Client’s request').fill(
    'Website for my gym. Launch no later than 15 March. My cousin will send photos. We need 5 pages. ' +
      'It should have not only a contact form but also class booking. Our parrot is called Kiwi.',
  )
  await page.getByRole('button', { name: 'Analyse without AI' }).click()
  await expect(page.locator('.counts')).toContainText('6 Confirmed0 Unclear2 Missing')
  await show(page, 'BriefGuard')
  await expect(page.getByRole('region', { name: 'BriefGuard' }).getByText('“Our parrot is called Kiwi.”')).toBeVisible()
  await page.getByRole('button', { name: '4 Brief' }).click()
  const brief = page.locator('.document')
  for (const line of ['Website for my gym', 'Number of pages: 5', 'Deadline: no later than 15 March', 'Photos: My cousin will send photos']) {
    await expect(brief.getByText(line, { exact: true }).first()).toBeVisible()
  }
  await expect(brief.getByRole('region', { name: 'Deliverables' }).or(brief.locator('section', { hasText: 'Deliverables' })).first()).toContainText('Website for my gym')
})
