import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { App } from './App'

function serverAnswers(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  )
}

test('shows the four steps and marks the current one', async () => {
  serverAnswers({ status: 'ok', ai_configured: false, ai_name: '' })
  render(<App />)
  const steps = within(screen.getByRole('navigation', { name: 'Steps' })).getAllByRole('listitem').map((item) => item.textContent)
  expect(steps).toEqual(['1 Home', '2 Review', '3 Ask', '4 Brief'])
  expect(screen.getByText('1 Home')).toHaveAttribute('aria-current', 'step')
  expect(screen.getByText('2 Review')).toBeDisabled()
  await screen.findByText(/No AI provider is set up/)
})

test('explains every label in words', async () => {
  serverAnswers({ status: 'ok', ai_configured: false, ai_name: '' })
  render(<App />)
  for (const word of ['Confirmed', 'Unclear', 'Missing']) {
    expect(screen.getByText(word)).toBeVisible()
  }
  await screen.findByText(/No AI provider is set up/)
})

test('says when AI is set up', async () => {
  serverAnswers({ status: 'ok', ai_configured: true, ai_name: 'Claude by Anthropic' })
  render(<App />)
  expect(await screen.findByText(/AI is set up: Claude by Anthropic/)).toBeVisible()
})

test('says when the server has a problem', async () => {
  serverAnswers({}, 500)
  render(<App />)
  expect(await screen.findByText(/cannot be reached/)).toBeVisible()
})

test('asks for more text before starting', async () => {
  serverAnswers({ status: 'ok', ai_configured: false, ai_name: '' })
  render(<App />)
  fireEvent.click(screen.getByText('Start by hand'))
  expect(screen.getByRole('alert')).toHaveTextContent('at least 10 characters')
  await screen.findByText(/No AI provider is set up/)
})

test('keeps the text when the server fails', async () => {
  serverAnswers({}, 500)
  render(<App />)
  const box = screen.getByLabelText('Client’s request')
  fireEvent.change(box, { target: { value: 'Please build me a website' } })
  fireEvent.click(screen.getByText('Start by hand'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
  expect(box).toHaveValue('Please build me a website')
})

test('offers AI only when it is set up, and says who reads the text', async () => {
  serverAnswers({ status: 'ok', ai_configured: true, ai_name: 'Claude by Anthropic' })
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Analyse with BriefGuard' })).toBeEnabled()
  expect(screen.getByText(/Claude by Anthropic reads your text/)).toBeVisible()
})

test('shows the warning of an AI that may use the text', async () => {
  const warning = 'People may read it.'
  serverAnswers({ status: 'ok', ai_configured: true, ai_name: 'Google Gemini', ai_warning: warning })
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Analyse with BriefGuard' })).toHaveAccessibleDescription(warning)
  expect(screen.getByText(warning)).toBeVisible()
})
