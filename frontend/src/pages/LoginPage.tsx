import { useEffect, useState, type FormEvent } from 'react'
import { Shell, SiteLink } from '../components/Shell'
import { SignedOutError } from '../lib/api'
import { createDemo, getClients, getMe, keepDemo, readDemo, type ClientSummary } from '../lib/demo'

type Props = { message: string; onSignIn: (code: string, role: 'developer' | 'client') => void }
type OwnDemo = { code: string; clients: ClientSummary[] }

/** Open the demo of this browser, or start one. */
async function openDemo(): Promise<OwnDemo> {
  const known = readDemo()
  if (known) {
    try {
      return { code: known, clients: await getClients(known) }
    } catch (error) {
      if (!(error instanceof SignedOutError)) throw error
    }
  }
  const { code } = await createDemo()
  keepDemo(code)
  return { code, clients: await getClients(code) }
}

// React can run an effect twice while developing. Both must get the same demo.
let opening: Promise<OwnDemo> | null = null

export function LoginPage({ message, onSignIn }: Props) {
  const [own, setOwn] = useState<OwnDemo | null>(null)
  const [problem, setProblem] = useState('')
  const [typed, setTyped] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    opening ??= openDemo().finally(() => (opening = null))
    opening
      .then((demo) => current && setOwn(demo))
      .catch((error: Error) => current && setProblem(error.message))
    return () => {
      current = false
    }
  }, [attempt])

  async function useCode(event: FormEvent) {
    event.preventDefault()
    const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!code) return setProblem('Please type a sign-in code.')
    setProblem('')
    try {
      const { role } = await getMe(code)
      if (role === 'developer') keepDemo(code)
      onSignIn(code, role)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
    }
  }

  return (
    <Shell nav={<SiteLink to="/brief">Brief maker</SiteLink>}>
      <div className="intro">
        <h1 tabIndex={-1} className="intro-heading">
          Demo login
        </h1>
        <p>
          Choose a side. To see both at once, open this page in a second tab and sign in as the other one.
        </p>
      </div>
      {message && (
        <p role="alert" className="notice notice-problem">
          {message}
        </p>
      )}
      {problem && (
        <div role="alert" className="notice notice-problem">
          <p>{problem}</p>
          {!own && (
            <button
              type="button"
              onClick={() => {
                setProblem('')
                setAttempt(attempt + 1)
              }}
            >
              Try again
            </button>
          )}
        </div>
      )}
      {!own && !problem && <p role="status">Preparing your demo. The free server can need a minute to wake up.</p>}
      {own && (
        <div className="split even">
          <section className="panel stack" aria-labelledby="developer-title">
            <h2 id="developer-title">Developer</h2>
            <p>Has {own.clients.length} clients, each with a separate dashboard.</p>
            <div className="actions">
              <button type="button" className="primary" onClick={() => onSignIn(own.code, 'developer')}>
                Sign in as the developer
              </button>
            </div>
          </section>
          <section className="panel stack" aria-labelledby="client-title">
            <h2 id="client-title">Client</h2>
            <p>Each client sees only their own project.</p>
            <div className="stack">
              {own.clients.map((client) => (
                <button key={client.id} type="button" onClick={() => onSignIn(client.code, 'client')}>
                  Sign in as {client.name}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      <form className="panel stack" onSubmit={useCode}>
        <h2>Use a sign-in code</h2>
        <label htmlFor="code">Code</label>
        <input
          id="code"
          value={typed}
          maxLength={40}
          autoComplete="off"
          aria-describedby="code-help"
          onChange={(event) => setTyped(event.target.value)}
        />
        <p id="code-help" className="small">
          For another device. The developer finds a code for each client on that client’s dashboard.
        </p>
        <div className="actions">
          <button>Sign in with the code</button>
        </div>
      </form>
      <p className="small">
        This demo is yours alone and has no passwords. Anyone with a code can open that login, so use made-up
        details only. The demo is kept in the server’s memory and ends after a day without use, or when the
        server restarts.
      </p>
    </Shell>
  )
}
