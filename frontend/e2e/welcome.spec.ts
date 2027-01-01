import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll } from './helpers'

test('the first page offers two ways, and each one leads on', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Clear requirements. Confident agreements.')
  await expect(page.locator('.role')).toHaveCount(2)
  for (const picture of await page.locator('.role img').all()) {
    // A slower server may still be sending it.
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  }
  await noSidewaysScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations.map((each) => each.id)).toEqual([])
  await page.getByRole('link', { name: 'Continue as Freelancer' }).click()
  await expect(page.getByLabel('Client’s request')).toBeVisible()
  await page.goBack()
  await page.getByRole('link', { name: 'Continue as Client' }).click()
  await expect(page.getByLabel('Invitation code')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations.map((each) => each.id)).toEqual([])
  await page.reload()
  await page.getByRole('button', { name: 'Open my project' }).click()
  await expect(page.getByRole('alert')).toHaveText('Please type your invitation code.')
  await page.getByLabel('Invitation code').fill('AAAA-AAAA-AAAA')
  await page.getByRole('button', { name: 'Open my project' }).click()
  await expect(page.getByRole('alert')).toContainText('code')
  await page.getByRole('button', { name: 'Try it as a sample client' }).click()
  await expect(page.getByRole('heading', { name: /Questions from/ })).toBeVisible()
})

test('the sample project opens, and Back returns to the first page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Explore sample project' }).click()
  await expect(page.getByRole('heading', { name: 'Sunrise Bakery' })).toBeVisible()
  await page.goBack()
  await expect(page.locator('.role')).toHaveCount(2)
})

test('a freelancer invites a client, who answers with the code', async ({ page, browser }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: 'Next: Ask the client' }).click()
  await page.getByText('Let your client answer online').click()
  await page.getByRole('button', { name: 'Create invitation code' }).click()
  await expect(page.getByRole('alert')).toHaveText('Please fill in both fields.')
  await page.getByLabel('Client’s name').fill('Fern Cafe')
  await page.getByLabel('Project name').fill('Cafe website')
  await page.getByRole('button', { name: 'Create invitation code' }).click()
  const code = await page.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/).innerText()

  const context = await browser.newContext({ baseURL: new URL(page.url()).origin })
  const client = await context.newPage()
  await client.goto('/')
  await client.getByRole('link', { name: 'Enter code' }).click()
  await client.getByLabel('Invitation code').fill(code)
  await client.getByRole('button', { name: 'Open my project' }).click()
  await client.getByLabel('WhatsApp button').check()
  await client.getByRole('button', { name: 'Send my answers' }).click()
  await expect(client.getByText('Your answer was sent')).toBeVisible()
  await expect(page.getByText('Fern Cafe answered.')).toBeVisible({ timeout: 10_000 })
  await client.getByRole('button', { name: 'Sign out' }).click()
  await expect(client.getByLabel('Invitation code')).toBeVisible()
  await context.close()
})

test('the clear message follows the points and lists what was left out', async ({ page }) => {
  await addBakeryPoints(page)
  const message = page.getByLabel('Ready to send to your client')
  await expect(message).toHaveValue(/You want:\n- Menu page\n\nYou do not want:\n- Online payment\n/)
  await expect(message).toHaveValue(/- Ordering: you wrote “Maybe online orders”/)
  await expect(page.locator('.left-out')).toContainText('“simple” is vague')
  await page.getByRole('button', { name: 'Remove Menu page' }).click()
  await expect(message).not.toHaveValue(/- Menu page/)
})
