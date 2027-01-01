import { expect, test } from 'vitest'
import type { Point } from './types'
import { groupByAsk, withUnclear } from './vague'

const word = (start: number, words: string, ask = 'What?') => ({ start, end: start + words.length, words, ask })
const point = (start: number, quote: string, status: Point['status'] = 'unclear'): Point => ({
  id: quote, key: 'custom', category: 'other', title: quote, value: '', status, excluded: false,
  evidence: { source: 'request', quote, start, end: start + quote.length, reply_code: null },
  reasons: ['Ask which one.'], awaiting_confirmation: false, edited_by_user: false, reviewed_by_user: false,
})

test('unclear points are underlined once, and confirmed ones never', () => {
  const found = withUnclear([word(6, 'modern')], [point(0, 'Maybe modern'), point(20, 'the blue one'), point(40, 'a map', 'confirmed')])
  expect(found.map((each) => each.words)).toEqual(['modern', 'the blue one'])
  expect(found[1]!.ask).toBe('Ask which one.')
})

test('words with the same question stand together, without repeats', () => {
  expect(groupByAsk([word(0, 'simple'), word(9, 'soon', 'When?'), word(20, 'Simple'), word(30, 'modern')])).toEqual([
    { ask: 'What?', words: ['simple', 'modern'] },
    { ask: 'When?', words: ['soon'] },
  ])
})
