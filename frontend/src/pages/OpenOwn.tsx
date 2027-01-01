import { useEffect, useState } from 'react'
import { Shell } from '../components/Shell'
import { openDemo } from '../lib/demo'

type Props = { sample: boolean; onOpen: (code: string, clientId: string) => void }

/** Opens the freelancer's own client area, or its first sample project. */
export function OpenOwn({ sample, onOpen }: Props) {
  const [problem, setProblem] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    openDemo()
      .then(({ code, clients }) => current && onOpen(code, (sample && clients[0]?.id) || ''))
      .catch((error: Error) => current && setProblem(error.message))
    return () => {
      current = false
    }
  }, [attempt])

  return (
    <Shell>
      <h1 tabIndex={-1} className="intro-heading">
        {sample ? 'Sample project' : 'Your clients'}
      </h1>
      {problem ? (
        <div role="alert" className="notice notice-problem">
          <p>{problem}</p>
          <button type="button" onClick={() => { setProblem(''); setAttempt(attempt + 1) }}>
            Try again
          </button>
        </div>
      ) : (
        <p role="status">Opening. The free server can need a minute to wake up.</p>
      )}
    </Shell>
  )
}
