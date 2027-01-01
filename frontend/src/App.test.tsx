import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { App } from './App'

function serverAnswers(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  )
}

test('shows the four steps and marks the current one', async () => {
  serverAnswers({ status: 'ok', ai_configured: false })
  render(<App />)
  const steps = screen.getAllByRole('listitem').map((item) => item.textContent)
  expect(steps).toEqual(['1 Paste', '2 Review', '3 Ask', '4 Brief'])
  expect(screen.getByText('1 Paste')).toHaveAttribute('aria-current', 'step')
  await screen.findByText(/No AI provider is set up/)
})

test('explains every label in words', async () => {
  serverAnswers({ status: 'ok', ai_configured: false })
  render(<App />)
  for (const word of ['Confirmed', 'Unclear', 'Missing']) {
    expect(screen.getByText(word)).toBeVisible()
  }
  await screen.findByText(/No AI provider is set up/)
})

test('says when AI is set up', async () => {
  serverAnswers({ status: 'ok', ai_configured: true })
  render(<App />)
  expect(await screen.findByText(/An AI provider is set up/)).toBeVisible()
})

test('says when the server has a problem', async () => {
  serverAnswers({}, 500)
  render(<App />)
  expect(await screen.findByText(/cannot be reached/)).toBeVisible()
})
