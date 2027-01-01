import { expect, test, type Page } from '@playwright/test'
import { addBakeryPoints } from './helpers'

/** Move with Tab only, like someone without a mouse, until the wanted control has the focus. */
async function tabTo(page: Page, name: string | RegExp) {
  const target = page.getByRole('button', { name }).or(page.getByLabel(name)).first()
  for (let presses = 0; presses < 80; presses++) {
    if (await target.evaluate((element) => element === document.activeElement).catch(() => false)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`Tab never reached ${name}`)
}

async function press(page: Page, name: string | RegExp) {
  await tabTo(page, name)
  await page.keyboard.press('Enter')
}

const heading = (page: Page) => page.getByRole('heading', { level: 1 })

test('the whole flow works with the keyboard', async ({ page }) => {
  await page.goto('/brief')
  await press(page, 'Bakery website')
  await press(page, 'Start by hand')
  await expect(heading(page)).toBeFocused()
  await expect(page).toHaveTitle('Review | BriefReady')
  await tabTo(page, 'Client’s exact words')
  await page.keyboard.type('Must have a menu page')
  await tabTo(page, 'Short name')
  await page.keyboard.type('Menu page')
  await tabTo(page, /^Unclear:/)
  await page.keyboard.press('ArrowUp')
  await press(page, 'Add point')
  await expect(page.locator('.counts')).toContainText('1 Confirmed')

  await page.getByRole('button', { name: '3 Ask' }).focus()
  await page.keyboard.press('Enter')
  await press(page, 'Make the next questions')
  await tabTo(page, 'Paste the reply')
  await page.keyboard.type('S1: 1B')
  await press(page, 'Preview the changes')
  await press(page, /^Apply$/)
  await expect(page.locator('.counts')).toContainText('2 Confirmed')
  await expect(heading(page)).toBeFocused()

  await page.getByRole('button', { name: '4 Brief' }).focus()
  await page.keyboard.press('Enter')
  await press(page, /^Edit: Summary/)
  await page.keyboard.press('Control+A')
  await page.keyboard.type('A bakery website')
  await press(page, /^Save$/)
  await expect(page.getByRole('button', { name: /^Edit: Summary/ })).toBeFocused()
})

test('the focus is never lost when a button disappears', async ({ page }) => {
  await addBakeryPoints(page)
  for (const name of ['Remove Menu page', 'Who approves is not needed', 'Bring back: Who approves', 'Undo the last change']) {
    await page.getByRole('button', { name }).click()
    await expect(page.getByRole('button', { name })).toHaveCount(0)
    await expect(heading(page)).toBeFocused()
  }
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete my data' }).click()
  await expect(heading(page)).toBeFocused()
  await expect(heading(page)).toContainText('Turn a vague request')
})
