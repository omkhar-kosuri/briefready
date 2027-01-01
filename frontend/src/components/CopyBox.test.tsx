import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { CopyBox } from './CopyBox'

function setClipboard(writeText: () => Promise<void>) {
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(<CopyBox label="Message" text="hello" button="Copy" />)
  fireEvent.click(screen.getByRole('button'))
}

test('says Copied only after copying worked', async () => {
  setClipboard(async () => {})
  expect(await screen.findByText('Copied.')).toBeVisible()
})

test('selects the text when copying is blocked', async () => {
  setClipboard(async () => Promise.reject(new Error('blocked')))
  expect(await screen.findByText(/Copying did not work/)).toBeVisible()
  const box = screen.getByLabelText<HTMLTextAreaElement>('Message')
  expect([box.selectionStart, box.selectionEnd]).toEqual([0, 5])
})
