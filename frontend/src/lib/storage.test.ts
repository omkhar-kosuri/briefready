import { expect, test, vi } from 'vitest'
import { deleteWork, loadWork, saveWork, STORAGE_KEY } from './storage'
import type { Project } from './types'

const project: Project = {
  original_request: 'Need a bakery website 🍞',
  project_type: 'website',
  points: [],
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
}

test('work comes back as it was saved, until it is deleted', () => {
  expect(loadWork()).toBe('empty')
  expect(saveWork(project, 'Ask')).toBe(true)
  expect(loadWork()).toEqual({ project, step: 'Ask' })
  expect(deleteWork()).toBe(true)
  expect(loadWork()).toBe('empty')
})

test.each(['', '{', 'null', '5', '[]', '{"version":1}', '{"version":1,"project":null}', '{"version":99,"project":{}}'])(
  'damaged work is noticed and kept: %s',
  (text) => {
    localStorage.setItem(STORAGE_KEY, text)
    expect(loadWork()).toBe('damaged')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(text)
  },
)

test('an unknown step opens the review', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, step: 'Pay', project }))
  expect(loadWork()).toEqual({ project, step: 'Review' })
})

test('a browser that blocks storage does not break the app', () => {
  const blocked = () => {
    throw new Error('blocked')
  }
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
  expect([saveWork(project, 'Ask'), loadWork(), deleteWork()]).toEqual([false, 'empty', false])
})
