import type { Health } from '../lib/api'

export function ServerStatus({ health }: { health: Health | 'checking' | 'offline' }) {
  let message = 'Checking the server…'
  if (health === 'offline') message = 'The server cannot be reached. Start it, then reload this page.'
  else if (health !== 'checking') {
    message = health.ai_configured
      ? `The server is running. AI is set up: ${health.ai_name}.`
      : 'The server is running. No AI provider is set up yet.'
  }

  // role="status" makes screen readers announce the message when it changes.
  return (
    <p role="status" className={health === 'offline' ? 'notice notice-problem' : 'notice'}>
      {message}
    </p>
  )
}
