import { STEPS, type Step } from '../components/Steps'
import type { Project } from './types'

// Work is kept in this browser only. Storage can be full, switched off or damaged, so every
// use is wrapped in try/catch and the caller is told what happened.
export const STORAGE_KEY = 'briefready'
// Raise this when old saved work can no longer be read.
const VERSION = 1

export type SavedWork = { step: Step; project: Project }

export function saveWork(project: Project, step: Step): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, step, project }))
    return true
  } catch {
    return false
  }
}

/** The project is not checked here: the server does that before it is shown. */
export function loadWork(): SavedWork | 'empty' | 'damaged' {
  let text: string | null
  try {
    text = localStorage.getItem(STORAGE_KEY)
  } catch {
    return 'empty' // the browser does not allow storage
  }
  if (text === null) return 'empty'
  try {
    const saved = JSON.parse(text)
    if (saved.version !== VERSION || typeof saved.project !== 'object' || !saved.project) return 'damaged'
    return { project: saved.project, step: STEPS.includes(saved.step) ? saved.step : 'Review' }
  } catch {
    return 'damaged'
  }
}

export function deleteWork(): boolean {
  try {
    localStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
