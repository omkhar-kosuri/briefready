import { expect, test } from 'vitest'
import { briefText, checklistText, questionMessage, readSelection, splitAtQuote } from './text'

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

const line = { id: '', proof: '', confirmed: false, before_edit: '' }

test('a copied brief shows what is open, what was edited and what is only a note', () => {
  const brief = {
    open_count: 1,
    ready_to_quote: false,
    version: 'v1',
    approvals: [],
    done: [
      { point_id: 'P1', item: 'x', text: 'It opens.', state: 'suggested' as const, finished: false },
      { point_id: 'P2', item: 'y', text: '', state: 'none' as const, finished: false },
    ],
  old_edits: [{ line_id: 'P9', before: 'Blog', text: 'An old edit' }],
    sections: [
      { title: 'Dates', lines: [{ ...line, text: 'Deadline: 5 March', before_edit: 'Deadline: To be confirmed' }] },
      {
        title: 'Features',
        lines: [
          { ...line, id: 'P1', text: 'Menu page', proof: '“a menu page”', confirmed: true },
          { ...line, id: 'P2', text: 'Order by chat', proof: 'Client reply S1: 1B', confirmed: true, before_edit: 'WhatsApp' },
        ],
      },
    ],
  }
  const checklist =
    'Checklist\n[ ] Menu page (“a menu page”)\n[ ] Order by chat (edited, was: WhatsApp; Client reply S1: 1B)'
  expect(briefText(brief, 'Call on Monday')).toBe(
    'DRAFT. Not ready to quote: 1 open point\n\n' +
      `Dates\n- Deadline: 5 March (edited, not confirmed by the client)\n\n${checklist.replace('Checklist', 'Features').replaceAll('[ ]', '-')}\n\n` +
      'Notes (not confirmed by the client)\nCall on Monday',
  )
  expect(briefText(brief, '')).not.toContain('Notes')
  expect(checklistText(brief)).toBe(`DRAFT. Not ready to quote: 1 open point\n\n${checklist}`)
})

test('an accepted check is copied and marked, a suggestion is not', () => {
  const copied = (state: 'suggested' | 'changed' | 'accepted') =>
    checklistText({
      open_count: 0,
      ready_to_quote: true,
      version: 'v1',
      approvals: [],
      old_edits: [],
      sections: [{ title: 'Features', lines: [{ ...line, id: 'P1', text: 'Menu page' }] }],
      done: [{ point_id: 'P1', item: 'Menu page', text: 'It opens.', state, finished: false }],
    })
  expect(copied('accepted')).toBe(
    'Ready to quote\n\nChecklist\n[ ] Menu page\n    Done when (our words, not confirmed by the client): It opens.',
  )
  for (const state of ['suggested', 'changed'] as const) expect(copied(state)).not.toContain('It opens.')
})
