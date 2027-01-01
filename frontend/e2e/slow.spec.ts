import { expect, test, type Page } from '@playwright/test'

// The public server is slower than this computer, so these tests wait before each answer.
async function slowServer(page: Page) {
  await page.route('**/api/{points,questions,replies/preview}', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700))
    await route.continue()
  })
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
}

test('a click is not lost while the server is still working', async ({ page }) => {
  await slowServer(page)
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await page.getByLabel('Paste the reply').fill('S1: 1B')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await expect(page.getByRole('button', { name: 'Apply' })).toBeVisible()
  // A keyboard user continues from the button they pressed.
  await expect(page.getByRole('button', { name: 'Preview the changes' })).toBeFocused()
})

test('two points added quickly are both kept', async ({ page }) => {
  await slowServer(page)
  for (const words of ['a menu page', 'online orders']) {
    await page.getByLabel('Client’s exact words').fill(words)
    await page.getByLabel('Short name').fill(words)
    await page.getByRole('button', { name: 'Add point' }).click()
  }
  for (const words of ['a menu page', 'online orders']) {
    await expect(page.getByLabel('Points').getByText(`“${words}”`)).toBeVisible()
  }
})
