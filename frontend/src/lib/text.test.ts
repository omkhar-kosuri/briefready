import { expect, test } from 'vitest'
import { briefText, questionMessage, readSelection, splitAtQuote } from './text'

test('splits at positions counted by Python, even after emoji', () => {
  // Python counts 🍞 as one character, JavaScript as two.
  expect(splitAtQuote('🍞🍞 menu page', 3, 7)).toEqual(['🍞🍞 ', 'menu', ' page'])
})

test('reads the selected words and their position', () => {
  const element = document.createElement('p')
  element.innerHTML = '🍞 One page<mark> and a</mark> page'
  document.body.append(element)
  const range = document.createRange()
  range.setStart(element.lastChild!, 0)
  range.setEnd(element.lastChild!, 5)
  window.getSelection()!.removeAllRanges()
  window.getSelection()!.addRange(range)
  expect(readSelection(element)).toEqual({ quote: 'page', start: 17 })
  expect(readSelection(document.createElement('p'))).toBeNull()
})

test('the message is plain, warns about extra work and ends with an example', () => {
  const option = { excludes: false, adds_work: false, consequence: '', scope: '' }
  const message = questionMessage({
    number: 2,
    state: 'open',
    questions: [
      {
        number: 1,
        point_key: 'ordering',
        point_id: '',
        confirms: '',
        answer: '',
        text: 'How should customers order?',
        why_it_matters: '',
        options: [
          { ...option, letter: 'B', text: 'WhatsApp button' },
          { ...option, letter: 'C', text: 'Order form', adds_work: true, scope: 'Form validation' },
        ],
      },
    ],
  })
  expect(message).toBe(
    'Question set S2\n\n1. How should customers order?\nB WhatsApp button\n' +
      'C Order form [adds work: Form validation]\n\nJust reply like this: S2: 1B',
  )
})

test('a brief with open points is marked as a draft', () => {
  const sections = [{ title: 'Checklist', lines: [{ text: 'Menu page', proof: '“a menu page”' }] }]
  expect(briefText({ open_count: 1, ready_to_quote: false, sections })).toBe(
    'DRAFT. Not ready to quote: 1 open point\n\nChecklist\n[ ] Menu page (“a menu page”)',
  )
})
