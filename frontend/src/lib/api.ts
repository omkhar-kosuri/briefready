import type { Analysis, Brief, ChatAnswer, ChatMessage, Checklists, ClearMessage, Project, ReplyPreview } from './types'

export type Health = { status: string; ai_configured: boolean; ai_name: string; ai_warning?: string }

// The free server may need a minute to wake up, and AI up to a minute to answer.
const MAX_WAIT = 90_000

/** The server read the data and refused it. Other errors may go away when you try again. */
export class RefusedError extends Error {}

/** The sign-in code of the demo does not work any more. */
export class SignedOutError extends Error {
  override name = 'SignedOutError'
}

/** Someone else has changed the data in the meantime. */
export class ConflictError extends Error {}

export async function call<T>(path: string, body?: unknown, code = ''): Promise<T> {
  let response: Response
  const headers: Record<string, string> = code ? { Authorization: `Bearer ${code}` } : {}
  try {
    response = await fetch(
      path,
      body === undefined
        ? { headers, signal: AbortSignal.timeout(MAX_WAIT) }
        : {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(MAX_WAIT),
          },
    )
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('The server did not answer in time. Your work is still here. Please try again.')
    }
    throw new Error('The server cannot be reached. Your work is still here. Please try again.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    // The server writes its messages for users, so they can be shown as they are.
    const message = typeof data?.detail === 'string' ? data.detail : 'Something went wrong. Please try again.'
    if (response.status === 401) throw new SignedOutError(message)
    if (response.status === 409) throw new ConflictError(message)
    throw response.status === 422 || response.status === 413 ? new RefusedError(message) : new Error(message)
  }
  return data as T
}

export const getHealth = () => call<Health>('/api/health')
export const getChecklists = () => call<Checklists>('/api/checklists')
export const checkPoints = (project: Project) => call<Project>('/api/points', project)
export const analyseByRules = (project: Project) => call<Project>('/api/analyse-by-rules', project)
export const analyse = (project: Project) => call<Analysis>('/api/analyse', project)
export const suggestChecks = (project: Project) => call<Project>('/api/done-checks', project)
export const findMistakes = (project: Project) => call<Project>('/api/mistakes', project)
/** `first` is the id of a point whose question should come first. */
export const askNext = (project: Project, first = '') =>
  call<Project>(`/api/questions${first && `?first=${encodeURIComponent(first)}`}`, project)
export const previewReply = (project: Project, reply: string, point_id: string) =>
  call<ReplyPreview>('/api/replies/preview', { project, reply, point_id })
export const getBrief = (project: Project) => call<Brief>('/api/brief', project)
/** The request as a clear message. Made from the checked points, without AI. */
export const getClearMessage = (project: Project) => call<ClearMessage>('/api/clear-message', project)
export const askAssistant = (project: Project | null, messages: ChatMessage[]) =>
  call<ChatAnswer>('/api/assistant', { project, messages })
