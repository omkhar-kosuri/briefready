import type { Analysis, Brief, Checklists, Project, ReplyPreview } from './types'

export type Health = { status: string; ai_configured: boolean; ai_name: string }

async function call<T>(path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(
      path,
      body === undefined
        ? undefined
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          },
    )
  } catch {
    throw new Error('The server cannot be reached. Your work is still here. Please try again.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    // The server writes its messages for users, so they can be shown as they are.
    throw new Error(
      typeof data?.detail === 'string' ? data.detail : 'Something went wrong. Please try again.',
    )
  }
  return data as T
}

export const getHealth = () => call<Health>('/api/health')
export const getChecklists = () => call<Checklists>('/api/checklists')
export const checkPoints = (project: Project) => call<Project>('/api/points', project)
export const analyse = (project: Project) => call<Analysis>('/api/analyse', project)
export const askNext = (project: Project) => call<Project>('/api/questions', project)
export const previewReply = (project: Project, reply: string, point_id: string) =>
  call<ReplyPreview>('/api/replies/preview', { project, reply, point_id })
export const getBrief = (project: Project) => call<Brief>('/api/brief', project)
