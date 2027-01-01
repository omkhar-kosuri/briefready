import { expect, test, type Page } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll, reply } from './helpers'

async function editLine(page: Page, line: string, text: string) {
  await page.getByRole('button', { name: `Edit: ${line}`, exact: true }).click()
  await page.getByLabel(line, { exact: true }).fill(text)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: `Edit: ${line}`, exact: true })).toBeFocused()
}

const briefBox = (page: Page) => page.getByLabel('Brief as plain text')

test('edits are marked, never confirm a point, and can be undone', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '4 Brief' }).click()
  await editLine(page, 'Open points, Deadline (Unclear)', 'Deadline: 5 March\n- Fake line')
  await expect(page.getByText('Edited by you. The client has not confirmed this.')).toBeVisible()
  await expect(briefBox(page)).toHaveValue(/- Deadline: 5 March - Fake line \(edited, not confirmed by the client; “in one month”\)\n/)
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear4 MissingNot ready to quote: 7 open points')

  await editLine(page, 'Features, Menu page', 'Menu page with prices')
  await expect(briefBox(page)).toHaveValue(/Features\n- Menu page with prices \(edited, was: Menu page; “Must have/)
  await noSidewaysScroll(page)

  await page.getByRole('button', { name: 'Undo the last change' }).click()
  await expect(briefBox(page)).toHaveValue(/Features\n- Menu page \(“Must have/)
  await page.getByRole('button', { name: /^Remove your edit: Open points, Deadline/ }).click()
  await expect(briefBox(page)).toHaveValue(/- Deadline \(Unclear\) \(“in one month”\)\n/)
})

test('an edit is put aside when the client answers', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '4 Brief' }).click()
  await editLine(page, 'Open points, Ordering (Unclear)', 'Ordering: by phone')
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await reply(page, 'S1: 1B')
  await page.getByRole('button', { name: '4 Brief' }).click()
  await expect(page.getByRole('heading', { name: 'Edits that no longer fit' })).toBeVisible()
  await expect(briefBox(page)).toHaveValue(/- Ordering: WhatsApp button \(Client reply S1: 1B\)/)
  await expect(briefBox(page)).not.toHaveValue(/by phone/)
  await page.getByRole('button', { name: 'Delete this edit: Ordering: by phone' }).click()
  await expect(page.getByRole('heading', { name: 'Edits that no longer fit' })).toHaveCount(0)
})

test('an idea that is not in the request becomes a note, not a point', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByLabel('Client’s exact words').fill('We want a blog')
  await page.getByRole('button', { name: 'Add point' }).click()
  await page.getByRole('button', { name: 'Save it as my own note' }).click()
  await expect(page.getByText('Saved in your notes')).toBeVisible()
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear4 Missing')
  await page.getByRole('button', { name: '4 Brief' }).click()
  await expect(briefBox(page)).toHaveValue(/Notes \(not confirmed by the client\)\nWe want a blog$/)
})

test('not needed is the user’s choice and can be taken back', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: 'Who approves is not needed' }).click()
  await expect(page.locator('.counts')).toContainText('6 open points')
  await page.getByRole('button', { name: '4 Brief' }).click()
  await expect(briefBox(page)).toHaveValue(/- Who approves: not needed \(Decided by us, not by the client\)/)
  await page.getByRole('button', { name: '2 Review' }).click()
  await page.getByRole('button', { name: 'Bring back: Who approves' }).click()
  await expect(page.locator('.counts')).toContainText('7 open points')
})

test('the brief and the checklist can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '4 Brief' }).click()
  await page.getByRole('button', { name: 'Copy checklist' }).click()
  await expect(page.getByText('Copied.')).toBeVisible()
  // Windows changes line ends in the clipboard.
  const copied = async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '')
  expect(await copied()).toBe(
    'DRAFT. Not ready to quote: 7 open points\n\nChecklist\n[ ] Menu page (“Must have a menu page”)',
  )
  await page.getByRole('button', { name: 'Copy brief' }).click()
  await expect(page.getByText('Copied.')).toHaveCount(2)
  expect(await copied()).toContain('Not included\n- Online payment')
})

test('the printed page is only the brief', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '4 Brief' }).click()
  await expect(page.getByRole('button', { name: 'Print / Save as PDF' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'Brief' }).getByText('Deadline')).toHaveCount(1)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('article', { name: 'Brief' })).toBeVisible()
  await expect(page.getByRole('button')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'What Changed' })).toBeHidden()
})
