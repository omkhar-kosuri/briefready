import { expect, test } from 'vitest'
import { findChanges, MAX_CHANGES, withHistory } from './history'
import type { Evidence, Point, Project } from './types'

const inRequest = (quote: string): Evidence => ({ source: 'request', quote, start: 0, end: quote.length, reply_code: null })
const inReply = (reply_code: string): Evidence => ({ source: 'client_reply', quote: 'x', start: null, end: null, reply_code })

const point = (id: string, key: string, part: Partial<Point> = {}): Point => ({
  id,
  key,
  category: 'feature',
  title: `Title of ${key}`,
  value: '',
  status: 'missing',
  excluded: false,
  evidence: null,
  reasons: [],
  awaiting_confirmation: false,
  edited_by_user: false,
  reviewed_by_user: false,
  ...part,
})

const project = (points: Point[], part: Partial<Project> = {}): Project => ({
  original_request: 'Need a bakery website',
  project_type: 'website',
  points,
  question_sets: [],
  brief_edits: [],
  user_notes: '',
  not_needed: [],
  done_checks: [],
  mistake_check: { version: '', current: false, warnings: [], ignored: [] },
  rule_warnings: [],
  dismissed: [],
  history: [],
  finished: [],
  approvals: [],
  ...part,
})

const missing = point('P1', 'pages')
const five = point('P1', 'pages', { status: 'confirmed', evidence: inRequest('five pages') })
const answered = { status: 'confirmed', value: '2 to 5 pages', evidence: inReply('S1: 2B') } as const

const cases: [string, Project, Project, boolean, string[][]][] = [
  ['nothing changed', project([five]), project([five]), false, []],
  ['only a reason changed', project([missing]), project([{ ...missing, reasons: ['Not sure'] }]), true, []],
  ['a client answer', project([missing]), project([{ ...missing, ...answered }]), true,
    [['Missing', 'Confirmed: 2 to 5 pages', 'Client reply S1: 2B']]],
  ['an answer that adds work', project([missing]),
    project([{ ...missing, ...answered, status: 'unclear', awaiting_confirmation: true }]), true,
    [['Missing', 'Unclear, awaiting client confirmation: 2 to 5 pages', 'Client reply S1: 2B']]],
  ['an answer that settles two old ones', project([five, { ...five, id: 'P2' }]), project([{ ...five, ...answered }]), true,
    [['Confirmed: “five pages”', 'Confirmed: 2 to 5 pages', 'Client reply S1: 2B'],
      ['Confirmed: “five pages”', 'Removed', 'Client reply S1: 2B']]],
  ['a Missing item filled in by the user', project([missing]), project([{ ...five, id: 'P9' }]), false,
    [['Missing', 'Confirmed: “five pages”', 'Added by you']]],
  ['a new point', project([]), project([point('P3', 'custom', { status: 'unclear', evidence: inRequest('a blog') })]), false,
    [['Not in the brief', 'Unclear: “a blog”', 'Added by you']]],
  ['a required point removed', project([five]), project([{ ...missing, id: 'P4' }]), false,
    [['Confirmed: “five pages”', 'Missing', 'Removed by you']]],
  ['another point removed', project([{ ...five, key: 'custom' }]), project([]), false,
    [['Confirmed: “five pages”', 'Removed', 'Removed by you']]],
  ['one of two custom points removed',
    project([{ ...five, key: 'custom' }, { ...five, id: 'P2', key: 'custom', excluded: true }]),
    project([{ ...five, key: 'custom' }]), false,
    [['Confirmed, not wanted: “five pages”', 'Removed', 'Removed by you']]],
  ['ruled out', project([missing]), project([], { not_needed: ['pages'] }), false,
    [['Missing', 'Not needed', 'Decided by you, not by the client']]],
  ['brought back', project([], { not_needed: ['pages'] }), project([missing]), false,
    [['Not needed', 'Missing', 'Brought back by you']]],
  ['lowered by a rule', project([five]), project([{ ...five, status: 'unclear' }]), false,
    [['Confirmed: “five pages”', 'Unclear: “five pages”', 'Our rules, after your change']]],
  ['confirmed after reading', project([{ ...missing, ...answered, status: 'unclear' }]),
    project([{ ...missing, ...answered, reviewed_by_user: true }]), false,
    [['Unclear: 2 to 5 pages', 'Confirmed: 2 to 5 pages', 'Marked as Confirmed by you, after reading the reply']]],
]

test.each(cases)('%s', (_, before, after, byReply, expected) => {
  expect(findChanges(before, after, byReply).map((each) => [each.before, each.after, each.cause])).toEqual(expected)
})

test('edits of the brief show the old and new words', () => {
  const edit = (text: string) => project([], { brief_edits: [{ line_id: 'P1', before: 'Menu page', text }] })
  const values = (before: Project, after: Project) =>
    findChanges(before, after, false).map((each) => [each.before, each.after, each.cause])
  expect(values(project([]), edit('Menu'))).toEqual([['Menu page', 'Menu', 'Edited by you']])
  expect(values(edit('Menu'), edit('Food'))).toEqual([['Menu', 'Food', 'Edited by you']])
  expect(values(edit('Food'), project([]))).toEqual([['Food', 'Menu page', 'Edit removed by you']])
})

test('only accepted checks are listed', () => {
  const check = (text: string, accepted = true) =>
    project([], { done_checks: [{ point_id: 'P1', item: 'Menu page', text, accepted }] })
  const values = (before: Project, after: Project) =>
    findChanges(before, after, false).map((each) => [each.title, each.before, each.after, each.cause])
  const title = 'Done when: Menu page'
  expect(values(project([]), check('It opens.', false))).toEqual([])
  expect(values(check('It opens.', false), check('It opens.'))).toEqual([[title, 'No check', 'It opens.', 'Accepted by you']])
  expect(values(check('It opens.'), check('It loads.'))).toEqual([[title, 'It opens.', 'It loads.', 'Accepted by you']])
  expect(values(check('It opens.'), project([]))).toEqual([[title, 'It opens.', 'No check', 'Removed by you']])
  expect(values(check('It opens.'), check('It opens.', false))).toEqual([
    [title, 'It opens.', 'No check', 'The item changed, so the check must be read again'],
  ])
})

test('the list keeps the newest changes, and long words are shortened', () => {
  const full = project([missing], { history: Array(MAX_CHANGES).fill({ title: 'old', before: 'a', after: 'b', cause: 'c' }) })
  const { history } = withHistory(full, project([{ ...missing, ...answered, value: 'x'.repeat(6000) }]), true)
  expect(history).toHaveLength(MAX_CHANGES)
  expect(history.at(-1)!.title).toBe('Title of pages')
  expect(history.at(-1)!.after).toHaveLength(300)
})
