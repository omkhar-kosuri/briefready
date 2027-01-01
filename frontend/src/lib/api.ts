import type { Analysis, Brief, ChatAnswer, ChatMessage, Checklists, ClearMessage, Project, ReplyPreview } from './types'

export type Health = { status: string; ai_configured: boolean; ai_name: string; ai_warning?: string; ai_calls_today?: number; ai_calls_limit?: number }

/** An answer of AI, and the service that read the text. Empty when no AI was needed. */
export type Read<T> = { result: T; readBy: string }

/** How much of our own daily limit is used, or nothing when AI is off. */
export function aiUsage(health: Health | 'checking' | 'offline'): string {
  if (typeof health !== 'object' || !health.ai_configured || health.ai_calls_limit === undefined) return ''
  return `AI calls used today: ${health.ai_calls_today} of ${health.ai_calls_limit}, by everybody together.`
}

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

export async function call<T>(path: string, body?: unknown, code = '', onReader?: (name: string) => void): Promise<T> {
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
  onReader?.(response.headers?.get('X-AI-Read-By') ?? '')
  return data as T
}

async function callAI<T>(path: string, body: unknown): Promise<Read<T>> {
  let readBy = ''
  const result = await call<T>(path, body, '', (name) => (readBy = name))
  return { result, readBy }
}

export const getHealth = () => call<Health>('/api/health')
export const getChecklists = () => call<Checklists>('/api/checklists')
export const checkPoints = (project: Project) => call<Project>('/api/points', project)
export const analyseByRules = (project: Project) => call<Project>('/api/analyse-by-rules', project)
export const analyse = (project: Project) => callAI<Analysis>('/api/analyse', project)
export const suggestChecks = (project: Project) => callAI<Project>('/api/done-checks', project)
export const findMistakes = (project: Project) => callAI<Project>('/api/mistakes', project)
/** `first` is the id of a point whose question should come first. */
export const askNext = (project: Project, first = '') =>
  call<Project>(`/api/questions${first && `?first=${encodeURIComponent(first)}`}`, project)
export const previewReply = (project: Project, reply: string, point_id: string) =>
  call<ReplyPreview>('/api/replies/preview', { project, reply, point_id })
export const getBrief = (project: Project) => call<Brief>('/api/brief', project)
/** The request as a clear message. Made from the checked points, without AI. */
export const getClearMessage = (project: Project) => call<ClearMessage>('/api/clear-message', project)
export const askAssistant = (project: Project | null, messages: ChatMessage[]) =>
  callAI<ChatAnswer>('/api/assistant', { project, messages })
