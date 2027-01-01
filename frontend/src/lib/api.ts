export type Health = { status: string; ai_configured: boolean }

export async function getHealth(): Promise<Health> {
  const response = await fetch('/api/health')
  if (!response.ok) throw new Error(`The server answered with code ${response.status}`)
  return response.json()
}
