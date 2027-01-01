import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { noSidewaysScroll } from './helpers'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })

/** The developer and one client, each in a tab of the same browser. */
async function bothLogins(page: Page, client = 'Sunrise Bakery') {
  await page.goto('/login')
  await button(page, 'Sign in as the developer').click()
  await page.getByRole('link', { name: `Open ${client}` }).click()
  await expect(page.getByRole('heading', { name: client })).toBeVisible()
  const other = await page.context().newPage()
  await other.goto('/login')
  await button(other, `Sign in as ${client}`).click()
  await expect(other.getByRole('heading', { level: 2, name: /Questions from/ })).toBeVisible()
  return other
}

test('the demo login still works by address', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Demo login')
  await page.reload()
  await expect(button(page, 'Sign in as the developer')).toBeVisible()
})

test('a client answers on their login, and the developer sees it with the consequence', async ({ page }) => {
  const client = await bothLogins(page)
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear4 Missing')

  await client.getByLabel('Order form (takes longer)').check()
  await client.getByLabel('2 to 5 pages').check()
  await client.getByRole('group', { name: /^3\./ }).getByLabel('We will send all text').check()
  await client.getByRole('group', { name: /^4\./ }).getByLabel('Other (please say what)').check()
  await button(client, 'Send my answers').click()
  await expect(client.getByRole('alert')).toContainText('own answer to question 4')
  await client.getByLabel('Your answer to question 4').fill('Like our shop sign, green and gold')
  await client.getByRole('group', { name: /^5\./ }).getByLabel('No fixed date').check()
  await button(client, 'Send my answers').click()
  await expect(client.getByText('Your answers were sent')).toBeVisible()

  // Nobody reloads the developer's page.
  await expect(page.getByText('Sunrise Bakery answered.')).toBeVisible({ timeout: 10_000 })
  for (const login of [client, page]) {
    const list = login.getByRole('region', { name: 'Consequences' })
    await expect(list).toContainText('Order form (takes longer) (S1: 1C)')
    await expect(list).toContainText('Form validation and order submission')
    await expect(list).toContainText('Waiting for a clear yes from the client')
  }

  await button(page, '3 Ask').click()
  await button(page, 'Send the next questions to Sunrise Bakery').click()
  await expect(client.getByText('Added only if you say yes')).toBeVisible({ timeout: 10_000 })
  await client.getByRole('group', { name: /^1\./ }).getByLabel('Yes', { exact: true }).check()
  await button(client, 'Send my answers').click()
  for (const login of [client, page]) {
    await expect(login.getByRole('region', { name: 'Consequences' })).toContainText('The client said yes', { timeout: 10_000 })
  }
  await button(page, '4 Brief').click()
  await expect(page.getByText(/Client answered on their own login, S2: 1A/)).toBeVisible()
})

test('every client has a dashboard of their own', async ({ page }) => {
  await page.goto('/login')
  await button(page, 'Sign in as the developer').click()
  await expect(page.getByLabel('Clients').getByRole('heading')).toHaveText(['Bright Maths Club', 'Sunrise Bakery', 'Pulse Gym', 'Lotus Sarees', 'Nila & Arjun', 'Smile Dental Clinic'])
  await expect(page.getByText('bakery website in one month')).toHaveCount(0)
  await button(page, /^Waiting for client/).click()
  await expect(page.getByLabel('Clients').getByRole('heading')).toHaveText(['Sunrise Bakery', 'Pulse Gym', 'Lotus Sarees', 'Nila & Arjun'])
  await page.getByRole('link', { name: 'Open Pulse Gym' }).click()
  await expect(page.locator('.request-text')).toContainText('cinematic reel')
  await expect(page.locator('main')).not.toContainText('bakery')
  await page.reload()
  await expect(page.locator('.request-text')).toContainText('cinematic reel')
  await page.getByRole('link', { name: 'All clients' }).click()
  await page.getByRole('link', { name: 'Open Sunrise Bakery' }).click()
  await expect(page.locator('.request-text')).toContainText('bakery')
  await expect(page.locator('main')).not.toContainText('reel')
})

test('a new client gets a brief, and the code works on another device', async ({ page, browser }) => {
  await page.goto('/login')
  await button(page, 'Sign in as the developer').click()
  await page.getByText('Add a client').click()
  await page.getByLabel('Client or company').fill('Fern Cafe')
  await page.getByLabel('Contact person').fill('Jo Lind')
  await page.getByLabel('Project name').fill('Cafe website')
  await button(page, 'Add client').click()
  await page.getByLabel('Client’s request').fill('We need a small website for our cafe.')
  await button(page, 'Start by hand').click()
  await expect(page.locator('.counts')).toContainText('5 Missing')
  await expect(page.getByText('Not added yet. Check whether the request mentions it.').first()).toBeVisible()
  await button(page, '3 Ask').click()
  await button(page, 'Send the next questions to Fern Cafe').click()
  await expect(page.getByText('Fern Cafe sees these questions')).toBeVisible()

  const code = await page.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/).innerText()
  const phone = await otherDevice(browser, page)
  await phone.getByLabel('Code', { exact: true }).fill(code.toLowerCase())
  await button(phone, 'Sign in with the code').click()
  await expect(phone.getByText('How many pages do you need?')).toBeVisible()
  await phone.close()
})

test('a client writes a request with the code NEW, and the freelancer asks about it', async ({ page }) => {
  await page.goto('/join')
  await page.getByLabel('Your code').fill('new')
  await button(page, 'Open my project').click()
  await button(page, /^Send to/).click()
  await expect(page.getByRole('alert')).toContainText('your name and the project name')
  await page.getByLabel('Your name or business').fill('Fern Cafe')
  await page.getByLabel('Project name').fill('Cafe website')
  await page.getByLabel('What do you need?').fill('We need a modern website for our cafe.')
  await expect(page.locator('.marked-text .vague')).toHaveText('modern')
  await button(page, /^Send to/).click()
  await expect(page.getByText('Your request was sent')).toBeVisible()

  const opened = page.waitForEvent('popup')
  await page.getByRole('link', { name: 'Open this project as the freelancer' }).click()
  const freelancer = await opened
  await expect(freelancer.getByLabel('Client’s request')).toHaveValue('We need a modern website for our cafe.')

  // The client may change the request until the freelancer starts with it.
  await button(page, 'Change my request').click()
  await page.getByLabel('What do you need?').fill('We need a modern website for our cafe and a menu page.')
  await button(page, /^Send to/).click()
  await expect(freelancer.getByLabel('Client’s request')).toHaveValue(/and a menu page/, { timeout: 10_000 })

  await button(freelancer, 'Start by hand').click()
  await button(freelancer, '3 Ask').click()
  await button(freelancer, 'Send the next questions to Fern Cafe').click()
  await expect(page.getByText('How many pages do you need?')).toBeVisible({ timeout: 10_000 })
  await expect(button(page, 'Change my request')).toHaveCount(0)
  await page.getByLabel('2 to 5 pages').check()
  await button(page, 'Send my answers').click()
  await expect(freelancer.getByText('Fern Cafe answered.')).toBeVisible({ timeout: 10_000 })
})

test('every code to try opens its own example', async ({ page }) => {
  for (const [code, title] of [['BAKERY', 'Bakery website'], ['GYM', 'Gym reel'], ['MATHS', 'Material for parents'], ['SAREE', 'Saree shop website'], ['WEDDING', 'Wedding film'], ['CLINIC', 'Clinic website'], ['NEW', 'Write your request']]) {
    await page.goto('/join')
    await button(page, new RegExp(`^${code}`)).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!)
    await noSidewaysScroll(page)
    expect((await new AxeBuilder({ page }).analyze()).violations.map((each) => each.id)).toEqual([])
  }
})

async function otherDevice(browser: Browser, page: Page) {
  const context = await browser.newContext({ baseURL: new URL(page.url()).origin })
  const other = await context.newPage()
  await other.goto('/login')
  return other
}

test('a change made at the same time as an answer does not remove the answer', async ({ page }) => {
  const client = await bothLogins(page)
  // The developer's page does not hear about the answer until it tries to save.
  await page.route(/\/api\/demo\/clients\/\w+$/, (route) => route.abort())
  await client.getByLabel('WhatsApp button').check()
  await button(client, 'Send my answers').click()
  await expect(client.getByText('Your answer was sent')).toBeVisible()
  await page.unroute(/\/api\/demo\/clients\/\w+$/)
  await button(page, 'Remove Menu page').click()
  await expect(page.locator('.counts')).toContainText('3 Confirmed', { timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Remove Ordering' })).toBeVisible()
})

test('deleting the demo signs the client out', async ({ page }) => {
  const client = await bothLogins(page)
  await page.getByRole('link', { name: 'All clients' }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await button(page, 'Delete this demo').click()
  await expect(page.getByText('Your demo was deleted')).toBeVisible()
  await expect(client.getByRole('alert')).toContainText('sign-in code does not work', { timeout: 10_000 })
})

test('the new pages pass the automatic checks', async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 640 })
  const problems: string[] = []
  const check = async (target: Page, name: string) => {
    const { violations } = await new AxeBuilder({ page: target }).analyze()
    for (const { id, nodes } of violations) problems.push(`${name}: ${id} at ${nodes[0]!.target}`)
    await noSidewaysScroll(target)
  }
  await page.goto('/')
  await check(page, 'home')
  const client = await bothLogins(page, 'Pulse Gym')
  await client.getByLabel('Other (please say what)').first().check()
  await client.getByText('Open choices that would add work').click({ timeout: 500 }).catch(() => {})
  await check(client, 'client')
  await check(page, 'dashboard')
  await page.getByRole('link', { name: 'All clients' }).click()
  await page.getByText('Add a client').click()
  await check(page, 'clients')
  await button(page, 'Sign out').click()
  await expect(page.getByRole('link', { name: 'Continue as Freelancer' })).toBeVisible()
  await page.goto('/login')
  await expect(button(page, 'Sign in as Pulse Gym')).toBeVisible()
  await check(page, 'login')
  expect(problems).toEqual([])
})
