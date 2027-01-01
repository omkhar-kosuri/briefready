import { useEffect, useState } from 'react'
import { getHealth } from '../lib/api'

type State = 'checking' | 'ai-on' | 'ai-off' | 'offline'

const MESSAGES: Record<State, string> = {
  checking: 'Checking the server…',
  'ai-on': 'The server is running. An AI provider is set up.',
  'ai-off': 'The server is running. No AI provider is set up yet.',
  offline: 'The server cannot be reached. Start it, then reload this page.',
}

export function ServerStatus() {
  const [state, setState] = useState<State>('checking')

  useEffect(() => {
    getHealth()
      .then((health) => setState(health.ai_configured ? 'ai-on' : 'ai-off'))
      .catch(() => setState('offline'))
  }, [])

  // role="status" makes screen readers announce the message when it changes.
  return (
    <p role="status" className={state === 'offline' ? 'notice notice-problem' : 'notice'}>
      {MESSAGES[state]}
    </p>
  )
}
