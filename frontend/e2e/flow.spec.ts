import { expect, test } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll, reply, show } from './helpers'

test('bakery: from request to an updated brief, without AI', async ({ page }) => {
  await addBakeryPoints(page)
  const counts = page.locator('.counts')
  await expect(counts).toContainText('2 Confirmed3 Unclear4 MissingNot ready to quote: 7 open points')

  await page.getByRole('button', { name: '“in one month”' }).click()
  await expect(page.locator('mark')).toHaveText('in one month')
  await expect(page.locator('mark')).toBeInViewport()
  await show(page, 'Points')
  await page.getByRole('button', { name: '“Maybe online orders”' }).click()
  await expect(page.locator('mark')).toHaveText('Maybe online orders')
  await expect(page.locator('mark')).toBeInViewport()
  await noSidewaysScroll(page)

  // Next also makes the questions.
  await page.getByRole('button', { name: 'Next: Ask the client' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(page.getByLabel('Message for the client')).toHaveValue(/1\. How should customers order\?/)

  await page.getByLabel('Paste the reply').fill('S7: 1B')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await expect(page.getByRole('alert')).toContainText('There is no question set S7')

  await page.getByLabel('Paste the reply').fill('S1: 1B')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await expect(page.getByLabel('Changes').getByText('WhatsApp button')).toBeVisible()
  await expect(counts).toContainText('2 Confirmed') // nothing changes before Apply
  await noSidewaysScroll(page)
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(counts).toContainText('3 Confirmed2 Unclear4 MissingNot ready to quote: 6 open points')

  await page.getByRole('button', { name: 'Next: Brief' }).click()
  const text = page.getByLabel('Brief as plain text')
  await expect(text).toHaveValue(/Features\n(- .*\n)*- Ordering: WhatsApp button \(Client reply S1: 1B\)/)
  await expect(text).toHaveValue(/Not included\n- Online payment \(“No online payment”\)/)
  await expect(text).toHaveValue(/Open points\n(- .*\n)*- Deadline \(Unclear\)/)
  await noSidewaysScroll(page)
})

test('the order form waits for the client to agree', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await page.getByLabel('Paste the reply').fill('S1: 1C')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await expect(page.getByLabel('Changes')).toContainText('Form validation and order submission')
  await noSidewaysScroll(page)
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByText(/Awaiting client confirmation/).first()).toBeVisible()
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear')
})

test('the client agrees to extra work in the next set', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await page.getByText('Options that add work').click()
  await page.getByRole('button', { name: 'Edit the words for 1C' }).click()
  await page.getByLabel('Scope').fill('A form with five fields')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('Message for the client')).toHaveValue(/adds work: A form with five fields/)

  await reply(page, 's1: 1c, 2b 3a 4a 5x 5 March 2099')
  await expect(page.locator('.counts')).toContainText('5 Confirmed3 Unclear1 Missing')
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await expect(page.getByLabel('Message for the client')).toHaveValue(/A form with five fields. Go ahead\?/)
  await reply(page, 'S2: 1A')
  await expect(page.locator('.counts')).toContainText('6 Confirmed')

  await page.getByRole('button', { name: '2 Review' }).click()
  await page.getByRole('button', { name: 'Mark Deadline as Confirmed' }).click()
  await expect(page.locator('.counts')).toContainText('7 Confirmed')
})

test('a normal sentence is linked to a point, and undo brings everything back', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await expect(page.getByRole('button', { name: 'Undo the last change' })).toHaveCount(0)
  await page.getByLabel('Paste the reply').fill('Asha Rao gives the final yes.')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await expect(page.getByText(/This is a normal sentence/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apply' })).toHaveCount(0)
  await page.getByLabel('Which point is this about?').selectOption('Who approves')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('.counts')).toContainText('2 Confirmed4 Unclear3 Missing')

  await page.getByRole('button', { name: 'Undo the last change' }).click()
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear4 Missing')
  await expect(page.getByRole('button', { name: 'Undo the last change' })).toHaveCount(0)
  await reply(page, 'S1: 1B')
  await expect(page.locator('.counts')).toContainText('3 Confirmed')
})

test('an old preview cannot be applied after the questions change', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await page.getByLabel('Paste the reply').fill('S1: 1B')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await expect(page.getByRole('button', { name: 'Apply' })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Make new questions' }).click()
  await expect(page.getByRole('heading', { name: 'Question set S2' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apply' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await expect(page.getByRole('alert')).toContainText('S1 is an old set')
})

test('selected words become the quote', async ({ page }) => {
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Video reel' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.locator('.counts')).toContainText('1 Unclear3 Missing')
  await show(page, 'Request')
  await page.getByRole('button', { name: 'Add selected words' }).click()
  await expect(page.getByText('Select some words in the request first.')).toBeVisible()
  await page.locator('.request-text').evaluate((element) => {
    const range = document.createRange()
    range.setStart(element.firstChild!, 7)
    range.setEnd(element.firstChild!, 21)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
  })
  await page.getByRole('button', { name: 'Add selected words' }).click()
  await expect(page.getByLabel('Client’s exact words')).toHaveValue('cinematic reel')
})

test('words that are not in the request are refused', async ({ page }) => {
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await page.getByLabel('Client’s exact words').fill('We want a blog')
  await page.getByLabel('Short name').fill('Blog')
  await page.getByRole('button', { name: 'Add point' }).click()
  await expect(page.getByRole('alert')).toContainText('copied exactly')
})

test('answers chosen on the cards become Reply Codes, and show before and after', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: 'Next: Ask the client' }).click()
  const first = page.getByRole('group', { name: /^1\. How should customers order/ })
  await first.getByLabel('Order form (takes longer)').check()
  await expect(first).toContainText('Form validation and order submission') // the Consequence Preview
  await first.getByLabel('WhatsApp button').check()
  await page.getByRole('group', { name: /^5\./ }).getByLabel('Other (please say what)').check()
  await page.getByLabel('Client’s own words for question 5').fill('5 March 2099')
  await expect(page.getByLabel('Paste the reply')).toHaveValue('S1: 1B 5X 5 March 2099')
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  const ordering = page.getByLabel('Changes').getByRole('listitem').first()
  await expect(ordering).toContainText('BeforeUnclear“Maybe online orders”')
  await expect(ordering).toContainText('AfterConfirmedWhatsApp button')
  await expect(page.locator('.counts')).toContainText('2 Confirmed')
  await noSidewaysScroll(page)
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('.counts')).toContainText('3 Confirmed')
  await expect(page.getByText('Answered: B WhatsApp button')).toBeVisible()
})

test('every step has a Next button, and the logo leads to the first page', async ({ page }) => {
  await addBakeryPoints(page)
  for (const [name, title] of [['Next: Ask the client', 'Ask the client'], ['Next: Brief', 'Project brief'], ['Ask about 7 open points', 'Ask the client']]) {
    await page.getByRole('button', { name }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!)
  }
  await page.getByRole('link', { name: 'BriefReady' }).click()
  await page.getByRole('link', { name: 'Continue as Freelancer' }).click()
  // The work from before is still there.
  await expect(page.locator('.counts')).toContainText('2 Confirmed')
})
